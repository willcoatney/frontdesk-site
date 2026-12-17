import { classifyCsv, parseCsv } from './csv.mjs'

export const STORE_NAME = 'frontdesk-pipeline'
export const STORE_KEY = 'prospects'
export const RESEARCH_SOURCE = 'kc_research'
export const INBOUND_SOURCE = 'inbound call'
export const WIDGET_SOURCE = 'website chat'
// Will's handset. Always ignored, even when FRONTDESK_IGNORED_CALLERS adds more.
export const DEFAULT_IGNORED_CALLER = '+18163846282'
export const STAGES = ['new', 'contacted', 'replied', 'demo booked', 'won', 'lost']

const LEAD_SOURCE_LABELS = {
  call: INBOUND_SOURCE,
  email: 'email',
  booking: 'booking',
  form: 'form',
  outreach: 'outreach',
  widget: WIDGET_SOURCE,
}
const REPLY_SOURCES = new Set(['email', 'outreach'])

const MAX_PROSPECTS = 5000
const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function nameKey(name) {
  return String(name || '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
}

// First 10-digit number, so "816-555-0100 / 913-555-0199" dedupes on the first.
export function phoneKey(phone) {
  const matches = String(phone || '').match(/\d[\d\s().-]{6,}\d/g) || []
  for (const match of matches) {
    let digits = match.replace(/\D/g, '')
    if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1)
    if (digits.length >= 10) return digits.slice(-10)
  }
  let digits = String(phone || '').replace(/\D/g, '')
  if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1)
  if (digits.length >= 10) return digits.slice(-10)
  return ''
}

export function appendUnique(existing, block) {
  const next = String(block || '').trim()
  if (!next) return existing || ''
  const current = existing || ''
  if (current.includes(next)) return current
  return current ? `${current}\n\n${next}` : next
}

function nowIso(now) {
  return (now instanceof Date ? now : new Date(now)).toISOString()
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

export function toPublic(prospect) {
  return {
    id: prospect.id,
    businessName: prospect.businessName,
    trade: prospect.trade,
    city: prospect.city,
    stage: prospect.stage,
    notes: prospect.notes,
    nextFollowUp: prospect.nextFollowUp,
    source: prospect.source,
    phone: prospect.phone,
    email: prospect.email,
    website: prospect.website,
    score_1to5: cleanScore(prospect.score_1to5),
    demoAt: typeof prospect.demoAt === 'string' ? prospect.demoAt : '',
    demoEventId: String(prospect.demoEventId || ''),
    doNotContact: prospect.doNotContact === true,
    heardAboutUs: typeof prospect.heardAboutUs === 'string' ? prospect.heardAboutUs : '',
    outcome: typeof prospect.outcome === 'string' ? prospect.outcome : '',
    createdAt: prospect.createdAt,
    updatedAt: prospect.updatedAt,
  }
}

function cleanScore(value) {
  const text = String(value ?? '').trim()
  return /^[1-5]$/.test(text) ? text : ''
}

function blankProspect(now) {
  const iso = nowIso(now)
  return {
    id: crypto.randomUUID(),
    businessName: '',
    trade: '',
    city: '',
    stage: 'new',
    notes: '',
    nextFollowUp: '',
    source: '',
    phone: '',
    email: '',
    website: '',
    score_1to5: '',
    demoAt: '',
    demoEventId: '',
    conversationId: '',
    externalId: '',
    doNotContact: false,
    heardAboutUs: '',
    outcome: '',
    createdAt: iso,
    updatedAt: iso,
  }
}

function normalizeStored(raw) {
  if (!raw || typeof raw !== 'object') return null
  const stage = STAGES.includes(raw.stage) ? raw.stage : 'new'
  return {
    id: String(raw.id || ''),
    businessName: String(raw.businessName || ''),
    trade: String(raw.trade || ''),
    city: String(raw.city || ''),
    stage,
    notes: String(raw.notes || ''),
    nextFollowUp: typeof raw.nextFollowUp === 'string' ? raw.nextFollowUp : '',
    source: String(raw.source || ''),
    phone: String(raw.phone || ''),
    email: String(raw.email || ''),
    website: String(raw.website || ''),
    score_1to5: cleanScore(raw.score_1to5),
    demoAt: typeof raw.demoAt === 'string' ? raw.demoAt : '',
    demoEventId: String(raw.demoEventId || ''),
    conversationId: String(raw.conversationId || ''),
    externalId: String(raw.externalId || '').trim(),
    doNotContact: raw.doNotContact === true || String(raw.doNotContact || '').trim().toLowerCase() === 'true',
    heardAboutUs: String(raw.heardAboutUs || '').trim(),
    outcome: String(raw.outcome || '').trim(),
    createdAt: String(raw.createdAt || ''),
    updatedAt: String(raw.updatedAt || ''),
  }
}

function clip(value, max) {
  const text = String(value ?? '').trim()
  if (text.length > max) return { error: 'A field is too long' }
  return { value: text }
}

export function sanitizeProspect(input, { partial = false } = {}) {
  if (!input || typeof input !== 'object') return { error: 'Invalid prospect' }
  const output = {}
  const take = (key, max, { required = false, check } = {}) => {
    if (partial && !(key in input)) return null
    const clipped = clip(input[key], max)
    if (clipped.error) return clipped.error
    if (required && !clipped.value) return 'Business name is required'
    if (check) {
      const problem = check(clipped.value)
      if (problem) return problem
    }
    output[key] = clipped.value
    return null
  }

  const nameError = take('businessName', 200, { required: !partial || 'businessName' in input })
  if (nameError) return { error: nameError }
  for (const key of ['trade', 'city']) {
    const problem = take(key, 120)
    if (problem) return { error: problem }
  }
  const sourceError = take('source', 80)
  if (sourceError) return { error: sourceError }
  const notesError = take('notes', 20000)
  if (notesError) return { error: notesError }
  const phoneError = take('phone', 160, {
    check: (value) => (value && /[\r\n]/.test(value) ? 'Phone looks invalid' : ''),
  })
  if (phoneError) return { error: phoneError }
  const emailError = take('email', 200, {
    check: (value) => (value && !/^[^\s@]+@[^\s@]+$/.test(value) ? 'Email looks invalid' : ''),
  })
  if (emailError) return { error: emailError }
  const websiteError = take('website', 500, {
    check: (value) => {
      if (!value) return ''
      if (/^(javascript|data):/i.test(value)) return 'Website looks invalid'
      return ''
    },
  })
  if (websiteError) return { error: websiteError }
  if (!partial || 'stage' in input) {
    const stage = String(input.stage ?? '').trim()
    if (!STAGES.includes(stage)) return { error: 'Stage is invalid' }
    output.stage = stage
  }
  if (!partial || 'nextFollowUp' in input) {
    const nextFollowUp = String(input.nextFollowUp ?? '').trim()
    if (nextFollowUp && !validDate(nextFollowUp)) return { error: 'Follow-up date is invalid' }
    output.nextFollowUp = nextFollowUp
  }
  return { prospect: output }
}

async function readBlob(store) {
  const current = await store.getWithMetadata(STORE_KEY, { type: 'json' })
  const list = Array.isArray(current?.data?.prospects) ? current.data.prospects : []
  return {
    prospects: list.map(normalizeStored).filter((prospect) => prospect && prospect.id),
    etag: current?.etag || '',
  }
}

async function writeBlob(store, prospects, etag) {
  const payload = { v: 1, prospects }
  if (!etag) {
    const created = await store.setJSON(STORE_KEY, payload, { onlyIfNew: true })
    return created?.modified !== false
  }
  const updated = await store.setJSON(STORE_KEY, payload, { onlyIfMatch: etag })
  return updated?.modified !== false
}

export async function updateProspects(store, mutator) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const current = await readBlob(store)
    const result = mutator(current.prospects.map((prospect) => ({ ...prospect })))
    if (result?.error) return result
    if (!Array.isArray(result?.prospects)) return { error: 'Could not save prospects' }
    if (result.prospects.length > MAX_PROSPECTS) return { error: 'Too many prospects' }
    const saved = await writeBlob(store, result.prospects, current.etag)
    if (saved) return result
  }
  return { error: 'Could not save prospects. Try again.' }
}

export async function listProspects(store) {
  const current = await readBlob(store)
  return current.prospects.map(toPublic)
}

export function createProspectRecord(list, input, now = new Date()) {
  const clean = sanitizeProspect({ stage: 'new', source: 'manual', ...input })
  if (clean.error) return clean
  if (list.length >= MAX_PROSPECTS) return { error: 'Too many prospects' }
  const prospect = { ...blankProspect(now), ...clean.prospect }
  return { prospects: [...list, prospect], prospect: toPublic(prospect) }
}

export function updateProspectRecord(list, id, input, now = new Date()) {
  if (!ID_RE.test(id)) return { error: 'Prospect not found' }
  const index = list.findIndex((prospect) => prospect.id === id)
  if (index < 0) return { error: 'Prospect not found' }
  const clean = sanitizeProspect(input, { partial: true })
  if (clean.error) return clean
  const next = {
    ...list[index],
    ...clean.prospect,
    id: list[index].id,
    conversationId: list[index].conversationId,
    demoAt: list[index].demoAt,
    demoEventId: list[index].demoEventId,
    doNotContact: list[index].doNotContact === true,
    heardAboutUs: typeof list[index].heardAboutUs === 'string' ? list[index].heardAboutUs : '',
    outcome: typeof list[index].outcome === 'string' ? list[index].outcome : '',
    createdAt: list[index].createdAt,
    updatedAt: nowIso(now),
  }
  const prospects = list.slice()
  prospects[index] = next
  return { prospects, prospect: toPublic(next) }
}

export function deleteProspectRecord(list, id) {
  if (!ID_RE.test(id)) return { error: 'Prospect not found' }
  const next = list.filter((prospect) => prospect.id !== id)
  if (next.length === list.length) return { error: 'Prospect not found' }
  return { prospects: next }
}

function researchNotes(row) {
  const lines = []
  if (row.review_signal) lines.push(`Review signal: ${row.review_signal}`)
  if (row.gaps) lines.push(`Gaps: ${row.gaps}`)
  if (row.score_1to5) lines.push(`Score: ${row.score_1to5}${row.score_reason ? ` — ${row.score_reason}` : ''}`)
  else if (row.score_reason) lines.push(`Score reason: ${row.score_reason}`)
  if (row.source_urls) lines.push(`Sources: ${row.source_urls}`)
  return lines.join('\n')
}

function emailNotes(row) {
  return [row.note ? `Email note: ${row.note}` : '', row.source_url ? `Email source: ${row.source_url}` : '']
    .filter(Boolean)
    .join('\n')
}

function fillEmpty(prospect, fields) {
  for (const [key, value] of Object.entries(fields)) {
    if (!value) continue
    if (!prospect[key]) prospect[key] = value
  }
}

export function importRecords(existing, input, now = new Date()) {
  const prospectsCsv = String(input?.prospectsCsv || '')
  const emailsCsv = String(input?.emailsCsv || '')
  if (!prospectsCsv.trim() && !emailsCsv.trim()) return { error: 'Choose a CSV to import' }
  if (prospectsCsv.length > 1_500_000 || emailsCsv.length > 1_500_000) return { error: 'CSV is too large' }

  let prospectRows = []
  let emailRows = []
  const take = (csv, slot) => {
    const parsed = parseCsv(csv)
    if (!parsed.rows.length && !parsed.headers.length) return { error: `${slot} CSV is empty` }
    const kind = classifyCsv(parsed.headers)
    if (kind === 'unknown') return { error: `${slot} CSV needs a business_name column` }
    return { kind, rows: parsed.rows }
  }

  if (prospectsCsv.trim()) {
    const parsed = take(prospectsCsv, 'Prospects')
    if (parsed.error) return parsed
    if (parsed.kind === 'emails') emailRows = emailRows.concat(parsed.rows)
    else prospectRows = prospectRows.concat(parsed.rows)
  }
  if (emailsCsv.trim()) {
    const parsed = take(emailsCsv, 'Emails')
    if (parsed.error) return parsed
    if (parsed.kind === 'prospects' && prospectRows.length === 0) prospectRows = parsed.rows
    else if (parsed.kind === 'prospects') return { error: 'That emails file looks like the prospects CSV' }
    else emailRows = emailRows.concat(parsed.rows)
  }

  const prospects = existing.map((prospect) => ({ ...prospect }))
  const byName = new Map()
  for (const prospect of prospects) {
    const key = nameKey(prospect.businessName)
    if (key && !byName.has(key)) byName.set(key, prospect)
  }

  const findExisting = (businessName, phone) => {
    const named = byName.get(nameKey(businessName))
    if (named) return named
    const key = phoneKey(phone)
    if (!key) return null
    const matches = prospects.filter((prospect) => phoneKey(prospect.phone) === key)
    return matches.length === 1 ? matches[0] : null
  }

  for (const row of prospectRows) {
    const businessName = String(row.business_name || '').trim()
    if (!businessName) continue
    const notes = researchNotes(row)
    let prospect = findExisting(businessName, row.phone)
    if (!prospect) {
      prospect = blankProspect(now)
      prospect.businessName = businessName
      prospect.trade = row.trade || ''
      prospect.city = row.city || ''
      prospect.phone = row.phone || ''
      prospect.website = row.website || ''
      prospect.score_1to5 = cleanScore(row.score_1to5)
      prospect.stage = 'new'
      prospect.source = RESEARCH_SOURCE
      prospect.notes = notes
      prospects.push(prospect)
      byName.set(nameKey(businessName), prospect)
      continue
    }
    const snapshot = JSON.stringify(prospect)
    if (prospect.businessName === 'Inbound caller') {
      prospect.businessName = businessName
      byName.set(nameKey(businessName), prospect)
    }
    fillEmpty(prospect, {
      trade: row.trade || '',
      city: row.city || '',
      phone: row.phone || '',
      website: row.website || '',
      score_1to5: cleanScore(row.score_1to5),
      source: RESEARCH_SOURCE,
    })
    prospect.notes = appendUnique(prospect.notes, notes)
    if (JSON.stringify(prospect) !== snapshot) prospect.updatedAt = nowIso(now)
  }

  let emailsMerged = 0
  for (const row of emailRows) {
    const businessName = String(row.business_name || '').trim()
    if (!businessName) continue
    const email = String(row.email || '').trim()
    let prospect = byName.get(nameKey(businessName))
    if (!prospect) {
      prospect = blankProspect(now)
      prospect.businessName = businessName
      prospect.email = email
      prospect.stage = 'new'
      prospect.source = RESEARCH_SOURCE
      prospect.notes = emailNotes(row)
      prospects.push(prospect)
      byName.set(nameKey(businessName), prospect)
      if (email) emailsMerged += 1
      continue
    }
    const snapshot = JSON.stringify(prospect)
    if (email) {
      if (!prospect.email) prospect.email = email
      else if (prospect.email.toLowerCase() !== email.toLowerCase()) {
        prospect.notes = appendUnique(prospect.notes, `Alternate email: ${email}`)
      }
      emailsMerged += 1
    }
    prospect.notes = appendUnique(prospect.notes, emailNotes(row))
    if (!prospect.source) prospect.source = RESEARCH_SOURCE
    if (JSON.stringify(prospect) !== snapshot) prospect.updatedAt = nowIso(now)
  }

  if (prospects.length > MAX_PROSPECTS) return { error: 'Too many prospects' }
  const previous = new Set(existing.map((prospect) => prospect.id))
  const created = prospects.filter((prospect) => !previous.has(prospect.id)).length
  const updated = prospects.filter((prospect) => {
    if (!previous.has(prospect.id)) return false
    const before = existing.find((item) => item.id === prospect.id)
    return JSON.stringify(before) !== JSON.stringify(prospect)
  }).length
  return { prospects, created, updated, emailsMerged }
}

function alertText(value, max) {
  if (typeof value === 'number' && Number.isFinite(value)) value = String(value)
  if (typeof value !== 'string') return ''
  const text = value.trim()
  return text ? text.slice(0, max) : ''
}

// True only for a real boolean or the string "true". A missing or "false" value is not an opt-out.
function isDoNotContact(value) {
  if (value === true) return true
  return typeof value === 'string' && value.trim().toLowerCase() === 'true'
}

function callNote(alert) {
  const phone = String(alert.callback_number || '').trim()
  const city = alertText(alert.city, 120)
  const trade = alertText(alert.trade, 120)
  const heardAboutUs = alertText(alert.heard_about_us, 200)
  const outcome = alertText(alert.outcome, 300)
  const lines = [alert.channel === 'web' ? 'Website chat' : 'Inbound call']
  if (isDoNotContact(alert.do_not_contact)) lines.push('DO NOT CONTACT')
  if (alert.caller_name) lines.push(`Name: ${alert.caller_name}`)
  if (alert.business_name) lines.push(`Business: ${alert.business_name}`)
  if (phone) lines.push(`Phone: ${phone}`)
  if (alert.email) lines.push(`Email: ${alert.email}`)
  if (city) lines.push(`City: ${city}`)
  if (trade) lines.push(`Trade: ${trade}`)
  if (heardAboutUs) lines.push(`Heard about us: ${heardAboutUs}`)
  if (outcome) lines.push(`Outcome: ${outcome}`)
  if (alert.lead_temperature) lines.push(`Lead temperature: ${alert.lead_temperature}`)
  if (alert.is_lead === false || alert.is_lead === 'false') lines.push('Not flagged as a lead')
  if (alert.interest) lines.push(`Interest: ${alert.interest}`)
  if (alert.preferred_time) lines.push(`Preferred time: ${alert.preferred_time}`)
  if (alert.summary) lines.push(`Summary: ${alert.summary}`)
  if (alert.conversation_id) lines.push(`Conversation: ${alert.conversation_id}`)
  return lines.join('\n')
}

export function applyInbound(list, alert, now = new Date()) {
  const phone = String(alert?.callback_number || '').trim()
  const key = phoneKey(phone)
  const conversationId = String(alert?.conversation_id || '').trim()
  const businessName = String(alert?.business_name || alert?.caller_name || 'Inbound caller').trim() || 'Inbound caller'
  const note = callNote(alert || {})
  const iso = nowIso(now)
  const trade = alertText(alert?.trade, 120) || alertText(alert?.business_type, 120)
  const city = alertText(alert?.city, 120)
  const heardAboutUs = alertText(alert?.heard_about_us, 200)
  const outcome = alertText(alert?.outcome, 300)
  const doNotContact = isDoNotContact(alert?.do_not_contact)
  const source = alert?.channel === 'web' ? WIDGET_SOURCE : INBOUND_SOURCE

  let index = -1
  if (key) index = list.findIndex((prospect) => phoneKey(prospect.phone) === key)
  if (index < 0 && conversationId) {
    index = list.findIndex((prospect) => prospect.conversationId && prospect.conversationId === conversationId)
  }

  if (index >= 0) {
    const current = { ...list[index] }
    const snapshot = JSON.stringify(current)
    if ((!current.businessName || current.businessName === 'Inbound caller') && alert?.business_name) {
      current.businessName = String(alert.business_name).trim()
    }
    fillEmpty(current, {
      trade,
      city,
      heardAboutUs,
      email: String(alert?.email || '').trim(),
      phone,
      source,
    })
    // Latest call outcome replaces an older one. An empty outcome leaves the stored value.
    if (outcome) current.outcome = outcome
    // Once set, a later call that is not an opt-out must not clear this.
    if (doNotContact) current.doNotContact = true
    if (conversationId && !current.conversationId) current.conversationId = conversationId
    const seen = conversationId && current.notes.includes(`Conversation: ${conversationId}`)
    if (!seen) current.notes = appendUnique(current.notes, note)
    if (JSON.stringify(current) !== snapshot) current.updatedAt = iso
    const prospects = list.slice()
    prospects[index] = current
    return { prospects, prospect: toPublic(current), created: false }
  }

  const prospect = blankProspect(now)
  prospect.businessName = businessName
  prospect.trade = trade
  prospect.city = city
  prospect.heardAboutUs = heardAboutUs
  prospect.outcome = outcome
  prospect.doNotContact = doNotContact
  prospect.stage = 'new'
  prospect.source = source
  prospect.phone = phone
  prospect.email = String(alert?.email || '').trim()
  prospect.notes = note
  prospect.conversationId = conversationId
  return { prospects: [...list, prospect], prospect: toPublic(prospect), created: true }
}

const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/

function bookingNote(booking) {
  return ['Demo booking', `When: ${booking.start}`, `Event: ${booking.eventId}`, booking.notes ? `Note: ${booking.notes}` : '']
    .filter(Boolean)
    .join('\n')
}

export function validateBooking(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { error: 'Invalid booking' }
  const name = String(input.name ?? '').trim()
  const email = String(input.email ?? '').trim()
  const phone = String(input.phone ?? '').trim()
  const eventId = String(input.eventId ?? '').trim()
  const notes = String(input.notes ?? '').trim()
  const startRaw = String(input.start ?? '').trim()
  if (!name) return { error: 'Name is required' }
  if (name.length > 200) return { error: 'A field is too long' }
  if (!email || email.length > 200 || !/^[^\s@]+@[^\s@]+$/.test(email)) return { error: 'Email looks invalid' }
  if (phone.length > 160 || /[\r\n]/.test(phone)) return { error: 'Phone looks invalid' }
  if (!eventId || eventId.length > 200 || /[\r\n]/.test(eventId)) return { error: 'Event id is required' }
  if (notes.length > 20000) return { error: 'A field is too long' }
  if (!ISO_INSTANT.test(startRaw)) return { error: 'Start time is invalid' }
  const parsed = Date.parse(startRaw)
  if (!Number.isFinite(parsed)) return { error: 'Start time is invalid' }
  return {
    booking: {
      name,
      email,
      phone,
      eventId,
      notes,
      start: new Date(parsed).toISOString(),
    },
  }
}

// A repeat of the same event updates that prospect. Otherwise match email, then a
// unique phone, then the business name. Won and lost stay put so a booking does
// not reopen a closed prospect; the demo time is still stored.
export function applyBooking(list, input, now = new Date()) {
  const clean = validateBooking(input)
  if (clean.error) return clean
  const booking = clean.booking
  const note = bookingNote(booking)
  const iso = nowIso(now)

  let index = list.findIndex((prospect) => prospect.demoEventId && prospect.demoEventId === booking.eventId)
  if (index < 0) {
    index = list.findIndex((prospect) => prospect.email && prospect.email.toLowerCase() === booking.email.toLowerCase())
  }
  if (index < 0 && phoneKey(booking.phone)) {
    const key = phoneKey(booking.phone)
    const matches = []
    list.forEach((prospect, at) => {
      if (phoneKey(prospect.phone) === key) matches.push(at)
    })
    if (matches.length === 1) index = matches[0]
  }
  if (index < 0) {
    const key = nameKey(booking.name)
    index = list.findIndex((prospect) => key && nameKey(prospect.businessName) === key)
  }

  if (index < 0) {
    if (list.length >= MAX_PROSPECTS) return { error: 'Too many prospects' }
    const prospect = blankProspect(now)
    prospect.businessName = booking.name
    prospect.email = booking.email
    prospect.phone = booking.phone
    prospect.stage = 'demo booked'
    prospect.source = 'booking'
    prospect.demoAt = booking.start
    prospect.demoEventId = booking.eventId
    prospect.notes = note
    return { prospects: [...list, prospect], action: 'created', id: prospect.id }
  }

  const current = { ...list[index] }
  const before = JSON.stringify(current)
  if (!current.email) current.email = booking.email
  else if (current.email.toLowerCase() !== booking.email.toLowerCase()) {
    current.notes = appendUnique(current.notes, `Alternate email: ${booking.email}`)
  }
  if (!current.phone && booking.phone) current.phone = booking.phone
  else if (booking.phone && phoneKey(current.phone) && phoneKey(current.phone) !== phoneKey(booking.phone)) {
    current.notes = appendUnique(current.notes, `Alternate phone: ${booking.phone}`)
  }
  if ((!current.businessName || current.businessName === 'Inbound caller') && booking.name) current.businessName = booking.name
  if (!current.source) current.source = 'booking'
  if (current.stage !== 'won' && current.stage !== 'lost') current.stage = 'demo booked'
  current.demoAt = booking.start
  current.demoEventId = booking.eventId
  current.notes = appendUnique(current.notes, note)
  if (JSON.stringify(current) === before) return { prospects: list, action: 'unchanged', id: current.id }
  current.updatedAt = iso
  const prospects = list.slice()
  prospects[index] = current
  return { prospects, action: 'updated', id: current.id }
}

function phoneKeysIn(value) {
  if (typeof value === 'number' && Number.isFinite(value)) value = String(value)
  if (typeof value !== 'string' || !value.trim()) return []
  const found = []
  const seen = new Set()
  const add = (key) => {
    if (!key || seen.has(key)) return
    seen.add(key)
    found.push(key)
  }
  add(phoneKey(value))
  for (const match of value.match(/\d[\d\s().+-]{6,}\d/g) || []) add(phoneKey(match))
  return found
}

export function ignoredCallerKeys(configured) {
  const keys = new Set()
  const addList = (text) => {
    for (const part of String(text || '').split(',')) {
      for (const key of phoneKeysIn(part)) keys.add(key)
    }
  }
  addList(DEFAULT_IGNORED_CALLER)
  if (typeof configured === 'string') addList(configured)
  return keys
}

// True when the caller id or any collected callback is on the ignore list.
export function callIsIgnored(alert, configured) {
  if (!alert || typeof alert !== 'object') return false
  const ignored = ignoredCallerKeys(configured)
  for (const value of [alert.callback_number, alert.caller_id]) {
    for (const key of phoneKeysIn(value)) {
      if (ignored.has(key)) return true
    }
  }
  return false
}

export async function upsertFromCallAlert(alert, store, options = {}) {
  if (callIsIgnored(alert, options.ignoredCallers)) return { ignored: true, created: false }
  const db = store || (await openBlobStore())
  return updateProspects(db, (list) => applyInbound(list, alert))
}

function readText(input, key, max, check) {
  if (!(key in input) || input[key] == null) return { value: '' }
  if (typeof input[key] !== 'string') return { error: 'Invalid lead' }
  const value = input[key].trim()
  if (value.length > max) return { error: 'A field is too long' }
  if (check) {
    const problem = check(value)
    if (problem) return { error: problem }
  }
  return { value }
}

function isPlaceholderName(name) {
  const key = nameKey(name)
  return !key || key === 'inbound caller' || key === 'inbound lead'
}

function leadNote(lead) {
  if (!lead.notes) return ''
  const labels = {
    email: 'Email',
    outreach: 'Outreach reply',
    call: 'Call',
    booking: 'Booking',
    form: 'Form',
    widget: 'Website chat',
  }
  return `${labels[lead.sourceKey] || 'Lead'}\n${lead.notes}`
}

export function validateLead(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { error: 'Invalid lead' }
  const name = readText(input, 'name', 200)
  if (name.error) return name
  const business = readText(input, 'business', 200)
  if (business.error) return business
  const email = readText(input, 'email', 200, (value) => (value && !/^[^\s@]+@[^\s@]+$/.test(value) ? 'Email looks invalid' : ''))
  if (email.error) return email
  const phone = readText(input, 'phone', 160, (value) => (value && /[\r\n]/.test(value) ? 'Phone looks invalid' : ''))
  if (phone.error) return phone
  const trade = readText(input, 'trade', 120)
  if (trade.error) return trade
  const city = readText(input, 'city', 120)
  if (city.error) return city
  const website = readText(input, 'website', 500, (value) => (value && /^(javascript|data):/i.test(value) ? 'Website looks invalid' : ''))
  if (website.error) return website
  const notes = readText(input, 'notes', 20000)
  if (notes.error) return notes
  const externalId = readText(input, 'externalId', 200, (value) => (value && /[\r\n]/.test(value) ? 'External id looks invalid' : ''))
  if (externalId.error) return externalId
  if (!('source' in input) || input.source == null || input.source === '') return { error: 'Source is required' }
  if (typeof input.source !== 'string') return { error: 'Invalid lead' }
  const sourceKey = input.source.trim().toLowerCase()
  if (!LEAD_SOURCE_LABELS[sourceKey]) return { error: 'Source is invalid' }
  let stage = ''
  if ('stage' in input && input.stage != null && input.stage !== '') {
    if (typeof input.stage !== 'string') return { error: 'Invalid lead' }
    stage = input.stage.trim().toLowerCase()
    if (!STAGES.includes(stage)) return { error: 'Stage is invalid' }
  }
  if (!name.value && !business.value && !email.value && !phone.value && !externalId.value) {
    return { error: 'A name, business, email, phone, or external id is required' }
  }
  return {
    lead: {
      name: name.value,
      business: business.value,
      email: email.value,
      phone: phone.value,
      trade: trade.value,
      city: city.value,
      website: website.value,
      notes: notes.value,
      externalId: externalId.value,
      sourceKey,
      storedSource: LEAD_SOURCE_LABELS[sourceKey],
      stage,
    },
  }
}

function findLead(list, lead) {
  if (lead.externalId) {
    const index = list.findIndex((prospect) => prospect.externalId && prospect.externalId === lead.externalId)
    if (index >= 0) return index
  }
  if (lead.email) {
    const email = lead.email.toLowerCase()
    const index = list.findIndex((prospect) => prospect.email && prospect.email.toLowerCase() === email)
    if (index >= 0) return index
  }
  const key = phoneKey(lead.phone)
  if (key) {
    const matches = []
    list.forEach((prospect, index) => {
      if (phoneKey(prospect.phone) === key) matches.push(index)
    })
    if (matches.length === 1) return matches[0]
  }
  const label = lead.business || lead.name
  if (!label || isPlaceholderName(label)) return -1
  const name = nameKey(label)
  return list.findIndex((prospect) => name && nameKey(prospect.businessName) === name)
}

function rememberEmail(prospect, email) {
  if (!email) return
  if (!prospect.email) {
    prospect.email = email
    return
  }
  if (prospect.email.toLowerCase() === email.toLowerCase()) return
  prospect.notes = appendUnique(prospect.notes, `Alternate email: ${email}`)
}

function rememberPhone(prospect, phone) {
  if (!phone) return
  if (!prospect.phone) {
    prospect.phone = phone
    return
  }
  const have = phoneKey(prospect.phone)
  const next = phoneKey(phone)
  if ((have && next && have === next) || prospect.phone === phone) return
  prospect.notes = appendUnique(prospect.notes, `Alternate phone: ${phone}`)
}

function rememberWebsite(prospect, website) {
  if (!website) return
  if (!prospect.website) {
    prospect.website = website
    return
  }
  if (prospect.website === website) return
  prospect.notes = appendUnique(prospect.notes, `Alternate website: ${website}`)
}

function rememberExternalId(prospect, externalId) {
  if (!externalId) return
  if (!prospect.externalId) {
    prospect.externalId = externalId
    return
  }
  if (prospect.externalId === externalId) return
  prospect.notes = appendUnique(prospect.notes, `Alternate external id: ${externalId}`)
}

function rememberBusiness(prospect, business, name) {
  // A 3-field mockup stores the person's name as the card title. A later lead
  // that names a real business replaces that title instead of keeping it.
  const titleIsPerson = Boolean(name) && nameKey(prospect.businessName) === nameKey(name)
  if (business) {
    if (isPlaceholderName(prospect.businessName) || titleIsPerson) prospect.businessName = business
    else if (nameKey(prospect.businessName) !== nameKey(business)) {
      prospect.notes = appendUnique(prospect.notes, `Alternate business: ${business}`)
    }
  } else if (name && isPlaceholderName(prospect.businessName)) {
    prospect.businessName = name
  }
  if (name && nameKey(name) !== nameKey(prospect.businessName)) {
    prospect.notes = appendUnique(prospect.notes, `Name: ${name}`)
  }
}

// Omitted stage: email and outreach replies land on replied. new and contacted
// move there; replied and demo booked stay. won and lost never move.
function resolveStage(currentStage, lead, isNew) {
  if (!isNew && (currentStage === 'won' || currentStage === 'lost')) return currentStage
  if (lead.stage) return lead.stage
  if (REPLY_SOURCES.has(lead.sourceKey) && (isNew || currentStage === 'new' || currentStage === 'contacted')) return 'replied'
  return isNew ? 'new' : currentStage
}

export function applyLead(list, input, now = new Date()) {
  const clean = validateLead(input)
  if (clean.error) return clean
  const lead = clean.lead
  const iso = nowIso(now)
  const index = findLead(list, lead)

  if (index < 0) {
    if (list.length >= MAX_PROSPECTS) return { error: 'Too many prospects' }
    const prospect = blankProspect(now)
    const business = isPlaceholderName(lead.business) ? '' : lead.business
    prospect.businessName = business || lead.name || lead.email || lead.phone || 'Inbound lead'
    prospect.trade = lead.trade
    prospect.city = lead.city
    prospect.phone = lead.phone
    prospect.email = lead.email
    prospect.website = lead.website
    prospect.source = lead.storedSource
    prospect.externalId = lead.externalId
    prospect.stage = resolveStage('new', lead, true)
    if (lead.name && nameKey(lead.name) !== nameKey(prospect.businessName)) {
      prospect.notes = appendUnique(prospect.notes, `Name: ${lead.name}`)
    }
    prospect.notes = appendUnique(prospect.notes, leadNote(lead))
    return { prospects: [...list, prospect], action: 'created', id: prospect.id }
  }

  const current = { ...list[index] }
  const before = JSON.stringify(current)
  rememberBusiness(current, lead.business, lead.name)
  fillEmpty(current, { trade: lead.trade, city: lead.city, source: lead.storedSource })
  rememberEmail(current, lead.email)
  rememberPhone(current, lead.phone)
  rememberWebsite(current, lead.website)
  rememberExternalId(current, lead.externalId)
  current.notes = appendUnique(current.notes, leadNote(lead))
  current.stage = resolveStage(current.stage, lead, false)
  if (JSON.stringify(current) === before) return { prospects: list, action: 'unchanged', id: current.id }
  current.updatedAt = iso
  const prospects = list.slice()
  prospects[index] = current
  return { prospects, action: 'updated', id: current.id }
}

export async function openBlobStore() {
  const { getStore } = await import('@netlify/blobs')
  return getStore({ name: STORE_NAME, consistency: 'strong' })
}

export function memoryStore() {
  let data = null
  let etag = ''
  return {
    async getWithMetadata() {
      if (!data) return null
      return { data, etag, metadata: {} }
    },
    async setJSON(_key, value, options = {}) {
      if (options.onlyIfNew && data) return { modified: false }
      if (options.onlyIfMatch && options.onlyIfMatch !== etag) return { modified: false }
      data = structuredClone(value)
      etag = String((Number(etag) || 0) + 1)
      return { modified: true, etag }
    },
  }
}
