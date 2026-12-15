import { PaperHeading, PaperPage, RelatedLinks } from '@/components/paper/shell'
import { FaqList } from '@/components/trade/faq'
import { LeadFlow } from '@/components/trade/lead-flow'
import { PlanCards } from '@/components/trade/plan-cards'
import { SampleReport } from '@/components/trade/sample-report'
import { FaqSchema, PricingOffers } from '@/components/trade/schema'
import { FoundingPartner } from '@/components/trade/founding-partner'
import { foundingPartnerFaq } from '@/content/founding-partner'
import { SEO_EDIT_NOTE, seoScopeAnswer } from '@/data/plan-scope'
import { costFaq, editsFaq, pageOneFaq, receptionistCostFaq, workingFaq } from '@/content/pricing'
import { pageMeta } from '@/lib/page-meta'

const PATH = '/pricing'

const faqs = [
  {
    q: 'What is the difference between Starter, Pro, and Growth?',
    a: `${seoScopeAnswer()} Prices: Starter $197 a month with a $297 setup, Pro $397 a month with a $497 setup, Growth from $797 a month with a $997 setup. Month-to-month after launch. We do not promise rankings.`,
  },
  {
    q: 'Is Growth a flat $797?',
    a: 'No. Growth starts at $797 a month and is quoted up from there, with a $997 setup. The 15-minute demo is where that quote gets specific. We do not publish a ceiling.',
  },
  {
    q: 'Which plan actually quotes and books?',
    a: 'Pro and Growth. Starter takes the message and texts you the lead, and it includes missed-call text-back. It does not quote a job or hold a calendar slot. The custom dashboard is on Growth.',
  },
  workingFaq(),
  pageOneFaq(),
  receptionistCostFaq(),
  costFaq(),
  editsFaq(),
  {
    q: 'Is there a contract?',
    a: 'Month-to-month after launch. Cancel anytime. Setup is a one-time fee on the plan you pick. There is no per-minute charge on these three plans.',
  },
  {
    q: 'Do you cover 816 and 913 numbers?',
    a: 'Yes. FrontDesk is run from Olathe and works on both sides of the state line. We forward the number already on the truck, the site, and the Google listing, whether it is 913 or 816. If you would rather add a local number, we can.',
  },
  foundingPartnerFaq(),
  {
    q: 'What if my company does not fit a published plan?',
    a: 'Then the price is a custom quote after the 15-minute demo. We would rather say that than stretch a plan past what it includes.',
  },
]

export const metadata = pageMeta({
  path: PATH,
  title: 'FrontDesk AI pricing — Starter $197, Pro $397, Growth $797+',
  description:
    'Website, AI receptionist and Google profile work, priced by how much you want run for you. Starter $197, Pro $397, Growth from $797. Month-to-month.',
  ogTitle: 'FrontDesk AI pricing — Starter $197, Pro $397, Growth $797+',
  ogDescription:
    'Website, AI receptionist and Google profile work, priced by how much you want run for you. Starter $197, Pro $397, Growth from $797. Month-to-month.',
  ogImage: '/og/pricing.png',
  ogAlt: 'FrontDesk AI pricing: Starter $197 a month, Pro $397 a month, Growth $797 a month and up.',
})

export default function PricingPage() {
  return (
    <PaperPage
      currentHref={PATH}
      kicker="Pricing"
      title="Pricing: a website that generates leads and a phone that gets answered, from $197 a month."
      lede="Pick how much of the lead flow we run for you. Starter is $197 a month: a one-page site and an AI receptionist that texts you every lead. Pro is $397 a month: a full site, Google profile work, tracking and a monthly lead report. Growth starts at $797 a month and adds ongoing content, service-area pages and a strategy call. Setup is a one-time fee on the plan you pick."
      schema={
        <>
          <FaqSchema path={PATH} faqs={faqs} />
          <PricingOffers path={PATH} />
        </>
      }
    >
      <LeadFlow />

      <section id="plans" className="scroll-mt-24 border-t border-[#E7E0D4] px-4 py-14 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <PaperHeading
            kicker="The plans"
            title="Pick how much of the lead flow we run for you."
            lede="Starter catches the lead. Pro finds, converts and tracks it. Growth grows it every month. None of them charge per minute."
          />
          <PlanCards />
          <FoundingPartner />
          <SampleReport />
        </div>
      </section>

      <section className="bg-[#EAE3D7]/70 px-4 py-14 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-3xl">
          <PaperHeading kicker="What is not included" title="A few lines we would rather say here." />
          <ul className="mt-6 space-y-3 text-base leading-relaxed text-[#3C3832]">
            <li>Starter does not quote a price or book a slot. That starts on Pro.</li>
            <li>The custom dashboard is on Growth, not on Starter or Pro.</li>
            <li>Starter does not include Google profile optimization, Google posts, keyword tracking, content, local pages, citations, links, or a monthly report.</li>
            <li>Pro does not include website posts, service-area pages, citation building, link outreach, or competitor analysis.</li>
            <li>No ranking promises and no lead-count promises. The offer is the work listed on the card and, on Pro and Growth, the monthly report.</li>
            <li>No paid links, link networks, or link swaps. Outreach is the deliverable. A placement is not guaranteed.</li>
            <li>No ad management, social media management, video, or photo shoots.</li>
            <li>Extra posts or pages past the counts on the card are quoted before the work starts.</li>
            <li>Edits past the monthly allowance are billed hourly or quoted before the work starts. {SEO_EDIT_NOTE}</li>
            <li>Google Business Profile suspensions, reinstatements, and Google’s verification timing are outside our control.</li>
            <li>If the company sits outside these three plans, the price is a custom quote after the demo.</li>
          </ul>
          <RelatedLinks omit={PATH} />
        </div>
      </section>

      <section id="faq" className="scroll-mt-24 border-t border-[#E7E0D4] px-4 py-14 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-3xl">
          <PaperHeading kicker="Questions" title="Pricing, answered in plain language." />
          <div className="mt-6">
            <FaqList faqs={faqs} />
          </div>
        </div>
      </section>
    </PaperPage>
  )
}
