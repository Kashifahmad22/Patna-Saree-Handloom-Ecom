import PropTypes from 'prop-types'
import { useContext, useEffect, useState } from 'react'
import axios from 'axios'
import { ShopContext } from '../context/ShopContext'
import Icon from './Icons'

const REPORT_MS = 45 * 1000
const WINDOWS = { '24h': 'in 24 hours', '7d': 'in the last 7 days', '30d': 'in the last 30 days' }

// A random id for this browser tab, kept over a refresh so that one shopper is never counted twice.
let fallbackId
const viewerId = () => {
  try {
    const saved = sessionStorage.getItem('viewerId') || crypto.randomUUID()
    sessionStorage.setItem('viewerId', saved)
    return saved
  } catch {
    fallbackId ||= crypto.randomUUID()
    return fallbackId
  }
}

// Real numbers from the server. "1 viewing now" would only be the shopper, so it starts at two.
const LiveBadges = ({ productId, showViewing = false, boughtWindow = '' }) => {
  const { backendUrl } = useContext(ShopContext)
  const [live, setLive] = useState(null)

  useEffect(() => {
    setLive(null)
    if (!showViewing && !boughtWindow) return undefined
    let cancelled = false
    const report = async () => {
      if (document.visibilityState === 'hidden') return
      try {
        const response = await axios.post(`${backendUrl}/api/product/${productId}/live`, { viewerId: viewerId() })
        if (!cancelled) setLive(response.data)
      } catch {
        // An old number is not a live one.
        if (!cancelled) setLive(null)
      }
    }
    report()
    const timer = window.setInterval(report, REPORT_MS)
    document.addEventListener('visibilitychange', report)
    return () => { cancelled = true; window.clearInterval(timer); document.removeEventListener('visibilitychange', report) }
  }, [backendUrl, productId, showViewing, boughtWindow])

  const bought = live?.bought?.count > 0 && WINDOWS[live.bought.window] ? live.bought : null
  const viewing = live?.viewing > 1 ? live.viewing : 0
  if (!bought && !viewing) return null
  return (
    <ul className='live-badges'>
      {bought && <li><Icon name='bag' size={17} /><span><strong>{bought.count.toLocaleString('en-IN')}</strong> bought {WINDOWS[bought.window]}</span></li>}
      {viewing > 0 && <li><span className='live-badges__dot' aria-hidden='true' /><span><strong>{viewing.toLocaleString('en-IN')}</strong> viewing now</span></li>}
    </ul>
  )
}

LiveBadges.propTypes = {
  productId: PropTypes.string.isRequired,
  showViewing: PropTypes.bool,
  boughtWindow: PropTypes.string
}

export default LiveBadges
