import styles from './trade.module.css'

const FOUND =
  'Your Google Business Profile and a site built for the work you do and the Kansas City cities you serve put you in front of people searching today. We do not promise rankings. We set it up so you are ready when they look.'

const TURNED =
  'The site gives a visitor one clear next step: call, or send a request. Forms, chats and booking requests land in one place, so a visit becomes a lead you can see.'

const ANSWERED =
  'The AI receptionist picks up the number you already use. Missed calls get a text back. Starter texts you the lead. Pro and Growth can quote inside bands you set and book the window.'

export function LeadFlow({
  answeredHeading = 'Answered every time.',
  id = 'lead-flow',
}: {
  /** Trade pages pass the old scene line. Other pages use the shared heading. */
  answeredHeading?: string
  id?: string
}) {
  const steps = [
    { title: 'Found on Google.', body: FOUND },
    { title: 'Turned into a lead.', body: TURNED },
    { title: answeredHeading, body: ANSWERED },
  ]

  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 border-t border-[#E7E0D4] px-4 py-14 sm:px-6 sm:py-16">
      <div className="mx-auto max-w-6xl">
        <h2
          id={`${id}-title`}
          className={`${styles.display} max-w-3xl text-[1.85rem] leading-[1.12] font-medium tracking-[-0.03em] text-balance text-[#1C1915] sm:text-4xl`}
        >
          Found on Google. Turned into a lead. Answered every time.
        </h2>
        <ol className="mt-8 grid gap-4 lg:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.title} className={`${styles.card} p-5 sm:p-6`}>
              <p className={styles.kicker}>Step {index + 1}</p>
              <h3 className="mt-2 text-lg font-semibold text-[#1C1915]">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#3C3832] sm:text-base">{step.body}</p>
            </li>
          ))}
        </ol>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[#5C564E]">
          On Pro and Growth, every call, form and booking is tracked and reported to you monthly. Starter texts you
          every lead as it comes in.
        </p>
      </div>
    </section>
  )
}
