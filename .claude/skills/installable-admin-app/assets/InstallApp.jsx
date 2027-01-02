import { useState, useSyncExternalStore } from 'react'

import { askToInstall, currentOffer, installMode, isStandalone, subscribeToOffer } from './installApp'

const HELP = {
  iphone: 'Open this page in Safari. Tap the Share button, then "Add to Home Screen", then "Add".',
  android: 'Open this page in Chrome. Tap the three dots at the top, then "Add to Home screen", then "Install".'
}

const InstallApp = () => {
  const offer = useSyncExternalStore(subscribeToOffer, currentOffer)
  const [helpOpen, setHelpOpen] = useState(false)
  const mode = installMode({
    standalone: isStandalone(), prompt: Boolean(offer), userAgent: navigator.userAgent, touchPoints: navigator.maxTouchPoints
  })
  if (!mode) return null
  return (
    <div className='install-app'>
      <button type='button' aria-expanded={mode === 'button' ? undefined : helpOpen}
        onClick={() => (mode === 'button' ? askToInstall() : setHelpOpen(!helpOpen))}>
        Install this app
      </button>
      {helpOpen && HELP[mode] && <p>{HELP[mode]}</p>}
    </div>
  )
}

export default InstallApp
