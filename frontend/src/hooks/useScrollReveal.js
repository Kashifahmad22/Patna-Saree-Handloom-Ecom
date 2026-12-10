import { useEffect } from 'react'

// Blocks that fade and slide up the first time they scroll into view. Kept to self-contained blocks so a
// reveal never hides text that is mid-sentence or a control the shopper is about to use.
export const REVEAL_SELECTOR = [
  '[data-reveal]',
  '.shop-heading',
  '.product-card',
  '.occasion-tile',
  '.campaign-card',
  '.price-band',
  '.category-circle',
  '.review-card',
  '.trust-strip',
  '.product-reviews',
  '.promotion-banner'
].join(',')

const MAX_STAGGER_STEPS = 5
const STAGGER_MS = 70
const REVEAL_DURATION_MS = 560 // keep in step with --motion-slow in styles/motion.css

export const canAnimateReveal = win =>
  Boolean(win && 'IntersectionObserver' in win && 'MutationObserver' in win &&
    !(win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches))

const isInViewport = (el, win) => {
  const rect = el.getBoundingClientRect()
  return rect.bottom > 0 && rect.right > 0 && rect.top < win.innerHeight && rect.left < win.innerWidth
}

// Progressive enhancement: content is visible by default and only hidden once JavaScript has confirmed it can
// reveal it again. Anything already on screen is never hidden, so there is no flash on first paint.
const useScrollReveal = (containerId = 'main-content') => {
  useEffect(() => {
    const win = typeof window === 'undefined' ? null : window
    const root = win && win.document.getElementById(containerId)
    if (!root || !canAnimateReveal(win)) return undefined

    const finish = el => {
      el.classList.remove('reveal', 'is-revealed')
      el.style.removeProperty('--reveal-delay')
    }

    const observer = new win.IntersectionObserver(entries => {
      let step = 0
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        const el = entry.target
        observer.unobserve(el)
        const delay = Math.min(step, MAX_STAGGER_STEPS) * STAGGER_MS
        step += 1
        el.style.setProperty('--reveal-delay', `${delay}ms`)
        el.classList.add('is-revealed')
        // Drop the helper classes once the entrance has played, so the element's own hover transitions take over.
        win.setTimeout(() => finish(el), REVEAL_DURATION_MS + delay + 60)
      }
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 })

    const seen = new WeakSet()
    const register = node => {
      if (node.nodeType !== 1) return
      const candidates = node.matches(REVEAL_SELECTOR) ? [node] : []
      node.querySelectorAll(REVEAL_SELECTOR).forEach(el => candidates.push(el))
      for (const el of candidates) {
        if (seen.has(el)) continue
        seen.add(el)
        if (isInViewport(el, win)) continue
        el.classList.add('reveal')
        observer.observe(el)
      }
    }

    register(root)
    const mutations = new win.MutationObserver(records => {
      for (const record of records) record.addedNodes.forEach(register)
    })
    mutations.observe(root, { childList: true, subtree: true })

    return () => {
      mutations.disconnect()
      observer.disconnect()
      root.querySelectorAll('.reveal').forEach(finish)
    }
  }, [containerId])
}

export default useScrollReveal
