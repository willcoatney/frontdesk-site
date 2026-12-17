export const MOCKUP_PATH = '/free-mockup'
export const MOCKUP_CTA_LABEL = 'Request Your Free Website Mockup'
export const MOCKUP_SOURCE = 'form'
export const MOCKUP_NOTE = 'Requested a free website mockup.'
export const MOCKUP_FORM_NAME = 'free_website_mockup'
export const MOCKUP_FORM_ID = 'free-mockup'
export const HONEYPOT_FIELD = 'fd_hp'
export const OTHER_TRADE = 'Other'

export const MOCKUP_TRADES = [
  { slug: 'cleaning', label: 'Cleaning' },
  { slug: 'electricians', label: 'Electricians' },
  { slug: 'tree-service', label: 'Tree service' },
  { slug: 'painters', label: 'Painters' },
  { slug: 'handyman', label: 'Handyman' },
  { slug: 'mobile-detailing', label: 'Mobile detailing' },
  { slug: 'lawn-care', label: 'Lawn care' },
  { slug: 'pest-control', label: 'Pest control' },
  { slug: 'plumbers', label: 'Plumbers' },
  { slug: 'hvac', label: 'HVAC' },
  { slug: 'roofing', label: 'Roofing' },
]

export const TRADE_LABELS = [...MOCKUP_TRADES.map((trade) => trade.label), OTHER_TRADE]

const PUBLIC_KEYS = new Set([
  'name',
  'business',
  'email',
  'phone',
  'website',
  'trade',
  'source',
  'notes',
  HONEYPOT_FIELD,
])

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function phoneDigits(value) {
  let digits = String(value || '').replace(/\D/g, '')
  if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1)
  return digits
}

export function tradeFromQuery(value) {
  if (typeof value !== 'string') return ''
  const raw = value.trim().toLowerCase()
  if (!raw) return ''
  const hit = MOCKUP_TRADES.find((trade) => trade.slug === raw || trade.label.toLowerCase() === raw)
  if (hit) return hit.label
  if (raw === OTHER_TRADE.toLowerCase()) return OTHER_TRADE
  return ''
}

export function mockupHref(trade) {
  const label = tradeFromQuery(typeof trade === 'string' ? trade : '')
  if (!label || label === OTHER_TRADE) return MOCKUP_PATH
  const hit = MOCKUP_TRADES.find((item) => item.label === label)
  return hit ? `${MOCKUP_PATH}?trade=${encodeURIComponent(hit.slug)}` : MOCKUP_PATH
}

function clip(value, max) {
  if (value == null) return { value: '' }
  if (typeof value !== 'string') return { error: true }
  const text = value.trim()
  if (text.length > max) return { error: true }
  return { value: text }
}

export function normalizeWebsite(value) {
  const clipped = clip(value, 500)
  if (clipped.error) return { error: 'Website looks invalid' }
  if (!clipped.value) return { value: '' }
  if (/[\s<>]/.test(clipped.value) || /^(javascript|data):/i.test(clipped.value)) {
    return { error: 'Website looks invalid' }
  }
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(clipped.value) ? clipped.value : `https://${clipped.value}`
  if (!/^https?:\/\//i.test(withScheme)) return { error: 'Website looks invalid' }
  let url
  try {
    url = new URL(withScheme)
  } catch {
    return { error: 'Website looks invalid' }
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return { error: 'Website looks invalid' }
  if (!url.hostname.includes('.')) return { error: 'Website looks invalid' }
  if (url.href.length > 500) return { error: 'Website looks invalid' }
  return { value: url.href }
}

export function buildMockupLead(input) {
  const source = input && typeof input === 'object' && !Array.isArray(input) ? input : {}
  const errors = {}

  const name = clip(source.name, 200)
  if (name.error) errors.name = 'Name looks invalid'
  else if (!name.value) errors.name = 'Name is required'

  const business = clip(source.business, 200)
  if (business.error) errors.business = 'Business name looks invalid'
  else if (!business.value) errors.business = 'Business name is required'

  const phone = clip(source.phone, 160)
  if (phone.error) errors.phone = 'Phone looks invalid'
  else if (!phone.value) errors.phone = 'Phone is required'
  else if (/[\r\n]/.test(phone.value) || phoneDigits(phone.value).length < 10) errors.phone = 'Phone looks invalid'

  const email = clip(source.email, 200)
  if (email.error) errors.email = 'Email looks invalid'
  else if (!email.value) errors.email = 'Email is required'
  else if (!EMAIL_RE.test(email.value)) errors.email = 'Email looks invalid'

  let website = ''
  if (typeof source.website === 'string' && source.website.trim()) {
    const site = normalizeWebsite(source.website)
    if (site.error) errors.website = site.error
    else website = site.value
  } else if (source.website != null && source.website !== '') {
    errors.website = 'Website looks invalid'
  }

  let trade = ''
  if (typeof source.trade === 'string' && source.trade.trim()) {
    const label = source.trade.trim()
    if (label.length > 120 || !TRADE_LABELS.includes(label)) errors.trade = 'Trade looks invalid'
    else trade = label
  } else if (source.trade != null && source.trade !== '') {
    errors.trade = 'Trade looks invalid'
  }

  if (Object.keys(errors).length) return { errors }

  const body = {
    name: name.value,
    business: business.value,
    email: email.value,
    phone: phone.value,
    source: MOCKUP_SOURCE,
    notes: MOCKUP_NOTE,
  }
  if (website) body.website = website
  if (trade) body.trade = trade
  return { body }
}

export function gatePublicMockup(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { status: 401, error: 'Unauthorized' }
  }
  for (const key of Object.keys(input)) {
    if (!PUBLIC_KEYS.has(key)) return { status: 401, error: 'Unauthorized' }
  }
  if (input.source !== MOCKUP_SOURCE) return { status: 401, error: 'Unauthorized' }

  const honeypot = input[HONEYPOT_FIELD]
  if (honeypot != null && honeypot !== '') {
    if (typeof honeypot !== 'string') return { status: 400, error: 'Invalid lead' }
    if (honeypot.trim()) return { honeypot: true }
  }
  if ('notes' in input && input.notes != null && typeof input.notes !== 'string') {
    return { status: 400, error: 'Invalid lead' }
  }

  const built = buildMockupLead(input)
  if (built.errors) {
    const error = Object.values(built.errors)[0] || 'Invalid lead'
    return { status: 400, error }
  }
  return { lead: built.body }
}
