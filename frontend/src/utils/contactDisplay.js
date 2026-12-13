// Display tidying for contact details typed in the admin. The stored values are
// left untouched; only what customers read is cleaned.

/** "Traffic Chowk,Begusarai,Bihar" -> "Traffic Chowk, Begusarai, Bihar" */
export const tidyAddress = value => String(value || '')
  .replace(/\s*,\s*/g, ', ')
  .replace(/\s{2,}/g, ' ')
  .replace(/,\s*$/, '')
  .trim()

/** "24*7", "24x7", "24 X 7" -> "Open 24/7"; anything else is only trimmed. */
export const tidyHours = value => {
  const text = String(value || '').trim()
  if (/^(open\s*)?24\s*[*xX×/]\s*7$/i.test(text)) return 'Open 24/7'
  return text
}

const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase()

/** Applies the display tidying to settings loaded from the API. */
export const tidySiteSettings = settings => {
  const support = settings.support || {}
  const legal = settings.legal || {}
  return {
    ...settings,
    support: { ...support, businessHours: tidyHours(support.businessHours) },
    legal: {
      ...legal,
      registeredAddress: tidyAddress(legal.registeredAddress),
      // The footer already says "Sold by <business name>"; don't repeat it underneath.
      sellerInformation: same(legal.sellerInformation, legal.businessName) ? '' : (legal.sellerInformation || '')
    }
  }
}
