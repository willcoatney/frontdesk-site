# Netlify functions

## elevenlabs-call-alert.mjs

`elevenlabs-call-alert.mjs` verifies the ElevenLabs HMAC signature (`ELEVENLABS_WEBHOOK_SECRET`) and forwards lead alerts with a Bearer header (`FRONTDESK_ALERT_WEBHOOK_AUTH`).
Webhook URL: /.netlify/functions/elevenlabs-call-alert

After a verified `post_call_transcription`, it also upserts a prospect in the internal pipeline and dedupes by phone. A phone call is stage `new`, source `inbound call`. A website widget conversation is source `website chat` when `conversation_initiation_client_data.dynamic_variables.channel` is `web`, or the initiation source is `widget`, and the payload has no `metadata.phone_call`. Phone metadata wins, so a real call is never labeled as a chat. A save failure is logged and does not change the alert response.

Calls whose caller id or collected callback is on the ignore list do not create or update a prospect. The alert is still forwarded. `+18163846282` is always ignored. Set `FRONTDESK_IGNORED_CALLERS` to a comma-separated list to ignore more numbers (for example `+19135550100,+18165550199`). The caller id is `metadata.phone_call.external_number`, or `system__caller_id` when that is missing.

## admin.mjs

Password-gated pipeline API used by `/admin`. Every response sends `X-Robots-Tag: noindex`.

Set these in the Netlify UI (never commit them):

- `ADMIN_PASSWORD` — password for `/admin`
- `ADMIN_SESSION_SECRET` — long random string that signs the `fd_admin` session cookie

Prospects are stored in Netlify Blobs (site store `frontdesk-pipeline`, key `prospects`). No extra database or env vars. Seed data is imported from the `/admin` screen after login, not from the repo.

## admin-booking.mjs

`POST /.netlify/functions/admin-booking` upserts a prospect when a demo is booked. Other methods return 405.

Auth is `Authorization: Bearer <token>`, compared in constant time with `FRONTDESK_BOOKING_SYNC_TOKEN`. A missing or wrong token is 401. If that env var is unset, the function returns 503.

```json
{
  "name": "Summit Plumbing",
  "email": "owner@summit.example",
  "phone": "913-555-0101",
  "start": "2026-10-16T19:30:00Z",
  "eventId": "evt_123",
  "notes": "Optional note"
}
```

`name`, `email`, `start`, and `eventId` are required. `phone` and `notes` are optional. `start` is an ISO 8601 instant with `Z` or a numeric offset. The function stores that instant as `demoAt` and the id as `demoEventId`.

It finds an existing prospect by `eventId`, then email, then a unique normalized phone, then business name. A new prospect is stage `demo booked` and source `booking`. An existing prospect in `new`, `contacted`, `replied`, or `demo booked` moves to `demo booked`. `won` and `lost` stay where they are so a booking does not reopen a closed prospect; the demo time and note are still saved. Sending the same `eventId` again updates that prospect. A changed `start` updates `demoAt`. An identical replay returns `action: "unchanged"`.

```bash
curl -X POST https://frontdeskkc.com/.netlify/functions/admin-booking \
  -H "Authorization: Bearer $FRONTDESK_BOOKING_SYNC_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Summit Plumbing","email":"owner@summit.example","phone":"913-555-0101","start":"2026-10-16T19:30:00Z","eventId":"evt_123","notes":"Optional note"}'
```

Set `FRONTDESK_BOOKING_SYNC_TOKEN` in the Netlify UI. Do not commit it.

## lead-ingest.mjs

`POST https://frontdeskkc.com/.netlify/functions/lead-ingest` adds or updates a prospect from an email lead or an outreach reply. Other methods return 405.

Auth for every lead shape except the public mockup form is `Authorization: Bearer <token>`, compared in constant time with `FRONTDESK_LEAD_INGEST_TOKEN`. A wrong token is 401. A missing token is 401 unless the body is the public mockup form described below. If that env var is unset, the function returns 503. Every response sends `Cache-Control: no-store` and `X-Robots-Tag: noindex, nofollow, noarchive`. The body must be JSON and at most 100,000 characters. No CORS headers are set; the site form is same-origin.

```json
{
  "name": "Pat Example",
  "business": "Summit Plumbing",
  "email": "owner@summit.example",
  "phone": "913-555-0101",
  "trade": "Plumbing",
  "city": "Olathe, KS",
  "website": "https://summit.example",
  "source": "email",
  "stage": "replied",
  "notes": "Asked for pricing.",
  "externalId": "msg_123"
}
```

`source` is required: `call`, `email`, `booking`, `form`, `outreach`, or `widget`. Those are stored as `inbound call`, `email`, `booking`, `form`, `outreach`, and `website chat`. At least one of `name`, `business`, `email`, `phone`, or `externalId` is required. `stage`, when sent, must be `new`, `contacted`, `replied`, `demo booked`, `won`, or `lost`.

It finds an existing prospect by `externalId`, then email (case-insensitive), then a phone number that belongs to only one prospect, then business name. A person `name` is used for that last step only when `business` was not sent. Placeholder titles (`Inbound caller`, `Inbound lead`) are not name matches.

Empty fields are filled in. A different email, phone, website, business, or external id is appended once as `Alternate email`, `Alternate phone`, `Alternate website`, `Alternate business`, or `Alternate external id`. A person name that is not already the business name is appended once as `Name`. `notes` is appended once, prefixed with the source label (`Email`, `Outreach reply`, `Call`, `Booking`, `Form`, or `Website chat`). An existing source is left as-is.

`won` and `lost` never change, even if `stage` is sent. When `stage` is omitted, `email` and `outreach` are replies: a new prospect is created at `replied`, and an existing `new` or `contacted` prospect moves to `replied`. `replied` and `demo booked` stay where they are. Send `"stage": "new"` for an email lead that should sit in New. Any other source creates at `new` and does not change an existing stage unless `stage` is sent.

An identical replay returns `action: "unchanged"`.

```json
{ "ok": true, "action": "created", "id": "prospect-uuid" }
```

`action` is `created`, `updated`, or `unchanged`.

```bash
curl -X POST https://frontdeskkc.com/.netlify/functions/lead-ingest \
  -H "Authorization: Bearer $FRONTDESK_LEAD_INGEST_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"business":"Summit Plumbing","email":"owner@summit.example","source":"outreach","notes":"Replied yes to Thursday."}'
```

Set `FRONTDESK_LEAD_INGEST_TOKEN` in the Netlify UI (Functions scope). Do not commit it. Changing it requires a redeploy.

### Public website mockup form

`/free-mockup` posts JSON to this function with no bearer token. That path accepts only:

```json
{
  "name": "Pat Example",
  "email": "owner@summit.example",
  "phone": "913-555-0101",
  "trade": "Plumbers",
  "source": "form",
  "notes": "Requested a free website mockup.",
  "fd_hp": ""
}
```

`name`, `email`, `phone`, and `source: "form"` are required. `business`, `website`, and `trade` are optional. The public form sends `trade` only when the visitor arrived with `?trade=` set to a known trade. `trade` must be one of the site trade labels or `Other`. `notes`, when sent, must be a string; the stored note is always `Requested a free website mockup.` A non-empty `fd_hp` honeypot returns `{ "ok": true, "action": "unchanged" }` and does not save. `stage`, `externalId`, and any other key are rejected with 401 when there is no bearer token. A wrong bearer token is 401 even if the body is a mockup request. A valid bearer token still accepts every existing lead shape, including a required-looking `business` on email and outreach leads.

A new prospect is stage `new` and source `form`. The card title is the business name when one was sent, otherwise the person's name. When the person name differs from that title, notes include `Name: …`. There is no tag field. An existing prospect matched by email, phone, or business keeps its stage and source. Empty fields are filled. A later authenticated lead with the same email and a real `business` replaces a title that is still the person's name (or blank). A different business on a card that already has its own business name is appended once as `Alternate business`. Non-empty `trade`, `website`, `phone`, and `notes` merge in. An empty value does not clear a stored field.

When a new `source: "form"` lead is created (`action: "created"`, not a honeypot) and both `MOCKUP_AUTORESPONDER_WEBHOOK_URL` and `MOCKUP_AUTORESPONDER_WEBHOOK_SECRET` are set, the function POSTs `{ "leadId", "source": "form", "name", "email", "phone", "trade" }` to that URL with `Authorization: Bearer <secret>` and `Content-Type: application/json`. The fetch is aborted after 4.5 seconds. A timeout, network error, or non-2xx response is logged and does not change the `{ "ok": true }` response. If either variable is unset, no request is sent. This is the only webhook `lead-ingest` calls. The ElevenLabs alert webhook lives in `elevenlabs-call-alert.mjs` and is not used here.
