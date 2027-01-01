import { useContext, useEffect, useState } from 'react'
import { ShopContext } from '../context/ShopContext'

// The sale the server says is live, or null. `msLeft` follows the server's clock, so a wrong time on the phone is harmless.
export const useSale = () => {
  const { siteSettings } = useContext(ShopContext)
  const sale = siteSettings.sale || null
  const offset = siteSettings.clockOffset || 0
  const endsAt = sale ? new Date(sale.endsAt).getTime() : 0
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!endsAt) return undefined
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [endsAt])

  const msLeft = endsAt - (now + offset)
  return sale && msLeft > 0 ? { ...sale, msLeft } : null
}
