import { DEMO_LABEL } from '@/content/offer-timing'

/**
 * Founding Partner terms Will approved on Dec 14, and confirmed Dec 15, 2026.
 * One partner per trade. No share percentage and no minimum amount on the site.
 * We already have a concrete client. Do not name that client or say which other trades are open.
 */

export const FOUNDING_PARTNER_TITLE = 'One partner per trade.'

export const FOUNDING_PARTNER_BODY =
  'Will takes on one Founding Partner per trade in Kansas City. There is no upfront setup fee. He shares in the revenue the system brings in, with a small monthly minimum. We already have a concrete client. He walks through the details on the ' +
  DEMO_LABEL +
  '.'

export const FOUNDING_PARTNER_NOTE = 'This is an option, not a fourth plan. The share and the minimum are not published here.'

export function foundingPartnerFaq() {
  return {
    q: 'What is the Founding Partner option?',
    a: `${FOUNDING_PARTNER_BODY} ${FOUNDING_PARTNER_NOTE}`,
  }
}
