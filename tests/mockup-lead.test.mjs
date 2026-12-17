import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  MOCKUP_NOTE,
  MOCKUP_PATH,
  TRADE_LABELS,
  buildMockupLead,
  gatePublicMockup,
  mockupHref,
  tradeFromQuery,
} from '../src/lib/mockup-lead.mjs'

const valid = {
  name: 'Pat Example',
  business: 'Summit Plumbing',
  email: 'Owner@Summit.Example',
  phone: '(913) 555-0101',
  website: 'summit.example',
  trade: 'Plumbers',
  source: 'form',
  notes: 'ignore this',
}

test('trade query values match the nav slugs and labels', () => {
  const nav = readFileSync(new URL('../src/content/trades/nav.ts', import.meta.url), 'utf8')
  const slugs = [...nav.matchAll(/slug: '([^']+)'/g)].map((match) => match[1])
  const labels = [...nav.matchAll(/label: '([^']+)'/g)].map((match) => match[1])
  assert.equal(slugs.length, 11)
  assert.deepEqual(
    slugs.map((slug) => tradeFromQuery(slug)),
    labels,
  )
  assert.equal(tradeFromQuery('Plumbers'), 'Plumbers')
  assert.equal(tradeFromQuery('other'), 'Other')
  assert.equal(tradeFromQuery('not-a-trade'), '')
  assert.equal(mockupHref('hvac'), `${MOCKUP_PATH}?trade=hvac`)
  assert.equal(mockupHref(''), MOCKUP_PATH)
  assert.equal(mockupHref('Other'), MOCKUP_PATH)
  assert.ok(TRADE_LABELS.includes('Roofing'))
  assert.ok(TRADE_LABELS.includes('Other'))
})

test('a mockup lead keeps the pipeline fields and drops anything else', () => {
  const built = buildMockupLead(valid)
  assert.equal(built.errors, undefined)
  assert.deepEqual(built.body, {
    name: 'Pat Example',
    business: 'Summit Plumbing',
    email: 'Owner@Summit.Example',
    phone: '(913) 555-0101',
    website: 'https://summit.example/',
    trade: 'Plumbers',
    source: 'form',
    notes: MOCKUP_NOTE,
  })
  assert.equal('stage' in built.body, false)
  assert.equal('externalId' in built.body, false)
  assert.equal(JSON.stringify(built.body).includes('Owner@Summit.Example'), true)
})

test('the short form needs only name, email, and phone, and keeps a trade from the query', () => {
  const built = buildMockupLead({
    name: 'Pat Example',
    email: 'pat@example.com',
    phone: '913-555-0101',
    trade: 'HVAC',
  })
  assert.equal(built.errors, undefined)
  assert.deepEqual(built.body, {
    name: 'Pat Example',
    email: 'pat@example.com',
    phone: '913-555-0101',
    trade: 'HVAC',
    source: 'form',
    notes: MOCKUP_NOTE,
  })
  assert.equal('business' in built.body, false)
  assert.equal('website' in built.body, false)
})

test('client validation names the missing and bad fields', () => {
  const missing = buildMockupLead({})
  assert.equal(missing.body, undefined)
  assert.equal(missing.errors.name, 'Name is required')
  assert.equal(missing.errors.business, undefined)
  assert.equal(missing.errors.phone, 'Phone is required')
  assert.equal(missing.errors.email, 'Email is required')

  const bad = buildMockupLead({
    ...valid,
    email: 'not-an-email',
    phone: '555',
    website: 'javascript:alert(1)',
    trade: 'Everywhere',
  })
  assert.equal(bad.errors.email, 'Email looks invalid')
  assert.equal(bad.errors.phone, 'Phone looks invalid')
  assert.equal(bad.errors.website, 'Website looks invalid')
  assert.equal(bad.errors.trade, 'Trade looks invalid')
})

test('the public gate allows the form, blocks stage changes, and swallows the honeypot', () => {
  const open = gatePublicMockup(valid)
  assert.equal(open.lead.notes, MOCKUP_NOTE)
  assert.equal(open.lead.trade, 'Plumbers')
  assert.equal('fd_hp' in open.lead, false)

  const bare = gatePublicMockup({
    name: 'Pat Example',
    business: 'Summit Plumbing',
    email: 'owner@summit.example',
    phone: '9135550101',
    source: 'form',
  })
  assert.equal(bare.lead.website, undefined)
  assert.equal(bare.lead.trade, undefined)
  assert.equal(bare.lead.stage, undefined)

  assert.equal(gatePublicMockup({ ...valid, stage: 'won' }).status, 401)
  assert.equal(gatePublicMockup({ ...valid, externalId: 'msg_1' }).status, 401)
  assert.equal(gatePublicMockup({ ...valid, source: 'email' }).status, 401)
  assert.equal(gatePublicMockup({ source: 'form' }).status, 400)

  const trap = gatePublicMockup({ ...valid, fd_hp: 'a company' })
  assert.equal(trap.honeypot, true)
  assert.equal(trap.lead, undefined)
})
