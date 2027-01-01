const DAY = 24 * 60 * 60
const two = value => String(value).padStart(2, '0')

export const splitTimeLeft = ms => {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  return { days: Math.floor(seconds / DAY), hours: Math.floor(seconds % DAY / 3600), minutes: Math.floor(seconds % 3600 / 60), seconds: seconds % 60 }
}

export const formatTimeLeft = ms => {
  const { days, hours, minutes, seconds } = splitTimeLeft(ms)
  return `${days ? `${days} ${days === 1 ? 'day' : 'days'} ` : ''}${two(hours)}:${two(minutes)}:${two(seconds)}`
}

export const saleHeadline = sale => `${sale.name} is live`

export const formatSaleEnd = endsAt => new Date(endsAt).toLocaleString('en-IN', {
  day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata'
})
