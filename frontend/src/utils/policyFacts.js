// The few times the product page mentions, read from the published policies so the two can never disagree.
// A policy that does not state one gives nothing, and the page then leaves it out.
const DAYS = '(\\d+(?:\\s*[–-]\\s*\\d+)?\\s+(?:business |working )?days)'
const find = (text, pattern) => text.match(new RegExp(pattern, 'i'))?.[1].replace(/\s+/g, ' ') || ''
const plain = value => (typeof value === 'string' ? value.replace(/\*\*/g, '') : '')

export const policyFacts = policies => {
  const shipping = plain(policies?.shipping)
  const returns = plain(policies?.returns)
  return {
    dispatchTime: find(shipping, `processed within ${DAYS}`),
    deliveryTime: find(shipping, `delivery takes ${DAYS}`),
    returnDays: Number(find(returns, 'within (\\d+) days of delivery')) || 0,
    noChangeOfMind: /do not take back[^.]*changed your mind/i.test(returns)
  }
}
