import { Suspense } from 'react'
import Link from 'next/link'
import { IntakeForm } from '@/components/mockup/intake-form'
import { PHONE, PHONE_HREF } from '@/components/trade/constants'
import { SiteFooter } from '@/components/trade/footer'
import { MockupPageSchema } from '@/components/trade/schema'
import styles from '@/components/trade/trade.module.css'
import { pageMeta } from '@/lib/page-meta'

export const dynamic = 'force-static'

const PATH = '/free-mockup'
const TITLE = 'Request Your Free Website Mockup | FrontDesk KC'
const DESCRIPTION =
  'Send your name, business, phone, and email. Will sketches a free website mockup for your Kansas City service business. Call (913) 349-8507 if you would rather talk.'

export const metadata = pageMeta({
  path: PATH,
  title: TITLE,
  description: DESCRIPTION,
  ogTitle: 'Request Your Free Website Mockup | FrontDesk KC',
  ogDescription: DESCRIPTION,
  ogImage: '/og/websites.png',
  ogAlt: 'Request a free website mockup from FrontDesk KC in Olathe.',
})

export default function FreeMockupPage() {
  return (
    <div className={`${styles.page} min-h-screen pb-28 md:pb-0`}>
      <MockupPageSchema description={DESCRIPTION} />
      <a
        href="#mockup-form"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-3 focus:py-2"
      >
        Skip to the form
      </a>

      <header className="sticky top-0 z-40 border-b border-[#DDD5C8] bg-[#F3EFE7]/90 backdrop-blur-md">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            <span
              className={`${styles.display} grid size-8 shrink-0 place-items-center rounded-lg bg-[#1B4332] text-sm text-[#F6F3EC]`}
              aria-hidden
            >
              Fd
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm leading-tight font-semibold">FrontDesk AI</span>
              <span className="block text-[11px] leading-tight text-[#5C564E]">FrontDesk KC · Olathe</span>
            </span>
          </Link>
          <a
            href={PHONE_HREF}
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[#DDD5C8] bg-[#FBF8F3] px-3 text-sm font-semibold text-[#1C1915]"
          >
            Call {PHONE}
          </a>
        </div>
      </header>

      <main id="mockup-form" className="mx-auto max-w-xl scroll-mt-24 px-4 pt-8 pb-12 sm:px-6 sm:pt-12">
        <p className={styles.kicker}>Free website mockup</p>
        <h1
          className={`${styles.display} mt-3 text-[2.15rem] leading-[1.05] font-medium tracking-[-0.03em] text-[#1C1915] sm:text-5xl`}
        >
          Request your free website mockup.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#3C3832] sm:text-lg">
          A short form. Will uses it to sketch a site around the work you do. If you already have a site, add the
          address. If you would rather talk, call{' '}
          <a href={PHONE_HREF} className="font-semibold text-[#1B4332] underline underline-offset-4">
            {PHONE}
          </a>
          .
        </p>
        <div className="mt-6">
          <Suspense fallback={<p className="text-base text-[#5C564E]">Loading the form.</p>}>
            <IntakeForm />
          </Suspense>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-[#5C564E]">
          Built in Olathe for Kansas City service businesses.{' '}
          <Link href="/pricing" className="font-semibold text-[#1B4332] underline underline-offset-4">
            See pricing
          </Link>
          .
        </p>
      </main>

      <SiteFooter currentHref={PATH} ctaHref="#mockup-form" />
    </div>
  )
}
