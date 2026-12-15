/**
 * Plan scope for the cards, offer schema, and FAQs.
 * Prices stay in src/content/pricing.ts. Change a quantity here and the
 * rendered line changes with it.
 *
 * Source: SEO brief section 3, then Will's list where they differ.
 * Dec 15, 2026: FrontDesk writes Growth's website posts; SEO work is outside
 * the edit cap; Pro is 1-2 Google posts a month; Growth is up to 15 core pages.
 * Pro and Growth include a tracking number so profile and website calls can be told apart.
 */

export const TRACKED_CALLS =
  'Tracked calls, so you see which calls came from your Google profile and website.'

export const REPORT_LINE =
  'Monthly report of calls, forms, and booked appointments, showing which calls came from your Google profile and website.'

/** Public sentence. SEO and the posts on the card are outside the edit cap. */
export const SEO_EDIT_NOTE = "SEO work doesn't count toward your monthly edit limit."

function editsLine(n: number) {
  return `Up to ${n} site edits a month. ${SEO_EDIT_NOTE}`
}

export const PLAN_IDS = ['starter', 'pro', 'growth'] as const

export type PlanId = (typeof PLAN_IDS)[number]

export const PLAN_SCOPE = {
  starter: {
    pagesOptimized: 1,
    siteEditsPerMonth: 2,
  },
  pro: {
    pagesAtLaunch: 6,
    pagesRefreshedPerQuarter: 2,
    /** Will, Dec 15: 1-2 local posts a month, shown as this label. */
    googlePostsLabel: '1-2',
    keywordsResearched: 25,
    keywordsTracked: 10,
    siteEditsPerMonth: 5,
  },
  growth: {
    pagesAtLaunch: 15,
    pagesRefreshedPerQuarter: 3,
    googlePostsPerMonth: 4,
    websitePostsPerMonth: 2,
    serviceAreaPagesAtLaunch: 3,
    serviceAreaPagesPerMonth: 1,
    citationsFirst90Days: 25,
    linkOutreachAttemptsPerMonth: 3,
    competitorsReviewedQuarterly: 3,
    keywordsTracked: 25,
    strategyCallMinutes: 30,
    siteEditsPerMonth: 5,
  },
} as const

const starter = PLAN_SCOPE.starter
const pro = PLAN_SCOPE.pro
const growth = PLAN_SCOPE.growth

export const PLAN_TAGLINE: Record<PlanId, string> = {
  starter:
    'Get found, get the call, keep the lead. A one-page site and an AI receptionist that texts you every lead.',
  pro: 'Get found on Google, turn visitors into booked jobs, and see every lead. Everything in Starter, plus Google profile work, a full site, booking, and a monthly lead report.',
  growth:
    'We grow your lead flow every month. Everything in Pro, plus new content, service-area pages, citations, competitor tracking, and a monthly strategy call.',
}

export const PLAN_BULLETS: Record<PlanId, readonly string[]> = {
  starter: [
    `${starter.pagesOptimized} page with basic on-page SEO (title, meta, H1, schema, sitemap, Search Console)`,
    'Google profile linked, with name, address and phone matched',
    'Every call answered by an AI receptionist that takes a message and texts you the lead',
    'Missed-call text-back, so a call you could not take still gets a reply',
    'Every form request sent straight to your phone',
    'Monthly summary: calls answered, missed calls texted back, and form requests',
    editsLine(starter.siteEditsPerMonth),
  ],
  pro: [
    `Up to ${pro.pagesAtLaunch} pages with internal links and FAQ schema, ${pro.pagesRefreshedPerQuarter} pages refreshed per quarter`,
    `Full Google Business Profile optimization, ${pro.googlePostsLabel} Google posts/month`,
    `${pro.keywordsResearched} keywords researched, ${pro.keywordsTracked} tracked`,
    'An AI receptionist that quotes inside your bands and books the window, plus chat and text',
    'GoHighLevel CRM with pipeline and review requests',
    TRACKED_CALLS,
    REPORT_LINE,
    editsLine(pro.siteEditsPerMonth),
  ],
  growth: [
    `Up to ${growth.pagesAtLaunch} core pages, ${growth.pagesRefreshedPerQuarter} refreshed per quarter`,
    `${growth.googlePostsPerMonth} Google posts/month, plus ${growth.websitePostsPerMonth} website posts/month, written by FrontDesk`,
    `${growth.serviceAreaPagesAtLaunch} service-area pages at launch, then ${growth.serviceAreaPagesPerMonth}/month`,
    `${growth.citationsFirst90Days} citations in the first 90 days`,
    `Up to ${growth.linkOutreachAttemptsPerMonth} link outreach attempts/month (no paid links, no placement guarantee)`,
    `${growth.competitorsReviewedQuarterly} competitors reviewed quarterly`,
    `${growth.keywordsTracked} keywords tracked`,
    'Automated review requests after each finished job',
    TRACKED_CALLS,
    'Custom dashboard fed by the voice line and the CRM',
    `${growth.strategyCallMinutes}-minute strategy call monthly`,
    editsLine(growth.siteEditsPerMonth),
    'Priority support and turnaround',
  ],
}

export function seoScopeAnswer(): string {
  return `Starter: ${PLAN_BULLETS.starter.join('; ')}. Pro: ${PLAN_BULLETS.pro.join('; ')}. Growth includes Pro's lead flow, plus ${PLAN_BULLETS.growth.join('; ')}.`
}
