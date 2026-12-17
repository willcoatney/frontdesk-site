import { PHONE, SITE } from '@/components/trade/constants'
import { siteNav } from '@/content/site-nav'
import { tradeNav } from '@/content/trades/nav'

const siteLines = {
  '/pricing':
    'Starter, Pro, and Growth plans for the lead flow. One-time setup. Month-to-month after launch. Built in Olathe for 913 and 816. No ranking promises.',
  '/missed-call-text-back':
    'When a call goes unanswered, FrontDesk can text the caller back. The calculator on the page is illustrative. It is not a reply-rate study.',
  '/ai-receptionist-vs-answering-service':
    'How an AI receptionist compares with an answering service: who answers, whether a website is included, and how results are reported. No competitor names. Does not claim FrontDesk is always cheaper.',
  '/websites':
    'Kansas City web design built to turn searches into calls and booked jobs, with an AI receptionist. Built in Olathe. Will meets you in person.',
} as const satisfies Record<(typeof siteNav)[number]['href'], string>

const tradeLines = {
  cleaning:
    'A cleaning company website in Kansas City that turns Google searches into booked cleans. AI receptionist for cleaning companies. The line answers while the crew is in a house.',
  electricians:
    'An electrician website in Kansas City that turns Google searches into booked service calls. AI receptionist for electricians. The line answers while you are on a ladder.',
  'tree-service':
    'A tree service website in Kansas City that turns Google searches into booked estimates. AI receptionist for tree service. Removals are booked as a look.',
  painters:
    'A painter website in Kansas City that turns Google searches into booked estimates. AI receptionist for painters. Straightforward rooms can sit in a band. Bad walls get a walk.',
  handyman:
    'A handyman website in Kansas City that turns Google searches into booked jobs. AI receptionist for handymen. Small jobs can sit in a band.',
  'mobile-detailing':
    'A mobile detailing website in Kansas City that turns Google searches into booked details. AI receptionist for mobile detailers. Paint correction is a look.',
  'lawn-care':
    'A lawn care website in Kansas City that turns Google searches into booked routes. AI receptionist for lawn care. Landscape installs are a walk.',
  'pest-control':
    'A pest control website in Kansas City that turns Google searches into booked service visits. AI receptionist for pest control. Termites are an inspection.',
  plumbers:
    'A plumber website in Kansas City that turns Google searches into booked service calls. AI receptionist for plumbers, for 913 and 816. It does not invent a repipe price.',
  hvac: 'An HVAC website in Kansas City that turns Google searches into booked service calls. AI receptionist for HVAC, for 913 and 816. A replacement is a look.',
  roofing:
    'A roofing website in Kansas City that turns Google searches into booked inspections. AI receptionist for roofing, for 913 and 816. It does not invent a replacement price or an insurance number.',
} as const satisfies Record<(typeof tradeNav)[number]['slug'], string>

function pageLine(href: string, label: string, line: string) {
  const path = href === '/' ? '/' : href
  return `- [${label}](${SITE}${path}): ${line}`
}

export function llmsTxt(): string {
  const pages = [
    pageLine(
      '/',
      'Home',
      'Your website becomes a lead generator that actually produces leads. Google profile, website, and an AI receptionist for Kansas City service businesses. Built in Olathe by Will Coatney.',
    ),
    pageLine(
      '/free-mockup',
      'Free website mockup',
      'Request a free website mockup. Name, business, phone, and email. Current website and trade are optional. No ranking promise.',
    ),
    ...siteNav.map((page) => pageLine(page.href, page.label, siteLines[page.href])),
    ...tradeNav.map((trade) => pageLine(`/${trade.slug}`, trade.label, tradeLines[trade.slug])),
  ]

  return `# FrontDesk AI

> Your website becomes a lead generator that actually produces leads. Your Google Business Profile brings people in, your website turns them into leads, and an AI receptionist answers every call. Built in Olathe by Will Coatney for Kansas City service businesses.

FrontDesk KC (${SITE}) is a website and an AI receptionist for Kansas City service businesses, residential or commercial. The flow is: found on Google, turned into a call or a form, answered every time. The voice line uses the number the business already publishes. A demo is 15 minutes. Go-live is about two weeks. Starter texts the owner every lead. Pro and Growth can quote inside bands the owner sets, book a window, and send a monthly report of calls, forms, and booked appointments, including which calls came from the Google profile and the website. We do not promise rankings. Month-to-month after launch. Run by Will Coatney from Olathe. He will meet you in the metro.

Phone: ${PHONE}

## Service area

Kansas City metro, both sides of the state line (913 and 816). Built and run from Olathe, Kansas. Cities named on the site: Overland Park, Olathe, Shawnee, Lenexa, Leawood, Prairie Village, Lee's Summit, Independence, Liberty, and Blue Springs.

## Services

- Website on every plan. One page with basic on-page SEO on Starter. Up to 6 pages on Pro. Up to 15 core pages on Growth, plus service-area pages (3 at launch, then 1 a month).
- Google Business Profile: linked, with name, address, and phone matched, on Starter. Pro adds optimization and 1-2 Google posts a month. Growth adds 4 Google posts a month.
- AI voice receptionist on the number already on the truck, the site, and the Google listing. Starter takes a message and texts the owner. Pro and Growth quote inside bands the owner approves and can book.
- Missed-call text-back on every plan. Chat and two-way text are on Pro and Growth.
- Pro and Growth include a dedicated tracking number and a monthly report that shows which calls came from the Google profile and the website, plus forms and booked appointments. Starter texts every lead and gets a monthly summary of calls answered, missed calls texted back, and form requests. No ranking report.
- Founding Partner is an option, not a fourth plan. One partner per trade in Kansas City. No upfront setup fee. Will shares in the revenue the system brings in, with a small monthly minimum that is not published. We already have a concrete client. Details are on the demo.
- GoHighLevel CRM with pipeline and review requests on Pro and Growth. Growth adds automated review requests after a finished job, citations, link outreach with no placement guarantee, and a monthly strategy call.
- Growth includes 2 website posts a month, written by FrontDesk, plus 4 Google posts a month.
- Site edits: up to 2 a month on Starter, up to 5 a month on Pro and Growth. SEO work doesn't count toward the monthly edit limit. Edits past the allowance are quoted before the work starts.
- Custom dashboard on Growth, fed by the voice line and the CRM.

Plan quantities are on ${SITE}/pricing. Prices are on that page and are not repeated here.

Plans: ${SITE}/pricing

## Pages

${pages.join('\n')}
`
}
