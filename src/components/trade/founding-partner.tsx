import { FOUNDING_PARTNER_BODY, FOUNDING_PARTNER_NOTE, FOUNDING_PARTNER_TITLE } from '@/content/founding-partner'
import styles from './trade.module.css'

export function FoundingPartner() {
  return (
    <aside aria-labelledby="founding-partner-title" className={`${styles.card} mt-4 p-5 sm:p-6`}>
      <p className={styles.kicker}>Founding Partner</p>
      <h2 id="founding-partner-title" className="mt-2 text-xl font-semibold text-[#1C1915]">
        {FOUNDING_PARTNER_TITLE}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-[#3C3832] sm:text-base">{FOUNDING_PARTNER_BODY}</p>
      <p className="mt-2 text-sm leading-relaxed text-[#5C564E]">{FOUNDING_PARTNER_NOTE}</p>
    </aside>
  )
}
