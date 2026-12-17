import { Check } from 'lucide-react'
import { PLAN_BULLETS } from '@/data/plan-scope'
import { PLANS, PRICING_NOTE, RANKING_HONESTY } from '@/content/pricing'
import { RequestMockup } from './links'
import styles from './trade.module.css'

export function PlanCards({ trade }: { trade?: string }) {
  return (
    <>
      <div className="mt-8 grid gap-4 lg:grid-cols-3">
        {PLANS.map((plan) => (
          <article
            key={plan.id}
            className={`flex h-full flex-col rounded-2xl border p-5 sm:p-6 ${
              plan.highlight ? 'border-[#1B4332] bg-[#F4FAF6]' : 'border-[#DDD5C8] bg-[#FBF8F3]'
            }`}
          >
            {plan.badge ? (
              <p className="mb-3 text-[11px] font-semibold tracking-[0.14em] text-[#1B4332] uppercase">{plan.badge}</p>
            ) : (
              <p className="mb-3 text-[11px] font-semibold tracking-[0.14em] text-transparent uppercase" aria-hidden>
                Plan
              </p>
            )}
            <h3 className="text-xl font-semibold">{plan.name}</h3>
            <p className="mt-2 flex items-baseline gap-1">
              <span className={`${styles.nums} text-4xl font-semibold tracking-tight`}>{plan.priceLabel}</span>
              <span className="text-sm text-[#5C564E]">{plan.period}</span>
            </p>
            <p className="mt-1 text-sm text-[#5C564E]">One-time setup {plan.setupLabel}</p>
            <p className="mt-2 text-sm leading-relaxed text-[#3C3832]">{plan.desc}</p>
            <ul className="mt-4 space-y-2">
              {PLAN_BULLETS[plan.id].map((bullet) => (
                <li key={bullet} className="flex items-start gap-2 text-sm text-[#1C1915]">
                  <Check className="mt-0.5 size-4 shrink-0 text-[#1B4332]" aria-hidden />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
            <RequestMockup trade={trade} className="mt-auto w-full pt-6" />
          </article>
        ))}
      </div>
      <p className="mt-4 max-w-3xl text-sm font-medium leading-relaxed text-[#1C1915]">{RANKING_HONESTY}</p>
      <p className="mt-2 text-sm leading-relaxed text-[#5C564E]">{PRICING_NOTE}</p>
    </>
  )
}
