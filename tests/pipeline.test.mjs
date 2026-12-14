import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import test from 'node:test'
import { COOKIE_NAME, passwordsMatch, signSession, verifySession } from '../netlify/functions/_shared/auth.mjs'
import { parseCsv } from '../netlify/functions/_shared/csv.mjs'
import { buildAlert, handle } from '../netlify/functions/elevenlabs-call-alert.mjs'
import { handleRequest } from '../netlify/functions/admin.mjs'
import {
  INBOUND_SOURCE,
  RESEARCH_SOURCE,
  WIDGET_SOURCE,
  applyInbound,
  callIsIgnored,
  createProspectRecord,
  importRecords,
  listProspects,
  memoryStore,
  phoneKey,
  updateProspectRecord,
  updateProspects,
  upsertFromCallAlert,
} from '../netlify/functions/_shared/prospects.mjs'

const env = { ADMIN_PASSWORD: 'correct horse battery', ADMIN_SESSION_SECRET: 'test-session-secret-value' }

function cookieFrom(response) {
  const raw = response.headers.get('set-cookie') || ''
  const pair = raw.split(';')[0]
  const value = pair.slice(pair.indexOf('=') + 1)
  return { raw, value }
}

async function login(store, now = Date.now()) {
  const response = await handleRequest(
    new Request('https://frontdeskkc.com/api/admin/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://frontdeskkc.com' },
      body: JSON.stringify({ password: env.ADMIN_PASSWORD }),
    }),
    { env, store, now },
  )
  assert.equal(response.status, 200)
  return cookieFrom(response).value
}

function authed(path, { method = 'GET', token, body, origin = 'https://frontdeskkc.com' } = {}) {
  return new Request(`https://frontdeskkc.com${path}`, {
    method,
    headers: {
      origin,
      cookie: token ? `${COOKIE_NAME}=${token}` : '',
      ...(body ? { 'content-type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
}

test('session cookie is signed, httpOnly, and not the password', async () => {
  const store = memoryStore()
  const response = await handleRequest(
    new Request('https://frontdeskkc.com/api/admin/login', {
      method: 'POST',
      headers: { origin: 'https://frontdeskkc.com' },
      body: JSON.stringify({ password: env.ADMIN_PASSWORD }),
    }),
    { env, store },
  )
  const { raw, value } = cookieFrom(response)
  assert.match(raw, /HttpOnly/i)
  assert.match(raw, /SameSite=Strict/i)
  assert.match(raw, /Secure/i)
  assert.equal(raw.includes(env.ADMIN_PASSWORD), false)
  assert.equal(verifySession(env.ADMIN_SESSION_SECRET, value), true)
  assert.equal(verifySession(env.ADMIN_SESSION_SECRET, `${value}x`), false)
  assert.equal(passwordsMatch(env.ADMIN_PASSWORD, 'nope'), false)
})

test('login fails closed when env is missing and rejects a bad password', async () => {
  const store = memoryStore()
  const missing = await handleRequest(
    new Request('https://frontdeskkc.com/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ password: 'anything' }),
    }),
    { env: {}, store },
  )
  assert.equal(missing.status, 503)

  const wrong = await handleRequest(
    new Request('https://frontdeskkc.com/api/admin/login', {
      method: 'POST',
      headers: { origin: 'https://frontdeskkc.com' },
      body: JSON.stringify({ password: 'nope' }),
    }),
    { env, store },
  )
  assert.equal(wrong.status, 401)
  assert.equal(wrong.headers.get('set-cookie'), null)
  assert.equal(wrong.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive')
})

test('prospect endpoints require the session cookie', async () => {
  const store = memoryStore()
  const denied = await handleRequest(authed('/api/admin/prospects'), { env, store })
  assert.equal(denied.status, 401)

  const token = await login(store)
  const created = await handleRequest(
    authed('/api/admin/prospects', {
      method: 'POST',
      token,
      body: { businessName: 'Example Plumbing', trade: 'Plumbing', city: 'Olathe, KS', phone: '913-555-0101' },
    }),
    { env, store },
  )
  assert.equal(created.status, 201)
  const prospect = (await created.json()).prospect
  assert.equal(prospect.stage, 'new')
  assert.equal(prospect.source, 'manual')

  const patched = await handleRequest(
    authed(`/api/admin/prospects/${prospect.id}`, { method: 'PATCH', token, body: { stage: 'contacted' } }),
    { env, store },
  )
  assert.equal(patched.status, 200)
  assert.equal((await patched.json()).prospect.stage, 'contacted')

  const listed = await handleRequest(authed('/api/admin/prospects', { token }), { env, store })
  assert.equal((await listed.json()).prospects.length, 1)

  const removed = await handleRequest(authed(`/api/admin/prospects/${prospect.id}`, { method: 'DELETE', token }), { env, store })
  assert.equal(removed.status, 200)
  const after = await handleRequest(authed('/api/admin/prospects', { token }), { env, store })
  assert.equal((await after.json()).prospects.length, 0)
})

test('cross-origin mutations are rejected', async () => {
  const store = memoryStore()
  const response = await handleRequest(
    new Request('https://frontdeskkc.com/api/admin/login', {
      method: 'POST',
      headers: { origin: 'https://evil.example', 'content-type': 'application/json' },
      body: JSON.stringify({ password: env.ADMIN_PASSWORD }),
    }),
    { env, store },
  )
  assert.equal(response.status, 403)
})

test('csv import merges emails by business name and stays idempotent', async () => {
  const prospectsCsv = [
    'business_name,trade,city,phone,website,review_signal,gaps,score_1to5,score_reason,source_urls',
    '"Sample Plumbing, LLC",Plumbing,"Olathe, KS",913-555-0100,https://example.test,"4 stars","No booking, no chat",5,"Busy, no site",https://example.test/a',
    'Northwind Electric,Electrical,"Shawnee, KS",913-555-0114,none found,,,,,',
  ].join('\n')
  const emailsCsv = [
    'business_name,email,source_url,note',
    '"Sample Plumbing, LLC",owner@example.test,https://example.test/contact,owner email',
    '"sample plumbing, llc",other@example.test,https://example.test/alt,second address',
    'Missing Name Co,missing@example.test,,no matching prospect yet',
  ].join('\n')

  const first = importRecords([], { prospectsCsv, emailsCsv }, new Date('2026-10-15T12:00:00Z'))
  assert.equal(first.error, undefined)
  assert.equal(first.created, 3)
  assert.equal(first.emailsMerged, 3)
  const plumbing = first.prospects.find((prospect) => prospect.businessName === 'Sample Plumbing, LLC')
  assert.equal(plumbing.stage, 'new')
  assert.equal(plumbing.source, RESEARCH_SOURCE)
  assert.equal(plumbing.email, 'owner@example.test')
  assert.equal(plumbing.city, 'Olathe, KS')
  assert.equal(plumbing.score_1to5, '5')
  assert.equal(first.prospects.find((prospect) => prospect.businessName === 'Northwind Electric').score_1to5, '')
  assert.match(plumbing.notes, /No booking, no chat/)
  assert.match(plumbing.notes, /Alternate email: other@example.test/)
  assert.equal(first.prospects.find((prospect) => prospect.businessName === 'Missing Name Co').email, 'missing@example.test')

  const again = importRecords(first.prospects, { prospectsCsv, emailsCsv }, new Date('2026-10-16T12:00:00Z'))
  assert.equal(again.created, 0)
  assert.equal(again.updated, 0)
  assert.equal(again.prospects.length, 3)

  const moved = updateProspectRecord(again.prospects, plumbing.id, { stage: 'demo booked' }, new Date('2026-10-16T13:00:00Z'))
  const third = importRecords(moved.prospects, { prospectsCsv, emailsCsv })
  const kept = third.prospects.find((prospect) => prospect.id === plumbing.id)
  assert.equal(kept.stage, 'demo booked')
  assert.equal(kept.score_1to5, '5')
})

test('stored score_1to5 is returned and kept when the stage changes', async () => {
  const store = memoryStore()
  const token = await login(store)
  const imported = await handleRequest(
    authed('/api/admin/import', {
      method: 'POST',
      token,
      body: {
        prospectsCsv:
          'business_name,trade,score_1to5\nSample Plumbing,Plumbing,4\nBlank Score,Electrical,9\n',
      },
    }),
    { env, store },
  )
  assert.equal(imported.status, 200)
  const body = await imported.json()
  const sample = body.prospects.find((prospect) => prospect.businessName === 'Sample Plumbing')
  const blank = body.prospects.find((prospect) => prospect.businessName === 'Blank Score')
  assert.equal(sample.score_1to5, '4')
  assert.equal(blank.score_1to5, '')

  const patched = await handleRequest(
    authed(`/api/admin/prospects/${sample.id}`, { method: 'PATCH', token, body: { stage: 'won' } }),
    { env, store },
  )
  assert.equal(patched.status, 200)
  const saved = await patched.json()
  assert.equal(saved.prospect.stage, 'won')
  assert.equal(saved.prospect.score_1to5, '4')
})

test('csv import does not clear a sticky do-not-contact flag or an existing city', () => {
  const created = applyInbound([], {
    business_name: 'Example HVAC',
    callback_number: '913-555-0148',
    city: 'Overland Park',
    trade: 'HVAC',
    do_not_contact: true,
    conversation_id: 'conv_keep',
  })
  const imported = importRecords(created.prospects, {
    prospectsCsv: 'business_name,trade,city,phone\nExample HVAC,Plumbing,Lenexa,913-555-0148\n',
  })
  const prospect = imported.prospects.find((item) => item.businessName === 'Example HVAC')
  assert.equal(prospect.doNotContact, true)
  assert.equal(prospect.city, 'Overland Park')
  assert.equal(prospect.trade, 'HVAC')
})

test('quoted csv cells survive commas and newlines', () => {
  const parsed = parseCsv('business_name,note\n"Acme, LLC","line one\nline two"\n')
  assert.equal(parsed.rows[0].business_name, 'Acme, LLC')
  assert.equal(parsed.rows[0].note, 'line one\nline two')
})

test('phone keys ignore formatting and a second number', () => {
  assert.equal(phoneKey('(913) 555-0148'), phoneKey('+1 913.555.0148'))
  assert.equal(phoneKey('816-555-0100 / 913-555-0199'), '8165550100')
})

test('inbound calls create a new prospect and dedupe by phone without resetting stage', () => {
  const alert = {
    caller_name: 'Pat Example',
    business_name: 'Example HVAC',
    business_type: 'HVAC',
    callback_number: '(913) 555-0148',
    email: 'pat@example.test',
    summary: 'Wants a demo next Tuesday.',
    conversation_id: 'conv_1',
    is_lead: true,
  }
  const created = applyInbound([], alert, new Date('2026-10-15T15:00:00Z'))
  assert.equal(created.created, true)
  assert.equal(created.prospect.stage, 'new')
  assert.equal(created.prospect.source, INBOUND_SOURCE)
  assert.equal(created.prospect.trade, 'HVAC')
  assert.equal(created.prospect.city, '')
  assert.equal(created.prospect.doNotContact, false)
  assert.match(created.prospect.notes, /Pat Example/)
  assert.match(created.prospect.notes, /Wants a demo next Tuesday/)
  assert.match(created.prospect.notes, /913\) 555-0148/)

  const moved = updateProspectRecord(created.prospects, created.prospect.id, { stage: 'demo booked' })
  const again = applyInbound(
    moved.prospects,
    { ...alert, callback_number: '9135550148', conversation_id: 'conv_2', summary: 'Called again about pricing.' },
    new Date('2026-10-16T15:00:00Z'),
  )
  assert.equal(again.prospects.length, 1)
  assert.equal(again.prospect.stage, 'demo booked')
  assert.equal(again.prospect.source, INBOUND_SOURCE)
  assert.match(again.prospect.notes, /Called again about pricing/)

  const retry = applyInbound(again.prospects, { ...alert, callback_number: '+1-913-555-0148' }, new Date('2026-10-16T16:00:00Z'))
  assert.equal(retry.prospects.length, 1)
  assert.equal(retry.prospect.notes.split('Inbound call').length - 1, 2)
})

test('buildAlert reads collection fields and puts do-not-contact at the top', () => {
  const alert = buildAlert({
    data: {
      conversation_id: 'conv_dnc',
      metadata: { call_duration_secs: 88 },
      analysis: {
        transcript_summary: 'Asked not to be called.',
        data_collection_results: {
          caller_name: { value: 'Pat Example', rationale: 'gave a name' },
          business_name: { value: 'Example HVAC', rationale: '' },
          business_type: { value: 'contractor', rationale: '' },
          callback_number: { value: '913-555-0148', rationale: '' },
          email: { value: 'pat@example.test', rationale: '' },
          interest: { value: 'missed-call text back', rationale: '' },
          preferred_time: { value: 'Tuesday', rationale: '' },
          is_lead: { value: true, rationale: '' },
          lead_temperature: { value: 'warm', rationale: '' },
          city: { value: '  Overland Park  ', rationale: 'said Overland Park' },
          trade: { value: 'HVAC', rationale: 'installs furnaces' },
          heard_about_us: { value: 'Google', rationale: 'searched for it' },
          do_not_contact: { value: 'true', rationale: 'asked not to be contacted' },
          outcome: { value: 'callback requested', rationale: '' },
        },
      },
    },
  })
  assert.equal(alert.caller_name, 'Pat Example')
  assert.equal(alert.business_name, 'Example HVAC')
  assert.equal(alert.city, 'Overland Park')
  assert.equal(alert.trade, 'HVAC')
  assert.equal(alert.heard_about_us, 'Google')
  assert.equal(alert.do_not_contact, true)
  assert.equal(alert.outcome, 'callback requested')
  assert.equal(alert.text.startsWith('DO NOT CONTACT\n'), true)
  assert.match(alert.text, /City: Overland Park/)
  assert.match(alert.text, /Trade: HVAC/)
  assert.match(alert.text, /Heard about us: Google/)
  assert.match(alert.text, /Outcome: callback requested/)
  assert.match(alert.text, /Pat Example/)

  const rawTrue = buildAlert({
    data: { analysis: { data_collection_results: { do_not_contact: true, city: "Lee's Summit" } } },
  })
  assert.equal(rawTrue.do_not_contact, true)
  assert.equal(rawTrue.city, "Lee's Summit")
  assert.equal(rawTrue.text.startsWith('DO NOT CONTACT\n'), true)

  const padded = buildAlert({
    data: { analysis: { data_collection_results: { do_not_contact: { value: ' TRUE ', rationale: 'caps' } } } },
  })
  assert.equal(padded.do_not_contact, true)
  assert.equal(padded.text.startsWith('DO NOT CONTACT\n'), true)
})

test('buildAlert tolerates missing fields and a false do-not-contact flag', () => {
  const missing = buildAlert({ data: { analysis: { data_collection_results: { caller_name: 'Sam' } } } })
  assert.equal(missing.city, null)
  assert.equal(missing.trade, null)
  assert.equal(missing.heard_about_us, null)
  assert.equal(missing.outcome, null)
  assert.equal(missing.do_not_contact, null)
  assert.equal(missing.caller_name, 'Sam')
  assert.equal(missing.text.includes('DO NOT CONTACT'), false)
  assert.match(missing.text, /^New FrontDesk call lead/)

  const noValue = buildAlert({
    data: {
      analysis: {
        data_collection_results: {
          city: { rationale: 'not mentioned' },
          do_not_contact: { value: false, rationale: 'happy to be called' },
        },
      },
    },
  })
  assert.equal(noValue.city, null)
  assert.equal(noValue.do_not_contact, false)
  assert.equal(noValue.text.includes('DO NOT CONTACT'), false)

  const stringFalse = buildAlert({
    data: { analysis: { data_collection_results: { do_not_contact: 'false' } } },
  })
  assert.equal(stringFalse.do_not_contact, false)
  assert.equal(stringFalse.text.includes('DO NOT CONTACT'), false)

  const empty = buildAlert({})
  assert.equal(empty.do_not_contact, null)
  assert.equal(empty.text.includes('DO NOT CONTACT'), false)
  assert.match(empty.text, /unknown/)
})

test('do-not-contact sticks on the prospect and later calls do not clear it', async () => {
  const store = memoryStore()
  const alert = {
    caller_name: 'Pat Example',
    business_name: 'Example HVAC',
    business_type: 'contractor',
    callback_number: '(913) 555-0148',
    city: 'Overland Park',
    trade: 'HVAC',
    heard_about_us: 'Google',
    do_not_contact: 'true',
    outcome: 'asked for a callback',
    conversation_id: 'conv_dnc',
    summary: 'Wants pricing.',
  }
  const created = await upsertFromCallAlert(alert, store)
  assert.equal(created.created, true)
  assert.equal(created.prospect.doNotContact, true)
  assert.equal(created.prospect.city, 'Overland Park')
  assert.equal(created.prospect.trade, 'HVAC')
  assert.equal(created.prospect.heardAboutUs, 'Google')
  assert.equal(created.prospect.outcome, 'asked for a callback')
  assert.equal(created.prospect.stage, 'new')
  assert.match(created.prospect.notes, /DO NOT CONTACT/)
  assert.match(created.prospect.notes, /Heard about us: Google/)

  const again = await upsertFromCallAlert(
    {
      ...alert,
      conversation_id: 'conv_dnc_2',
      do_not_contact: false,
      city: 'Lenexa',
      trade: 'Plumbing',
      heard_about_us: 'Referral',
      outcome: 'not interested',
      summary: 'Called again.',
    },
    store,
  )
  assert.equal(again.created, false)
  assert.equal(again.prospects.length, 1)
  assert.equal(again.prospect.stage, 'new')
  assert.equal(again.prospect.doNotContact, true)
  assert.equal(again.prospect.city, 'Overland Park')
  assert.equal(again.prospect.trade, 'HVAC')
  assert.equal(again.prospect.heardAboutUs, 'Google')
  assert.equal(again.prospect.outcome, 'not interested')

  const [stored] = await listProspects(store)
  assert.equal(stored.doNotContact, true)
  assert.equal(stored.city, 'Overland Park')
  assert.equal(stored.heardAboutUs, 'Google')
  assert.equal(stored.outcome, 'not interested')

  const moved = updateProspectRecord(again.prospects, again.prospect.id, { stage: 'contacted' })
  assert.equal(moved.prospect.stage, 'contacted')
  assert.equal(moved.prospect.doNotContact, true)
  assert.equal(moved.prospect.city, 'Overland Park')
  assert.equal(moved.prospect.outcome, 'not interested')

  const filled = applyInbound(
    [],
    { business_name: 'No City Co', business_type: 'Electrical', callback_number: '8165550199', conversation_id: 'conv_a' },
    new Date('2026-10-15T12:00:00Z'),
  )
  assert.equal(filled.prospect.trade, 'Electrical')
  assert.equal(filled.prospect.city, '')
  assert.equal(filled.prospect.doNotContact, false)
  const withCity = applyInbound(
    filled.prospects,
    { callback_number: '816-555-0199', city: 'Kansas City', heard_about_us: 'Yard sign', conversation_id: 'conv_b' },
    new Date('2026-10-16T12:00:00Z'),
  )
  assert.equal(withCity.prospects.length, 1)
  assert.equal(withCity.prospect.trade, 'Electrical')
  assert.equal(withCity.prospect.city, 'Kansas City')
  assert.equal(withCity.prospect.heardAboutUs, 'Yard sign')
  assert.equal(withCity.prospect.doNotContact, false)
  assert.equal(withCity.prospect.stage, 'new')
})

test('call relay still forwards and also saves the prospect', async () => {
  const secret = 'webhook-secret'
  const payload = {
    type: 'post_call_transcription',
    data: {
      conversation_id: 'conv_9',
      analysis: {
        transcript_summary: 'Needs a missed-call text back.',
        data_collection_results: {
          caller_name: { value: 'Riley Example' },
          business_name: { value: 'Example Roofing' },
          callback_number: { value: '816-555-0177' },
          is_lead: { value: true },
        },
      },
    },
  }
  const raw = JSON.stringify(payload)
  const t = Math.floor(Date.now() / 1000)
  const sig = createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex')
  const request = new Request('https://frontdeskkc.com/.netlify/functions/elevenlabs-call-alert', {
    method: 'POST',
    headers: { 'elevenlabs-signature': `t=${t},v0=${sig}` },
    body: raw,
  })
  const store = memoryStore()
  let forwarded
  const { upsertFromCallAlert } = await import('../netlify/functions/_shared/prospects.mjs')
  const response = await handle(
    request,
    { ELEVENLABS_WEBHOOK_SECRET: secret, FRONTDESK_ALERT_WEBHOOK_AUTH: 'token' },
    async (_url, init) => {
      forwarded = JSON.parse(init.body)
      return new Response('ok', { status: 200 })
    },
    { upsertProspect: (alert) => upsertFromCallAlert(alert, store) },
  )
  assert.equal(response.status, 200)
  assert.equal((await response.json()).forwarded, true)
  assert.equal(forwarded.business_name, 'Example Roofing')
  assert.equal(forwarded.caller_id, undefined)
  assert.equal(forwarded.channel, undefined)
  assert.match(forwarded.text, /Riley Example/)
  const { listProspects } = await import('../netlify/functions/_shared/prospects.mjs')
  const prospects = await listProspects(store)
  assert.equal(prospects.length, 1)
  assert.equal(prospects[0].source, 'inbound call')
  assert.equal(prospects[0].stage, 'new')
  assert.equal(phoneKey(prospects[0].phone), '8165550177')
})

test('a prospect save failure does not change the alert response', async () => {
  const secret = 'webhook-secret'
  const raw = JSON.stringify({ type: 'post_call_transcription', data: { conversation_id: 'conv_x' } })
  const t = Math.floor(Date.now() / 1000)
  const sig = createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex')
  const response = await handle(
    new Request('https://frontdeskkc.com/.netlify/functions/elevenlabs-call-alert', {
      method: 'POST',
      headers: { 'elevenlabs-signature': `t=${t},v0=${sig}` },
      body: raw,
    }),
    { ELEVENLABS_WEBHOOK_SECRET: secret, FRONTDESK_ALERT_WEBHOOK_AUTH: 'Bearer token' },
    async () => new Response('ok', { status: 200 }),
    {
      upsertProspect: async () => {
        throw new Error('blobs down')
      },
    },
  )
  assert.equal(response.status, 200)
  assert.equal((await response.json()).forwarded, true)
})

test('unsigned webhooks are still rejected before any save', async () => {
  let saved = false
  const response = await handle(
    new Request('https://frontdeskkc.com/.netlify/functions/elevenlabs-call-alert', {
      method: 'POST',
      headers: { 'elevenlabs-signature': 't=1,v0=abcd' },
      body: '{}',
    }),
    { ELEVENLABS_WEBHOOK_SECRET: 'webhook-secret', FRONTDESK_ALERT_WEBHOOK_AUTH: 'token' },
    async () => new Response('ok'),
    {
      upsertProspect: async () => {
        saved = true
      },
    },
  )
  assert.equal(response.status, 401)
  assert.equal(saved, false)
})

function signedCall(payload, secret = 'webhook-secret') {
  const raw = JSON.stringify(payload)
  const t = Math.floor(Date.now() / 1000)
  const sig = createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex')
  return new Request('https://frontdeskkc.com/.netlify/functions/elevenlabs-call-alert', {
    method: 'POST',
    headers: { 'elevenlabs-signature': `t=${t},v0=${sig}` },
    body: raw,
  })
}

test('the test handset is ignored, and FRONTDESK_IGNORED_CALLERS adds numbers', () => {
  assert.equal(callIsIgnored({ callback_number: '+1 (816) 384-6282' }), true)
  assert.equal(callIsIgnored({ caller_id: '816.384.6282', callback_number: '913-555-0101' }), true)
  assert.equal(callIsIgnored({ callback_number: '913-555-0100 / 816-384-6282' }), true)
  assert.equal(callIsIgnored({ callback_number: '913-555-0100' }, 'nope,,'), false)
  assert.equal(callIsIgnored({ callback_number: '(913) 555-0199' }, '+19135550199'), true)
  assert.equal(callIsIgnored({ callback_number: '+18163846282' }, '+19135550199'), true)
})

test('an ignored caller does not create or update a pipeline prospect', async () => {
  const store = memoryStore()
  const seeded = createProspectRecord([], { businessName: 'Keep Me', phone: '(816) 384-6282', stage: 'contacted' })
  const saved = await updateProspects(store, () => seeded)
  assert.equal(saved.error, undefined)

  const skipped = await upsertFromCallAlert(
    {
      callback_number: '+1 816-384-6282',
      business_name: 'Changed',
      summary: 'This was a test.',
      conversation_id: 'conv_test_line',
    },
    store,
  )
  assert.equal(skipped.ignored, true)
  const [prospect] = await listProspects(store)
  assert.equal(prospect.businessName, 'Keep Me')
  assert.equal(prospect.stage, 'contacted')
  assert.equal(prospect.notes, '')

  const extra = await upsertFromCallAlert(
    { callback_number: '913-555-0199', business_name: 'Also skip', conversation_id: 'conv_extra' },
    store,
    { ignoredCallers: '913-555-0199' },
  )
  assert.equal(extra.ignored, true)
  assert.equal((await listProspects(store)).length, 1)
})

test('the call relay skips ignored callers and still forwards the alert', async () => {
  const secret = 'webhook-secret'
  const payload = {
    type: 'post_call_transcription',
    data: {
      conversation_id: 'conv_will',
      metadata: { phone_call: { external_number: '+18163846282' } },
      analysis: {
        data_collection_results: {
          business_name: { value: 'Test Co' },
          callback_number: { value: '913-555-0100' },
        },
      },
    },
  }
  let saved = false
  let forwarded
  const response = await handle(
    signedCall(payload, secret),
    { ELEVENLABS_WEBHOOK_SECRET: secret, FRONTDESK_ALERT_WEBHOOK_AUTH: 'token', FRONTDESK_IGNORED_CALLERS: '+19135550199' },
    async (_url, init) => {
      forwarded = JSON.parse(init.body)
      return new Response('ok', { status: 200 })
    },
    {
      upsertProspect: async () => {
        saved = true
      },
    },
  )
  assert.equal(response.status, 200)
  assert.equal((await response.json()).forwarded, true)
  assert.equal(saved, false)
  assert.equal(forwarded.business_name, 'Test Co')
  assert.equal(forwarded.caller_id, undefined)
  assert.equal(forwarded.channel, undefined)

  const store = memoryStore()
  let normalSaved = false
  const normal = await handle(
    signedCall(
      {
        type: 'post_call_transcription',
        data: {
          conversation_id: 'conv_real',
          analysis: { data_collection_results: { callback_number: { value: '816-555-0177' }, business_name: { value: 'Real Co' } } },
        },
      },
      secret,
    ),
    { ELEVENLABS_WEBHOOK_SECRET: secret, FRONTDESK_ALERT_WEBHOOK_AUTH: 'token', FRONTDESK_IGNORED_CALLERS: '+19135550199' },
    async () => new Response('ok', { status: 200 }),
    { upsertProspect: (alert) => upsertFromCallAlert(alert, store).then(() => { normalSaved = true }) },
  )
  assert.equal(normal.status, 200)
  assert.equal(normalSaved, true)
  const [prospect] = await listProspects(store)
  assert.equal(prospect.businessName, 'Real Co')
  assert.equal(prospect.source, INBOUND_SOURCE)
})

test('website chats are stored separately from phone calls', () => {
  const widget = buildAlert({
    data: {
      conversation_id: 'conv_web',
      metadata: { conversation_initiation_source: 'widget' },
      conversation_initiation_client_data: { dynamic_variables: { channel: 'web' } },
      analysis: {
        transcript_summary: 'Asked about missed-call text back.',
        data_collection_results: {
          caller_name: { value: 'Pat Example' },
          business_name: { value: 'Chat Co' },
        },
      },
    },
  })
  assert.equal(widget.channel, 'web')
  assert.equal(widget.caller_id, null)
  assert.match(widget.text, /Channel: website chat/)
  const created = applyInbound([], widget, new Date('2026-10-15T12:00:00Z'))
  assert.equal(created.prospect.source, WIDGET_SOURCE)
  assert.match(created.prospect.notes, /^Website chat/)
  assert.match(created.prospect.notes, /Pat Example/)

  const phone = buildAlert({
    data: {
      conversation_id: 'conv_phone',
      metadata: {
        phone_call: { external_number: '+19135550148' },
        conversation_initiation_source: 'twilio',
      },
      conversation_initiation_client_data: {
        dynamic_variables: { channel: 'web', system__caller_id: '+18165550100' },
      },
      analysis: {
        data_collection_results: {
          callback_number: { value: '913-555-0148' },
          business_name: { value: 'Phone Co' },
        },
      },
    },
  })
  assert.equal(phone.channel, 'phone')
  assert.equal(phone.caller_id, '+19135550148')
  assert.equal(phone.text.includes('Channel: website chat'), false)
  const called = applyInbound([], phone)
  assert.equal(called.prospect.source, INBOUND_SOURCE)
  assert.match(called.prospect.notes, /^Inbound call/)

  const fromVariable = buildAlert({
    data: {
      conversation_initiation_client_data: { dynamic_variables: { system__caller_id: '+1 816-384-6282' } },
      analysis: { data_collection_results: { business_name: { value: 'Nope' } } },
    },
  })
  assert.equal(fromVariable.caller_id, '+1 816-384-6282')
  assert.equal(callIsIgnored(fromVariable), true)
})

test('expired sessions are rejected', async () => {
  const store = memoryStore()
  const issuedAt = Date.now() - 20 * 24 * 60 * 60 * 1000
  const token = signSession(env.ADMIN_SESSION_SECRET, issuedAt)
  const response = await handleRequest(authed('/api/admin/prospects', { token }), { env, store, now: Date.now() })
  assert.equal(response.status, 401)
})
