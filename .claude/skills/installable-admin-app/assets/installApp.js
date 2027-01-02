// The browser offers installation once, often before React has started, so the offer is kept here.
let offer = null
const listeners = new Set()
const setOffer = next => { offer = next; listeners.forEach(listener => listener()) }

export const subscribeToOffer = listener => { listeners.add(listener); return () => listeners.delete(listener) }
export const currentOffer = () => offer

export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true

export const installMode = ({ standalone, prompt, userAgent, touchPoints }) => {
  if (standalone) return ''
  if (prompt) return 'button'
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1)) return 'iphone'
  return /Android/.test(userAgent) ? 'android' : ''
}

export const askToInstall = async () => {
  const asked = offer
  if (!asked) return
  await asked.prompt()
  // One offer can be used once, whatever the answer.
  setOffer(null)
}

const RELOADED_KEY = 'reloadedForUpdate'

export const startInstalledApp = () => {
  window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); setOffer(event) })
  window.addEventListener('appinstalled', () => setOffer(null))
  // An app left open for days may ask for a page file that an update has replaced. Load the new version, once.
  window.addEventListener('vite:preloadError', () => {
    const last = Number(sessionStorage.getItem(RELOADED_KEY)) || 0
    if (Date.now() - last < 60 * 1000) return
    sessionStorage.setItem(RELOADED_KEY, String(Date.now()))
    window.location.reload()
  })
  if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {})
}
