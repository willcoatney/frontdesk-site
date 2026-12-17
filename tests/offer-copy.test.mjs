import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'

const SRC = new URL('../src/', import.meta.url)

function files(dir, found = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) files(path, found)
    else if (/\.(ts|tsx)$/.test(entry.name)) found.push(path)
  }
  return found
}

test('prices stay on the published plans', () => {
  const pricing = readFileSync(new URL('../src/content/pricing.ts', import.meta.url), 'utf8')
  assert.match(pricing, /price: 197/)
  assert.match(pricing, /price: 397/)
  assert.match(pricing, /price: 797/)
  assert.match(pricing, /setup: 297/)
  assert.match(pricing, /setup: 497/)
  assert.match(pricing, /setup: 997/)
})

test('plan scope uses the SEO brief quantities', () => {
  const scope = readFileSync(new URL('../src/data/plan-scope.ts', import.meta.url), 'utf8')
  assert.match(scope, /pagesOptimized: 1/)
  assert.match(scope, /pagesAtLaunch: 6/)
  assert.match(scope, /pagesRefreshedPerQuarter: 2/)
  assert.match(scope, /googlePostsLabel: '1-2'/)
  assert.match(scope, /keywordsResearched: 25/)
  assert.match(scope, /keywordsTracked: 10/)
  assert.match(scope, /pagesAtLaunch: 15/)
  assert.match(scope, /googlePostsPerMonth: 4/)
  assert.match(scope, /websitePostsPerMonth: 2/)
  assert.match(scope, /serviceAreaPagesAtLaunch: 3/)
  assert.match(scope, /citationsFirst90Days: 25/)
  assert.match(scope, /linkOutreachAttemptsPerMonth: 3/)
  assert.match(scope, /strategyCallMinutes: 30/)
})

test('demo length and go-live are the confirmed values', () => {
  const timing = readFileSync(new URL('../src/content/offer-timing.ts', import.meta.url), 'utf8')
  assert.match(timing, /DEMO_MINUTES = 15/)
  assert.match(timing, /GO_LIVE = 'about two weeks'/)
  assert.equal(/DRAFT pending Will/.test(timing), false)
})

test('body copy does not keep the old demo or go-live answers', () => {
  const banned = [/30-minute/i, /thirty minutes/i, /half an hour/i, /about a week/i]
  for (const file of files(SRC.pathname)) {
    const text = readFileSync(file, 'utf8')
    for (const pattern of banned) {
      assert.equal(pattern.test(text), false, `${file} still matches ${pattern}`)
    }
  }
})

test('the primary CTA is the free website mockup and the phone number stays', () => {
  const links = readFileSync(new URL('../src/components/trade/links.tsx', import.meta.url), 'utf8')
  const lead = readFileSync(new URL('../src/lib/mockup-lead.mjs', import.meta.url), 'utf8')
  const booking = readFileSync(new URL('../src/content/booking.ts', import.meta.url), 'utf8')
  assert.match(lead, /Request Your Free Website Mockup/)
  assert.match(links, /MOCKUP_CTA_LABEL/)
  assert.match(links, /tel:\+19133498507/)
  assert.equal(links.includes('Book a 15-minute demo'), false)
  assert.equal(links.includes('BOOKING_URL'), false)
  assert.match(booking, /https:\/\/calendar\.app\.google\/p9muXBgfH2vFVhUd7/)
  for (const file of files(SRC.pathname)) {
    const text = readFileSync(file, 'utf8')
    assert.equal(text.includes('Book a Demo'), false, `${file} still says Book a Demo`)
    assert.equal(text.includes('Book a 15-minute demo'), false, `${file} still uses the old button label`)
  }
})

test('llms.txt copy has no dollar amounts', () => {
  const llms = readFileSync(new URL('../src/content/llms.ts', import.meta.url), 'utf8')
  assert.equal(/\$\d/.test(llms), false)
})

test('sample figures replace the real-data placeholders', () => {
  const placeholder = '[placeholder needing real data]'
  for (const file of files(SRC.pathname)) {
    const text = readFileSync(file, 'utf8')
    assert.equal(text.includes(placeholder), false, `${file} still has the placeholder`)
  }

  const report = readFileSync(new URL('../src/components/trade/sample-report.tsx', import.meta.url), 'utf8')
  assert.match(report, /Not a client result/)
  assert.match(report, /Sample data/)
  assert.match(report, /48 calls answered for a Kansas City service business last month/)
  assert.match(report, /value: '48'/)
  assert.match(report, /value: '32'/)
  assert.match(report, /value: '16'/)
  assert.match(report, /value: '13'/)
  assert.match(report, /value: '9'/)
  assert.match(report, /value: '14'/)
  assert.match(report, /value: '71'/)

  const missed = readFileSync(new URL('../src/app/(marketing)/missed-call-text-back/page.tsx', import.meta.url), 'utf8')
  assert.match(
    missed,
    /When a call goes unanswered, the caller gets a text right away and can reply, so the conversation keeps going instead of ending at voicemail/,
  )
  assert.match(missed, /That lead is texted to you, so you can follow up while you are still on the job/)
  assert.match(missed, /We do not have a measured reply rate yet, and a text is not the same as a live answer/)
  assert.match(missed, /Sample data, not a client result: an illustrative reply rate of about 40%/)
})
