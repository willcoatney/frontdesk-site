'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { trackEvent } from '@/components/analytics'
import { PHONE, PHONE_HREF } from '@/components/trade/constants'
import {
  HONEYPOT_FIELD,
  MOCKUP_CTA_LABEL,
  MOCKUP_FORM_ID,
  MOCKUP_FORM_NAME,
  OTHER_TRADE,
  TRADE_LABELS,
  buildMockupLead,
  tradeFromQuery,
} from '@/lib/mockup-lead.mjs'

const FIELD_ORDER = ['name', 'business', 'phone', 'email', 'website', 'trade'] as const

type FieldName = (typeof FIELD_ORDER)[number]

type Fields = Record<FieldName, string>

const EMPTY: Fields = {
  name: '',
  business: '',
  phone: '',
  email: '',
  website: '',
  trade: '',
}

const LABELS: Record<FieldName, string> = {
  name: 'Name',
  business: 'Business name',
  phone: 'Phone',
  email: 'Email',
  website: 'Current website',
  trade: 'Trade',
}

const focus =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4332]'

function fieldId(name: FieldName) {
  return `mockup-${name}`
}

export function IntakeForm() {
  const params = useSearchParams()
  const queryTrade = tradeFromQuery(params.get('trade') || '')
  const [fields, setFields] = useState<Fields>(EMPTY)
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({})
  const [status, setStatus] = useState<'idle' | 'submitting' | 'done' | 'error'>('idle')
  const [banner, setBanner] = useState('')
  const [tradeTouched, setTradeTouched] = useState(false)
  const honeypot = useRef('')
  const successRef = useRef<HTMLHeadingElement>(null)
  const tradeHelpId = useId()

  useEffect(() => {
    if (!tradeTouched && queryTrade) {
      setFields((current) => ({ ...current, trade: queryTrade }))
    }
  }, [queryTrade, tradeTouched])

  useEffect(() => {
    if (status === 'done') successRef.current?.focus()
  }, [status])

  function update(name: FieldName, value: string) {
    if (name === 'trade') setTradeTouched(true)
    setFields((current) => ({ ...current, [name]: value }))
    setErrors((current) => {
      if (!current[name]) return current
      const next = { ...current }
      delete next[name]
      return next
    })
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (status === 'submitting') return

    const built = buildMockupLead(fields)
    if (built.errors) {
      setErrors(built.errors)
      setStatus('error')
      setBanner('Check the highlighted fields.')
      const first = FIELD_ORDER.find((name) => built.errors[name])
      if (first) document.getElementById(fieldId(first))?.focus()
      return
    }

    const payload: Record<string, string> = {}
    for (const [key, value] of Object.entries(built.body)) {
      if (typeof value === 'string') payload[key] = value
    }
    const trap = honeypot.current.trim()
    if (trap) payload[HONEYPOT_FIELD] = trap

    setStatus('submitting')
    setBanner('')
    setErrors({})

    try {
      const response = await fetch('/.netlify/functions/lead-ingest', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        credentials: 'omit',
        body: JSON.stringify(payload),
      })
      const data = await response.json().catch(() => null)
      if (!response.ok || !data?.ok) {
        const known = typeof data?.error === 'string' ? data.error : ''
        const fieldMessage = /required|looks invalid/i.test(known)
        setStatus('error')
        setBanner(fieldMessage ? known : 'We could not send that.')
        return
      }

      if (!trap) {
        const page_path = `${window.location.pathname}${window.location.search}`
        const event: Record<string, string> = {
          form_name: MOCKUP_FORM_NAME,
          form_id: MOCKUP_FORM_ID,
          page_path,
        }
        if (payload.trade) event.trade = payload.trade
        trackEvent('form_submit', event)
      }
      setStatus('done')
      setBanner('')
    } catch {
      setStatus('error')
      setBanner('We could not send that.')
    }
  }

  if (status === 'done') {
    return (
      <div className="rounded-3xl border border-[#1B4332] bg-[#E7F0EA] px-5 py-8 sm:px-8" role="status">
        <h2
          ref={successRef}
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight text-[#1B4332] outline-none"
        >
          Request received.
        </h2>
        <p className="mt-3 text-base leading-relaxed text-[#1C1915]">
          Will looks at this himself and follows up at the phone or email you sent. If you would rather talk now, call{' '}
          <a href={PHONE_HREF} className="font-semibold text-[#1B4332] underline underline-offset-4">
            {PHONE}
          </a>
          .
        </p>
      </div>
    )
  }

  return (
    <form
      id={MOCKUP_FORM_ID}
      name={MOCKUP_FORM_NAME}
      method="post"
      action="/free-mockup"
      noValidate
      data-ga-submit="success"
      aria-busy={status === 'submitting'}
      onSubmit={onSubmit}
      className="rounded-3xl border border-[#DDD5C8] bg-[#FBF8F3] px-5 py-6 sm:px-8 sm:py-8"
    >
      <div className="grid gap-4">
        <Field
          name="name"
          value={fields.name}
          error={errors.name}
          autoComplete="name"
          required
          onChange={update}
        />
        <Field
          name="business"
          value={fields.business}
          error={errors.business}
          autoComplete="organization"
          required
          onChange={update}
        />
        <Field
          name="phone"
          value={fields.phone}
          error={errors.phone}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required
          onChange={update}
        />
        <Field
          name="email"
          value={fields.email}
          error={errors.email}
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          onChange={update}
        />
        <Field
          name="website"
          value={fields.website}
          error={errors.website}
          type="url"
          inputMode="url"
          autoComplete="url"
          onChange={update}
        />
        <div>
          <label htmlFor={fieldId('trade')} className="block text-sm font-semibold text-[#1C1915]">
            {LABELS.trade} <span className="font-medium text-[#5C564E]">(optional)</span>
          </label>
          <select
            id={fieldId('trade')}
            name="trade"
            value={fields.trade}
            aria-invalid={errors.trade ? true : undefined}
            aria-describedby={errors.trade ? 'mockup-trade-error' : queryTrade ? tradeHelpId : undefined}
            onChange={(event) => update('trade', event.target.value)}
            className={`mt-1.5 w-full min-h-12 rounded-xl border bg-white px-3 text-base text-[#1C1915] ${
              errors.trade ? 'border-[#9C4221]' : 'border-[#DDD5C8]'
            } ${focus}`}
          >
            <option value="">Select a trade</option>
            {TRADE_LABELS.map((label: string) => (
              <option key={label} value={label}>
                {label === OTHER_TRADE ? 'Something else' : label}
              </option>
            ))}
          </select>
          {queryTrade && fields.trade === queryTrade && !errors.trade ? (
            <p id={tradeHelpId} className="mt-1.5 text-sm text-[#5C564E]">
              Filled in from the page you came from. Change it if that is wrong.
            </p>
          ) : null}
          {errors.trade ? (
            <p id="mockup-trade-error" className="mt-1.5 text-sm font-medium text-[#9C4221]">
              {errors.trade}
            </p>
          ) : null}
        </div>
      </div>

      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="mockup-fd-hp">Company</label>
        <input
          id="mockup-fd-hp"
          name={HONEYPOT_FIELD}
          type="text"
          tabIndex={-1}
          autoComplete="off"
          defaultValue=""
          onChange={(event) => {
            honeypot.current = event.target.value
          }}
        />
      </div>

      {banner ? (
        <p role="alert" className="mt-4 text-sm leading-relaxed font-medium text-[#9C4221]">
          {banner} Or call{' '}
          <a href={PHONE_HREF} className="underline underline-offset-4">
            {PHONE}
          </a>
          .
        </p>
      ) : null}

      <button
        type="submit"
        disabled={status === 'submitting'}
        className={`mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[#1B4332] px-5 text-center text-base font-semibold text-white transition-colors hover:bg-[#245C45] disabled:cursor-wait disabled:opacity-70 ${focus}`}
      >
        {status === 'submitting' ? 'Sending…' : MOCKUP_CTA_LABEL}
      </button>
      <p className="mt-3 text-sm leading-relaxed text-[#5C564E]">
        Or call{' '}
        <a href={PHONE_HREF} className="font-semibold text-[#1B4332] underline underline-offset-4">
          {PHONE}
        </a>
        . Sending this form does not start a plan.
      </p>
      <noscript>
        <p className="mt-3 text-sm leading-relaxed text-[#1C1915]">
          This form needs JavaScript. Call <a href={PHONE_HREF}>{PHONE}</a>.
        </p>
      </noscript>
    </form>
  )
}

function Field({
  name,
  value,
  error,
  required = false,
  type = 'text',
  inputMode,
  autoComplete,
  onChange,
}: {
  name: FieldName
  value: string
  error?: string
  required?: boolean
  type?: string
  inputMode?: 'tel' | 'email' | 'url'
  autoComplete: string
  onChange: (name: FieldName, value: string) => void
}) {
  const errorId = `${fieldId(name)}-error`
  const optional = name === 'website'
  return (
    <div>
      <label htmlFor={fieldId(name)} className="block text-sm font-semibold text-[#1C1915]">
        {LABELS[name]} {optional ? <span className="font-medium text-[#5C564E]">(optional)</span> : null}
      </label>
      <input
        id={fieldId(name)}
        name={name}
        type={type}
        inputMode={inputMode}
        autoComplete={autoComplete}
        autoCapitalize={name === 'email' || name === 'website' ? 'none' : undefined}
        spellCheck={name === 'email' || name === 'website' ? false : undefined}
        required={required}
        aria-required={required || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        value={value}
        onChange={(event) => onChange(name, event.target.value)}
        className={`mt-1.5 w-full min-h-12 rounded-xl border bg-white px-3 text-base text-[#1C1915] ${
          error ? 'border-[#9C4221]' : 'border-[#DDD5C8]'
        } ${focus}`}
      />
      {error ? (
        <p id={errorId} className="mt-1.5 text-sm font-medium text-[#9C4221]">
          {error}
        </p>
      ) : null}
    </div>
  )
}
