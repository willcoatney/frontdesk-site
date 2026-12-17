import Link from 'next/link'
import { Phone } from 'lucide-react'
import { MOCKUP_CTA_LABEL, mockupHref } from '@/lib/mockup-lead.mjs'

const focus =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4332]'

const CALL_LABEL = 'Or call (913) 349-8507'
const CALL_HREF = 'tel:+19133498507'

function MockupIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0" aria-hidden="true">
      <rect x="3" y="4" width="18" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M3 8h18" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  )
}

export function RequestMockup({
  className = '',
  children = MOCKUP_CTA_LABEL,
  id,
  compact = false,
  header = false,
  tone = 'brand',
  trade,
  href,
}: {
  className?: string
  children?: React.ReactNode
  id?: string
  compact?: boolean
  header?: boolean
  tone?: 'brand' | 'inverse'
  trade?: string
  href?: string
}) {
  const toneClass =
    tone === 'inverse'
      ? 'bg-[#F6F3EC] text-[#1B4332] shadow-none hover:bg-white'
      : 'bg-[#1B4332] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_12px_28px_-16px_rgba(27,67,50,0.95)] hover:bg-[#245C45]'
  const sizeClass = compact
    ? 'px-3 py-2 text-sm leading-tight'
    : header
      ? 'w-full px-3 py-2 text-[13px] leading-snug sm:w-auto sm:max-w-[16rem] sm:text-sm xl:max-w-none'
      : 'px-5 py-3 text-base leading-snug'
  const to = href || mockupHref(trade)

  return (
    <Link
      id={id}
      href={to}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl text-center font-semibold whitespace-normal transition-colors ${header ? 'min-w-0' : 'shrink-0'} ${sizeClass} ${toneClass} ${focus} ${className}`}
    >
      {tone === 'brand' && !compact && !header ? <MockupIcon /> : null}
      {children}
    </Link>
  )
}

export function CallWill({
  className = '',
  children = CALL_LABEL,
  compact = false,
  tone = 'brand',
}: {
  className?: string
  children?: React.ReactNode
  compact?: boolean
  tone?: 'brand' | 'inverse'
}) {
  const toneClass =
    tone === 'inverse'
      ? 'border-white/30 bg-transparent text-white hover:bg-white/10'
      : 'border-[#DDD5C8] bg-[#FBF8F3] text-[#1C1915] hover:border-[#1B4332]'
  const sizeClass = compact ? 'px-3 py-2 text-sm leading-tight' : 'px-5 text-base'

  return (
    <a
      href={CALL_HREF}
      aria-label={CALL_LABEL}
      className={`inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl border text-center font-semibold whitespace-normal transition-colors ${sizeClass} ${toneClass} ${focus} ${className}`}
    >
      {tone === 'brand' && !compact ? <Phone className="size-4 shrink-0 text-[#1B4332]" aria-hidden /> : null}
      {children}
    </a>
  )
}
