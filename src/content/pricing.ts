import { PLAN_BULLETS, PLAN_TAGLINE, SEO_EDIT_NOTE, type PlanId } from '@/data/plan-scope'
import { DEMO_LABEL } from '@/content/offer-timing'

export type Plan = {
  id: PlanId
  name: string
  /** Monthly floor. Growth is this amount and up. */
  price: number
  priceLabel: string
  period: string
  setup: number
  setupLabel: string
  desc: string
  highlight: boolean
  badge: string | null
  bullets: readonly string[]
  /** Honest offer text for JSON-LD. Setup is one-time and is not the monthly price. */
  schemaDescription: string
}

function offerSchema(priceSentence: string, id: PlanId): string {
  return `${priceSentence} Includes ${PLAN_BULLETS[id].join('; ')}. Month-to-month. Cancel anytime. Edits beyond the monthly allowance are billed hourly or quoted. We do not promise rankings or a lead count.`
}

export const PLANS: Plan[] = [
  {
    id: 'starter',
    name: 'Starter',
    price: 197,
    priceLabel: '$197',
    period: '/ month',
    setup: 297,
    setupLabel: '$297',
    desc: PLAN_TAGLINE.starter,
    highlight: false,
    badge: null,
    bullets: PLAN_BULLETS.starter,
    schemaDescription: offerSchema(
      '$197 per month. One-time setup $297.',
      'starter',
    ),
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 397,
    priceLabel: '$397',
    period: '/ month',
    setup: 497,
    setupLabel: '$497',
    desc: PLAN_TAGLINE.pro,
    highlight: true,
    badge: 'Monthly lead report',
    bullets: PLAN_BULLETS.pro,
    schemaDescription: offerSchema('$397 per month. One-time setup $497.', 'pro'),
  },
  {
    id: 'growth',
    name: 'Growth',
    price: 797,
    priceLabel: '$797',
    period: '/ month and up',
    setup: 997,
    setupLabel: '$997',
    desc: PLAN_TAGLINE.growth,
    highlight: false,
    badge: 'Custom dashboard',
    bullets: PLAN_BULLETS.growth,
    schemaDescription: offerSchema(
      'Starting at $797 per month and quoted up from there. One-time setup $997. Includes everything in Pro, plus:',
      'growth',
    ),
  },
]

export const RANKING_HONESTY =
  "We don't promise rankings. We track every call and form so you can see what you're getting."

export const PRICING_NOTE =
  'Month-to-month after launch. Cancel anytime. Edits beyond the monthly allowance are billed hourly or quoted.'

export const RECEPTIONIST_COMPARE =
  'A person answering the phone is often $2,500 to $4,000 a month before benefits, and they go home. FrontDesk Starter is $197 a month with a $297 setup. Pro is $397 a month with a $497 setup. Growth starts at $797 a month with a $997 setup and is quoted up from there. Month-to-month after launch. Cancel anytime. The 15-minute demo is where we confirm which plan fits.'

export function workingFaq() {
  return {
    q: "How do I know it's working?",
    a: 'On Pro and Growth you get a monthly report with the calls answered, missed calls texted back, form and chat requests, and booked appointments. The report shows which calls came from your Google profile and your website. Starter texts you every lead as it comes in, and sends a monthly summary of calls answered, missed calls texted back, and form requests. We do not report rankings as the headline, because rankings are not jobs.',
  }
}

export function pageOneFaq() {
  return {
    q: 'Will this get me on page 1 of Google?',
    a: 'Nobody can promise that, and we will not. What we do is set up your Google profile and site properly, publish consistently, and report the calls and leads they produce, so you can see whether it is paying for itself.',
  }
}

export function receptionistCostFaq() {
  return {
    q: 'What does an AI receptionist cost in Kansas City?',
    a: 'FrontDesk publishes three prices. Starter is $197 a month with a $297 setup. Pro is $397 a month with a $497 setup. Growth starts at $797 a month with a $997 setup and is quoted up from there. Month-to-month after launch. The ' +
      DEMO_LABEL +
      ' is where we say which plan fits. We do not publish other companies’ prices.',
  }
}

export function costFaq() {
  return {
    q: 'What does it cost compared with a receptionist?',
    a: RECEPTIONIST_COMPARE,
  }
}

export function editsFaq() {
  return {
    q: 'What if I need more site edits than the plan includes?',
    a: `Starter includes up to 2 site edits a month. Pro and Growth include up to 5. Edits beyond that allowance are billed hourly or quoted before the work starts. ${SEO_EDIT_NOTE}`,
  }
}
