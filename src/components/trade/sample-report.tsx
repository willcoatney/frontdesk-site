import styles from './trade.module.css'

const ROWS = [
  { label: 'Calls answered', value: '48' },
  { label: 'Calls from the Google profile', value: '32' },
  { label: 'Calls from the website', value: '16' },
  { label: 'Missed calls texted back', value: '13' },
  { label: 'Form and chat requests', value: '9' },
  { label: 'Booked appointments', value: '14' },
  { label: 'Google profile actions', value: '71' },
] as const

export function SampleReport() {
  return (
    <div className={`${styles.card} mt-8 p-5 sm:p-7`}>
      <h2 className={`${styles.display} text-2xl text-[#1C1915] sm:text-3xl`}>See every lead. Every month.</h2>
      <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#3C3832]">
        On Pro and Growth you get a plain-English report: calls answered, missed calls texted back, form and chat
        requests, booked appointments, and which calls came from your Google profile and website. We report jobs in
        progress, not rankings. Starter texts you every lead as it comes in, and gets a monthly summary of calls
        answered, missed calls texted back, and form requests.
      </p>
      <figure className="mt-5 rounded-2xl border border-dashed border-[#C9BFB0] bg-[#F6F3EC] p-4 sm:p-5">
        <figcaption className="text-sm font-semibold text-[#1C1915]">
          Sample report. Not a client result. Sample data. Numbers are made up to show the layout.
        </figcaption>
        <dl className="mt-4 grid gap-2 sm:grid-cols-2">
          {ROWS.map((row) => (
            <div key={row.label} className="flex items-baseline justify-between gap-3 rounded-xl bg-white px-3 py-3">
              <dt className="text-sm text-[#3C3832]">{row.label}</dt>
              <dd className={`${styles.nums} text-sm font-semibold text-[#1C1915]`}>{row.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm leading-relaxed text-[#5C564E]">
          Sample data: 48 calls answered for a Kansas City service business last month. 32 came from the Google
          profile and 16 from the website. The 13 missed-call texts were calls that were not answered. There were also
          9 form and chat requests and 14 booked appointments. Google profile actions, 71, include those 32 calls plus
          direction requests and website clicks.
        </p>
      </figure>
    </div>
  )
}
