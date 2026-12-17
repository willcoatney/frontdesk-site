import { createHash, timingSafeEqual } from 'node:crypto'
import { gatePublicMockup } from '../../src/lib/mockup-lead.mjs'
import { readEnv } from './_shared/env.mjs'
import { applyLead, openBlobStore, updateProspects } from './_shared/prospects.mjs'

const NO_STORE = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
}

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: NO_STORE })

const WEBHOOK_TIMEOUT_MS = 4500

function envText(env, key) {
  const value = env?.[key]
  return typeof value === 'string' ? value.trim() : ''
}

async function notifyMockupAutoresponder({ env, saved, lead, fetchImpl, webhookTimeoutMs }) {
  if (!saved || saved.action !== 'created') return
  const source = typeof lead?.source === 'string' ? lead.source.trim().toLowerCase() : ''
  if (source !== 'form') return
  const url = envText(env, 'MOCKUP_AUTORESPONDER_WEBHOOK_URL')
  const secret = envText(env, 'MOCKUP_AUTORESPONDER_WEBHOOK_SECRET')
  if (!url || !secret) return
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), webhookTimeoutMs)
  try {
    await fetchImpl(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        leadId: saved.id,
        source: 'form',
        name: typeof lead.name === 'string' ? lead.name : '',
        email: typeof lead.email === 'string' ? lead.email : '',
        phone: typeof lead.phone === 'string' ? lead.phone : '',
        trade: typeof lead.trade === 'string' ? lead.trade : '',
      }),
      signal: controller.signal,
    })
  } catch {
    console.error('mockup autoresponder webhook failed')
  } finally {
    clearTimeout(timer)
  }
}

function tokensMatch(expected, given) {
  const left = createHash('sha256').update(String(expected)).digest()
  const right = createHash('sha256').update(String(given)).digest()
  return timingSafeEqual(left, right)
}

function bearerToken(header) {
  if (typeof header !== 'string') return ''
  const match = header.match(/^Bearer\s+(\S+)\s*$/i)
  return match ? match[1] : ''
}

async function readJson(request) {
  const text = await request.text()
  if (text.length > 100_000) return { error: 'Request is too large' }
  if (!text.trim()) return { error: 'Invalid JSON' }
  try {
    const value = JSON.parse(text)
    if (!value || typeof value !== 'object' || Array.isArray(value)) return { error: 'Invalid lead' }
    return { value }
  } catch {
    return { error: 'Invalid JSON' }
  }
}

export async function handleRequest(request, { env, store, now = new Date(), fetchImpl = fetch, webhookTimeoutMs = WEBHOOK_TIMEOUT_MS } = {}) {
  if (request.method.toUpperCase() !== 'POST') return json(405, { error: 'Method not allowed' })
  const expected = env?.FRONTDESK_LEAD_INGEST_TOKEN || ''
  if (!expected) return json(503, { error: 'Lead ingest is not configured' })

  const body = await readJson(request)
  if (body.error) return json(400, { error: body.error })

  const token = bearerToken(request.headers.get('authorization'))
  let lead = body.value
  if (token) {
    if (!tokensMatch(expected, token)) return json(401, { error: 'Unauthorized' })
  } else {
    const gate = gatePublicMockup(body.value)
    if (gate.honeypot) return json(200, { ok: true, action: 'unchanged' })
    if (!gate.lead) return json(gate.status || 401, { error: gate.error || 'Unauthorized' })
    lead = gate.lead
  }

  const saved = await updateProspects(store, (list) => applyLead(list, lead, now))
  if (saved.error === 'Could not save prospects. Try again.') return json(503, { error: saved.error })
  if (saved.error) return json(400, { error: saved.error })
  await notifyMockupAutoresponder({ env, saved, lead, fetchImpl, webhookTimeoutMs })
  return json(200, { ok: true, action: saved.action, id: saved.id })
}

export default async function handler(request) {
  const env = readEnv([
    'FRONTDESK_LEAD_INGEST_TOKEN',
    'MOCKUP_AUTORESPONDER_WEBHOOK_URL',
    'MOCKUP_AUTORESPONDER_WEBHOOK_SECRET',
  ])
  try {
    return await handleRequest(request, { env, store: await openBlobStore() })
  } catch (error) {
    console.error('lead ingest failed', error)
    return json(500, { error: 'Something went wrong' })
  }
}
