export const PRODUCT_STEPS = ['Photos', 'Details', 'Price and stock', 'Legal details', 'Finish']

// The width at which index.css shows one step at a time.
export const PHONE = '(max-width: 760px)'

// No letters or digits that look alike (I, O, 0, 1), so a code can be read out on the phone.
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export const makeSku = () => `PSH-${Array.from(crypto.getRandomValues(new Uint8Array(6)), byte => LETTERS[byte % LETTERS.length]).join('')}`
