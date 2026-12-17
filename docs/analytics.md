# Analytics

Public pages send GA4 events. `/admin` and `/api/admin` do not load gtag. There is no second tracker and no cookie banner.

## Measurement ID

The default ID is `G-32PPW2Y56D`, exported as `GA_MEASUREMENT_ID` from `src/lib/analytics-events.mjs`. A production build uses that ID with no Netlify variable set, so tracking is live on merge.

`NEXT_PUBLIC_GA_MEASUREMENT_ID` overrides it when the value is a `G-…` id. The site is a static export, so Next inlines `NEXT_PUBLIC_*` at build time. Set the override before the build and redeploy. A blank value keeps the default. A value that is not a `G-…` id is ignored and the default is used.

## What loads

`Analytics` is mounted once in the root layout. It reads the measurement ID and the pathname.

- On a public page it loads `https://www.googletagmanager.com/gtag/js?id=…` with `next/script` and `strategy="afterInteractive"`.
- gtag is configured with `send_page_view: false`, `allow_google_signals: false`, and `allow_ad_personalization_signals: false`. The component sends one `page_view` when the App Router pathname changes, including the first load. That avoids a second automatic hit for the same page. Google signals and ad personalization stay off. There is no consent banner.
- On `/admin`, `/admin/…`, `/api/admin`, and `/api/admin/…` the component returns nothing, so those documents do not include the gtag script.

A client-side navigation onto `/admin` unmounts the listeners. A direct load of `/admin` never inserts the script.

## Events

Event names are fixed so `click_call` and `click_book_demo` can be marked as key events. Listeners are delegated (one click listener, one submit listener, one scroll listener). Scroll marks fire once per page. The chat event fires once per page.

| Event | When | Parameters |
| --- | --- | --- |
| `page_view` | First load and each App Router pathname change | `page_path`, `page_location`, `page_title` |
| `click_call` | Click on a `tel:` link | `page_path`, `link_url`, `link_location` |
| `click_request_mockup` | Click on a same-site link to `/free-mockup` | `page_path`, `link_url`, `link_location` |
| `click_book_demo` | Click on a link to `BOOKING_URL` | `page_path`, `link_url`, `link_location` |
| `click_outbound` | Click on an http(s) link to another site, except `BOOKING_URL` | `page_path`, `link_url`, `link_location` |
| `chat_widget_open` | First click in `#elevenlabs-widget` or on an `elevenlabs-convai` element, per page | `page_path` |
| `form_submit` | A saved free-mockup request, or any other public form `submit` | See below |
| `scroll_depth` | Scroll reaches 25, 50, 75, and 90 percent, once each per page | `page_path`, `percent_scrolled` |

`link_location` is the nearest ancestor id (`top-cta`, `final-cta`, `sticky-cta`, …), otherwise `header`, `footer`, or `nav`, otherwise `page`.

`click_request_mockup` is the primary CTA. `link_url` is the `/free-mockup` URL, including `?trade=` when the link came from a trade page. `click_book_demo` still fires for `BOOKING_URL`, so a calendar link elsewhere keeps its event. Hash-only links are not click events.

The free-mockup form sets `data-ga-submit="success"`, so the submit listener does not fire on the attempt. After lead-ingest returns `{ "ok": true }`, the page calls `trackEvent('form_submit', …)` with `form_name` `free_website_mockup`, `form_id` `free-mockup`, `page_path` (path plus query), and `trade` when one was selected. Name, business, phone, email, and website are not sent. Any other public form still emits `form_submit` on `submit` with `page_path`, `form_id`, and `form_action`. Admin forms are not tracked.

`mailto:` and `sms:` links are not outbound events.

A page that fits in the viewport does not emit `scroll_depth`. Marks are based on how far the user has scrolled through the overflow, not on the page merely existing.

## Chat widget

The listener is generic. It does not know how the widget is implemented. A click whose composed path includes `#elevenlabs-widget` or an `elevenlabs-convai` element sends `chat_widget_open` once per page. That element is the ConvAI embed in `src/components/elevenlabs-widget-slot.tsx`, mounted from the root layout on public pages except `/free-mockup`, where it is omitted so it does not cover the form.

Clicks inside a cross-origin iframe do not reach the page. If the embed only opens from inside an iframe, call `trackEvent('chat_widget_open', { page_path: location.pathname })` from the embed code. `trackEvent` does nothing on `/admin`.

## Mark key events

1. Deploy, then click a call link and "Request Your Free Website Mockup" on the live site. The default property is `G-32PPW2Y56D` unless a build override replaced it.
2. In GA4, open **Admin → Data display → Events** (or **Reports → Realtime** while testing).
3. When `click_call` and `click_request_mockup` appear, mark each as a **key event**. Mark `form_submit` as well if you want the saved mockup request. `click_book_demo` still applies when a calendar link is clicked. GA4 still labels these as conversions in some reports.
4. Custom parameters (`link_location`, `percent_scrolled`, and the rest) show in reports after they are registered as custom dimensions if you need them broken out. The event counts do not wait on that.
