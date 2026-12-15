import { PaperHeading, PaperPage, RelatedLinks } from '@/components/paper/shell'
import { FaqList } from '@/components/trade/faq'
import { LeadFlow } from '@/components/trade/lead-flow'
import { PlanCards } from '@/components/trade/plan-cards'
import { FaqSchema, ServiceAndBusinessSchema } from '@/components/trade/schema'
import { SEO_EDIT_NOTE } from '@/data/plan-scope'
import { GO_LIVE } from '@/content/offer-timing'
import { pageMeta } from '@/lib/page-meta'

const PATH = '/websites'

const faqs = [
  {
    q: 'Is this Kansas City web design, or a phone product with a page attached?',
    a: 'It is a lead-generating website with the phone answered, sold together. Every plan includes a site and an AI receptionist on the number you already use. Starter is a one-page site plus a voice line that takes messages and texts you the lead. Pro and Growth are a full multi-page site, and those plans quote and book. We are not a branding studio that hands you a design and leaves the phone on voicemail.',
  },
  {
    q: 'Do you do web design in Overland Park?',
    a: 'Yes. The work is built in Olathe and aimed at Overland Park, Olathe, Shawnee, Lenexa, Lee’s Summit, and the rest of the Kansas City metro, on both the 913 and 816 sides of the state line. You do not need an Overland Park storefront for us to build the site.',
  },
  {
    q: 'What does the site include?',
    a: 'Starter is one page: who you are, what you do, how to reach you, and the phone line behind it. Pro and Growth are a multi-page site, plus chat and text, and a GoHighLevel CRM with pipeline and review requests. Growth adds a custom dashboard. Copy and structure are built around your services. We do not sell a logo package by itself.',
  },
  {
    q: 'How many edits do I get?',
    a: `Starter includes up to 2 site edits a month. Pro and Growth include up to 5. Edits past that allowance are billed hourly or quoted before the work starts. ${SEO_EDIT_NOTE}`,
  },
  {
    q: 'Can I buy only the website?',
    a: 'No. The published plans are a website and the lead flow together: the site, the Google profile work the plan includes, and the AI receptionist. If you want a design-only project, this is the wrong shop, and we would rather say that than pretend otherwise.',
  },
  {
    q: 'How fast is it live?',
    a: `Plan on ${GO_LIVE} after the demo. That covers the site, the number forwarding, the rules for how calls are handled, and test calls you hear before a customer does. Month-to-month after launch. Cancel anytime.`,
  },
]

export const metadata = pageMeta({
  path: PATH,
  title: 'Kansas City Web Design That Generates Leads | FrontDesk KC',
  description:
    'Kansas City web design built to turn Google searches into calls and booked jobs, with an AI receptionist on the phone. Built in Olathe. From $197/mo.',
  ogTitle: 'Kansas City Web Design That Generates Leads | FrontDesk KC',
  ogDescription:
    'Kansas City web design built to turn Google searches into calls and booked jobs, with an AI receptionist on the phone. Built in Olathe. From $197/mo.',
  ogImage: '/og/websites.png',
  ogAlt: 'Kansas City web design that turns searches into calls and booked jobs, with an AI receptionist.',
})

export default function WebsitesPage() {
  return (
    <PaperPage
      currentHref={PATH}
      kicker="Kansas City web design"
      title="Kansas City web design that turns searches into calls and booked jobs."
      lede="A site is only worth paying for if it produces leads. FrontDesk builds the website, tunes how it shows up on Google, and answers the phone when the leads call, all from one desk in Olathe, for Overland Park and the rest of the metro. Will meets you in person. Starter is $197 a month; Pro is $397."
      schema={
        <>
          <FaqSchema path={PATH} faqs={faqs} />
          <ServiceAndBusinessSchema
            path={PATH}
            name="Kansas City web design with an AI receptionist"
            serviceType="Web design and AI receptionist"
            image="/og/websites.png"
          />
        </>
      }
    >
      <LeadFlow />

      <section className="border-t border-[#E7E0D4] px-4 py-14 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <PaperHeading
            kicker="Web design in Overland Park"
            title="A site for the cities you actually drive."
            lede="Overland Park, Olathe, Shawnee, Lenexa, and Lee’s Summit show up on the pages because that is the map. The number on the site is the number already on the truck, 913 or 816, forwarded so a missed call still reaches the line. We do not promise rankings or traffic. We promise the work, and we report the calls and leads it produces."
          />
          <ul className="mt-8 grid gap-3 sm:grid-cols-2">
            {[
              ['Found', 'A site and Google profile set up for the work you do and the cities you serve.'],
              ['Answered', 'An AI receptionist on your existing number, so the calls the site brings in do not hit voicemail.'],
              ['Booked', 'Pro and Growth quote inside bands you approve and book the window. Anything outside the bands is a message to you, not an invented bid.'],
              ['Tracked', 'Pro and Growth include GoHighLevel, call and form tracking, review requests, and a monthly lead report. The custom dashboard is Growth only.'],
            ].map(([title, body]) => (
              <li key={title} className="rounded-2xl border border-[#DDD5C8] bg-[#FBF8F3] p-5">
                <h3 className="font-semibold text-[#1C1915]">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#3C3832]">{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="plans" className="scroll-mt-24 bg-[#EAE3D7]/70 px-4 py-14 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <PaperHeading
            kicker="The bundle"
            title="One monthly price for the site that gets leads and the phone that answers them."
            lede="Same three plans as the rest of the site. If you only want a brochure and a logo, we are the wrong call."
          />
          <PlanCards />
          <RelatedLinks omit={PATH} />
        </div>
      </section>

      <section id="faq" className="scroll-mt-24 border-t border-[#E7E0D4] px-4 py-14 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-3xl">
          <PaperHeading kicker="Questions" title="Web design, with the receptionist attached." />
          <div className="mt-6">
            <FaqList faqs={faqs} />
          </div>
        </div>
      </section>
    </PaperPage>
  )
}
