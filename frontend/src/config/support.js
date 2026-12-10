// WhatsApp click-to-chat links (https://wa.me/<country code><number>).
// The admin settings accept an Indian mobile number with or without +91, so a bare 10-digit number gets the
// India country code; without it WhatsApp would read the first digits as a different country's code.
const whatsAppDigits = number => {
  const digits = typeof number === 'string' ? number.replace(/\D/g, '') : ''
  if (/^[6-9]\d{9}$/.test(digits)) return `91${digits}`
  if (/^0[6-9]\d{9}$/.test(digits)) return `91${digits.slice(1)}`
  return /^[1-9]\d{9,14}$/.test(digits) ? digits : ''
}

export const getWhatsAppSupportUrl = number => {
  const digits = whatsAppDigits(number)
  return digits ? `https://wa.me/${digits}` : ''
}

// Pre-filled "ask about this product" message. Only public catalogue facts are included.
export const getWhatsAppProductUrl = (number, { productName, sku, pageUrl } = {}) => {
  const base = getWhatsAppSupportUrl(number)
  if (!base || !productName) return ''
  const lines = [
    `Hi! I'd like to know more about "${productName}"${sku ? ` (SKU: ${sku})` : ''}.`,
    'Could you share more photos or a live video?',
    pageUrl
  ].filter(Boolean)
  return `${base}?text=${encodeURIComponent(lines.join('\n'))}`
}
