export const BOUGHT_OPTIONS = [
  { value: '', label: 'Do not show' },
  { value: '24h', label: 'In 24 hours' },
  { value: '7d', label: 'In the last 7 days' },
  { value: '30d', label: 'In the last 30 days' }
]

// Example numbers only. The website puts in the real ones.
export const previewText = ({ showViewing, boughtWindow }) => [
  boughtWindow && `12 bought ${BOUGHT_OPTIONS.find(option => option.value === boughtWindow)?.label.replace(/^I/, 'i')}`,
  showViewing && '5 viewing now'
].filter(Boolean)
