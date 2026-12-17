import assert from 'node:assert/strict'
import test from 'node:test'
import { handleRequest } from '../netlify/functions/lead-ingest.mjs'
import {
  applyInbound,
  applyLead,
  createProspectRecord,
  listProspects,
  memoryStore,
  updateProspectRecord,
  updateProspects,
} from '../netlify/functions/_shared/prospects.mjs'

const env = { FRONTDESK_LEAD_INGEST_TOKEN: 'lead-ingest-token' }
const now = new Date('2026-10-15T12:00:00Z')

function post(body, { token = env.FRONTDESK_LEAD_INGEST_TOKEN, raw, method = 'POST' } = {}) {
  return new Request('https://frontdeskkc.com/.netlify/functions/lead-ingest', {
    method,
    headers: {
      'content-type': 'application/json',
      ...(token == null ? {} : { authorization: `Bearer ${token}` }),
    },
    body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
  })
}

const lead = {
  name: 'Pat Example',
  business: 'Summit Plumbing',
  email: 'owner@summit.example',
  phone: '(913) 555-0101',
  trade: 'Plumbing',
  city: 'Olathe, KS',
  website: 'https://summit.example',
  source: 'email',
  notes: 'Asked for pricing.',
  externalId: 'msg_1',
}

test('lead ingest rejects a missing token config, a bad bearer, and non-POST', async () => {
  const store = memoryStore()
  const missing = await handleRequest(post(lead), { env: {}, store })
  assert.equal(missing.status, 503)
  assert.equal(missing.headers.get('cache-control'), 'no-store')
  assert.equal(missing.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive')

  const wrong = await handleRequest(post(lead, { token: 'nope' }), { env, store })
  assert.equal(wrong.status, 401)
  assert.equal(wrong.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive')

  const absent = await handleRequest(post(lead, { token: null }), { env, store })
  assert.equal(absent.status, 401)

  const get = await handleRequest(new Request('https://frontdeskkc.com/.netlify/functions/lead-ingest'), { env, store })
  assert.equal(get.status, 405)
  assert.equal(get.headers.get('cache-control'), 'no-store')

  const put = await handleRequest(post(lead, { method: 'PUT' }), { env, store })
  assert.equal(put.status, 405)
  assert.equal((await listProspects(store)).length, 0)
})

test('lead ingest validates the body and does not save a rejected lead', async () => {
  const store = memoryStore()
  const nameless = await handleRequest(post({ source: 'email', notes: 'nobody' }), { env, store })
  assert.equal(nameless.status, 400)

  const badEmail = await handleRequest(post({ ...lead, email: 'not-an-email' }), { env, store })
  assert.equal(badEmail.status, 400)

  const badSource = await handleRequest(post({ ...lead, source: 'sms' }), { env, store })
  assert.equal(badSource.status, 400)

  const badStage = await handleRequest(post({ ...lead, stage: 'closed' }), { env, store })
  assert.equal(badStage.status, 400)

  const website = await handleRequest(post({ ...lead, website: 'javascript:alert(1)' }), { env, store })
  assert.equal(website.status, 400)

  const array = await handleRequest(post(undefined, { raw: '[]' }), { env, store })
  assert.equal(array.status, 400)

  const huge = await handleRequest(post(undefined, { raw: `{"source":"email","notes":"${'x'.repeat(100_001)}"}` }), { env, store })
  assert.equal(huge.status, 400)

  assert.equal((await listProspects(store)).length, 0)
})

test('lead ingest creates, fills empty fields, and treats an identical replay as unchanged', async () => {
  const store = memoryStore()
  const created = await handleRequest(post(lead), { env, store, now })
  assert.equal(created.status, 200)
  const first = await created.json()
  assert.equal(first.ok, true)
  assert.equal(first.action, 'created')

  const [prospect] = await listProspects(store)
  assert.equal(prospect.id, first.id)
  assert.equal(prospect.businessName, 'Summit Plumbing')
  assert.equal(prospect.email, 'owner@summit.example')
  assert.equal(prospect.stage, 'replied')
  assert.equal(prospect.source, 'email')
  assert.equal(prospect.trade, 'Plumbing')
  assert.match(prospect.notes, /Name: Pat Example/)
  assert.match(prospect.notes, /Email\nAsked for pricing/)

  const again = await handleRequest(post(lead), { env, store, now: new Date('2026-10-16T12:00:00Z') })
  const replay = await again.json()
  assert.equal(replay.action, 'unchanged')
  assert.equal(replay.id, first.id)
  const [stored] = await listProspects(store)
  assert.equal(stored.notes.split('Asked for pricing').length - 1, 1)
  assert.equal(stored.updatedAt, prospect.updatedAt)
})

test('dedupe prefers external id, then email, then a unique phone, then business or name', () => {
  const a = applyLead([], { source: 'form', business: 'A Co', email: 'a@a.example', externalId: 'ext-a', phone: '816-555-0100' }, now)
  const b = applyLead(
    a.prospects,
    { source: 'form', business: 'B Co', email: 'b@b.example', externalId: 'ext-b', phone: '816-555-0199' },
    now,
  )
  const byExternal = applyLead(
    b.prospects,
    { source: 'email', externalId: 'ext-b', email: 'a@a.example', notes: 'Reply on B' },
    now,
  )
  assert.equal(byExternal.action, 'updated')
  assert.equal(byExternal.id, b.id)
  const bSaved = byExternal.prospects.find((prospect) => prospect.id === b.id)
  assert.match(bSaved.notes, /Alternate email: a@a.example/)
  assert.equal(byExternal.prospects.find((prospect) => prospect.businessName === 'A Co').notes.includes('Reply on B'), false)

  const byEmail = applyLead(byExternal.prospects, { source: 'outreach', email: 'A@a.example', notes: 'Yes' }, now)
  assert.equal(byEmail.id, a.id)
  assert.equal(byEmail.prospects.find((prospect) => prospect.id === a.id).email, 'a@a.example')

  const solo = createProspectRecord([], { businessName: 'Solo HVAC', phone: '913-555-0177', stage: 'contacted' }, now)
  const byPhone = applyLead(solo.prospects, { source: 'email', phone: '(913) 555-0177', notes: 'Following up.' }, now)
  assert.equal(byPhone.action, 'updated')
  assert.equal(byPhone.id, solo.prospect.id)
  assert.equal(byPhone.prospects[0].stage, 'replied')

  let shared = createProspectRecord([], { businessName: 'Alpha', phone: '913-555-0101' }, now).prospects
  shared = createProspectRecord(shared, { businessName: 'Beta', phone: '913-555-0101' }, now).prospects
  const ambiguous = applyLead(shared, { source: 'email', phone: '913.555.0101', notes: 'Which shop?' }, now)
  assert.equal(ambiguous.action, 'created')
  assert.equal(ambiguous.prospects.length, 3)

  let named = createProspectRecord([], { businessName: 'Acme Plumbing', stage: 'new' }, now).prospects
  named = createProspectRecord(named, { businessName: 'Pat Example', stage: 'new' }, now).prospects
  const byBusiness = applyLead(named, { source: 'email', business: 'acme plumbing', name: 'Pat Example', notes: 'Hello' }, now)
  assert.equal(byBusiness.id, named[0].id)
  assert.match(byBusiness.prospects.find((prospect) => prospect.id === named[0].id).notes, /Name: Pat Example/)
  assert.equal(byBusiness.prospects.find((prospect) => prospect.businessName === 'Pat Example').notes, '')

  const person = createProspectRecord([], { businessName: 'Pat Example', stage: 'contacted' }, now)
  const byName = applyLead(person.prospects, { source: 'outreach', name: 'pat example', notes: 'I am interested.' }, now)
  assert.equal(byName.id, person.prospect.id)
  assert.equal(byName.prospects[0].stage, 'replied')
})

test('replies fill empty fields once, keep closed stages, and do not pull a booked demo backward', () => {
  const call = applyInbound(
    [],
    { callback_number: '913-555-0148', conversation_id: 'conv_1' },
    now,
  )
  assert.equal(call.prospect.businessName, 'Inbound caller')
  const reply = applyLead(
    call.prospects,
    {
      source: 'email',
      business: 'Example HVAC',
      name: 'Pat Example',
      email: 'Pat@example.test',
      phone: '913-555-0148',
      city: 'Olathe',
      trade: 'HVAC',
      website: 'https://hvac.example',
      notes: 'Replied from the truck.',
    },
    now,
  )
  assert.equal(reply.action, 'updated')
  assert.equal(reply.id, call.prospect.id)
  const filled = reply.prospects[0]
  assert.equal(filled.businessName, 'Example HVAC')
  assert.equal(filled.stage, 'replied')
  assert.equal(filled.source, 'inbound call')
  assert.equal(filled.email, 'Pat@example.test')
  assert.equal(filled.city, 'Olathe')
  assert.equal(filled.trade, 'HVAC')
  assert.match(filled.notes, /Name: Pat Example/)

  const richer = applyLead(
    reply.prospects,
    {
      source: 'outreach',
      email: 'Pat@example.test',
      phone: '816-555-0199',
      city: 'Lenexa',
      trade: 'Plumbing',
      website: 'https://other.example',
      business: 'Example HVAC LLC',
      externalId: 'msg_9',
      notes: 'Sent a calendar link.',
    },
    new Date('2026-10-16T12:00:00Z'),
  )
  const kept = richer.prospects[0]
  assert.equal(richer.prospects.length, 1)
  assert.equal(kept.city, 'Olathe')
  assert.equal(kept.trade, 'HVAC')
  assert.equal(kept.email, 'Pat@example.test')
  assert.equal(kept.website, 'https://hvac.example')
  assert.equal(kept.businessName, 'Example HVAC')
  assert.equal(kept.externalId, 'msg_9')
  assert.equal(kept.stage, 'replied')
  assert.match(kept.notes, /Alternate phone: 816-555-0199/)
  assert.match(kept.notes, /Alternate website: https:\/\/other\.example/)
  assert.match(kept.notes, /Alternate business: Example HVAC LLC/)
  assert.equal(kept.notes.split('Replied from the truck').length - 1, 1)
  assert.match(kept.notes, /Outreach reply\nSent a calendar link/)

  const replay = applyLead(richer.prospects, {
    source: 'outreach',
    email: 'Pat@example.test',
    phone: '816-555-0199',
    website: 'https://other.example',
    business: 'Example HVAC LLC',
    externalId: 'msg_9',
    notes: 'Sent a calendar link.',
  })
  assert.equal(replay.action, 'unchanged')
  assert.equal(replay.prospects[0].notes.split('Alternate phone').length - 1, 1)

  const booked = updateProspectRecord(replay.prospects, replay.id, { stage: 'demo booked' }, now)
  const stay = applyLead(booked.prospects, { source: 'email', email: 'Pat@example.test', notes: 'Still on for Thursday.' }, now)
  assert.equal(stay.prospects[0].stage, 'demo booked')
  assert.equal(stay.action, 'updated')

  const won = updateProspectRecord(stay.prospects, stay.id, { stage: 'won' }, now)
  const closed = applyLead(
    won.prospects,
    { source: 'outreach', email: 'Pat@example.test', stage: 'replied', notes: 'One more note.' },
    now,
  )
  assert.equal(closed.prospects[0].stage, 'won')
  assert.match(closed.prospects[0].notes, /One more note/)

  const lostSeed = createProspectRecord([], { businessName: 'Lost Co', email: 'lost@example.test', stage: 'lost' }, now)
  const lost = applyLead(lostSeed.prospects, { source: 'email', email: 'lost@example.test', stage: 'new', notes: 'Came back.' }, now)
  assert.equal(lost.prospects[0].stage, 'lost')
})

test('an explicit stage is kept, and other sources do not auto-advance', () => {
  const fresh = applyLead([], { source: 'email', business: 'New Lead Co', email: 'a@new.example', stage: 'new', notes: 'First note.' }, now)
  assert.equal(fresh.prospects[0].stage, 'new')
  assert.equal(fresh.prospects[0].source, 'email')
  const same = applyLead(fresh.prospects, { source: 'email', email: 'a@new.example', stage: 'new', notes: 'First note.' }, now)
  assert.equal(same.action, 'unchanged')
  assert.equal(same.prospects[0].stage, 'new')

  const contacted = createProspectRecord([], { businessName: 'Form Co', email: 'form@example.test', stage: 'contacted' }, now)
  const form = applyLead(contacted.prospects, { source: 'form', email: 'form@example.test', notes: 'Website form.' }, now)
  assert.equal(form.prospects[0].stage, 'contacted')
  assert.equal(form.prospects[0].source, 'manual')

  const chat = applyLead([], { source: 'widget', business: 'Widget Co', email: 'w@example.test' }, now)
  assert.equal(chat.prospects[0].source, 'website chat')
  assert.equal(chat.prospects[0].stage, 'new')

  const call = applyLead([], { source: 'Call', name: 'Sam', phone: '816-555-0142' }, now)
  assert.equal(call.prospects[0].source, 'inbound call')
  assert.equal(call.prospects[0].stage, 'new')
  assert.equal(call.prospects[0].businessName, 'Sam')
})

const mockup = {
  name: 'Pat Example',
  business: 'Summit Plumbing',
  email: 'owner@summit.example',
  phone: '913-555-0101',
  website: 'https://summit.example/',
  trade: 'Plumbers',
  source: 'form',
  notes: 'Requested a free website mockup.',
}

test('a public mockup request is saved as a new form lead without a bearer token', async () => {
  const store = memoryStore()
  const created = await handleRequest(post(mockup, { token: null }), { env, store, now })
  assert.equal(created.status, 200)
  const body = await created.json()
  assert.equal(body.ok, true)
  assert.equal(body.action, 'created')

  const [prospect] = await listProspects(store)
  assert.equal(prospect.businessName, 'Summit Plumbing')
  assert.equal(prospect.email, 'owner@summit.example')
  assert.equal(prospect.phone, '913-555-0101')
  assert.equal(prospect.website, 'https://summit.example/')
  assert.equal(prospect.trade, 'Plumbers')
  assert.equal(prospect.source, 'form')
  assert.equal(prospect.stage, 'new')
  assert.match(prospect.notes, /Name: Pat Example/)
  assert.match(prospect.notes, /Form\nRequested a free website mockup/)

  const replay = await handleRequest(post(mockup, { token: null }), { env, store, now: new Date('2026-10-16T12:00:00Z') })
  assert.equal((await replay.json()).action, 'unchanged')

  const wrongToken = await handleRequest(post(mockup, { token: 'nope' }), { env, store })
  assert.equal(wrongToken.status, 401)

  const staged = await handleRequest(post({ ...mockup, stage: 'won' }, { token: null }), { env, store })
  assert.equal(staged.status, 401)
  assert.equal((await listProspects(store)).length, 1)

  const trap = await handleRequest(post({ ...mockup, email: 'other@summit.example', fd_hp: 'bot' }, { token: null }), {
    env,
    store,
  })
  assert.equal(trap.status, 200)
  assert.equal((await trap.json()).action, 'unchanged')
  assert.equal((await listProspects(store)).length, 1)
})

test('a public mockup does not move an existing booked prospect backward', async () => {
  const seeded = createProspectRecord(
    [],
    { businessName: 'Kept Co', email: 'kept@summit.example', stage: 'demo booked', source: 'booking' },
    now,
  )
  const store = memoryStore()
  const saved = await updateProspects(store, () => ({ prospects: seeded.prospects, action: 'created', id: seeded.prospect.id }))
  assert.equal(saved.error, undefined)
  const filled = await handleRequest(
    post({ ...mockup, business: 'Kept Co', email: 'kept@summit.example', notes: 'please overwrite' }, { token: null }),
    { env, store, now: new Date('2026-10-16T12:00:00Z') },
  )
  assert.equal(filled.status, 200)
  assert.equal((await filled.json()).action, 'updated')
  const [prospect] = await listProspects(store)
  assert.equal(prospect.stage, 'demo booked')
  assert.equal(prospect.source, 'booking')
  assert.equal(prospect.trade, 'Plumbers')
  assert.match(prospect.notes, /Requested a free website mockup/)
  assert.equal(prospect.notes.includes('please overwrite'), false)
})
