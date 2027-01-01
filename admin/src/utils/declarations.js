// Product details the law asks for. Values mirror backend/utils/productDeclarations.js; a test keeps them in step.
export const GST_RATES = [0, 5, 12, 18, 28, 40]
export const MAKER_ROLE_LABELS = { manufacturer: 'Manufacturer', packer: 'Packer', marketer: 'Marketer (brand owner)' }

export const BLANK_DECLARATIONS = {
  makerRole: '', makerName: '', makerAddress: '', netQuantity: '', dimensions: '', countryOfOrigin: 'India',
  importerName: '', importerAddress: '', hsnCode: '', gstRatePercent: null
}

export const isImported = declarations => {
  const country = (declarations.countryOfOrigin || '').trim().toLowerCase()
  return Boolean(country) && country !== 'india'
}

export const toDeclarationsPayload = declarations => {
  const payload = Object.fromEntries(Object.keys(BLANK_DECLARATIONS).map(key => [key, declarations[key] ?? '']))
  payload.gstRatePercent = payload.gstRatePercent === '' ? null : Number(payload.gstRatePercent)
  return payload
}
