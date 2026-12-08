import { useSyncExternalStore } from 'react'

// Saved products live in this browser only (no account needed). Only product ids are stored, so prices and
// stock are always read fresh from the catalogue when the wishlist is shown.
const KEY = 'psh-wishlist'
const MAX_ITEMS = 100
const listeners = new Set()
let cache = null

const storage = () => {
  try { return typeof window !== 'undefined' ? window.localStorage : null } catch { return null }
}

export const parseWishlist = raw => {
  try {
    const value = JSON.parse(raw || '[]')
    return Array.isArray(value)
      ? [...new Set(value.filter(id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id)))].slice(0, MAX_ITEMS)
      : []
  } catch {
    return []
  }
}

const read = () => {
  if (cache === null) cache = parseWishlist(storage()?.getItem(KEY))
  return cache
}

const write = ids => {
  cache = ids.slice(0, MAX_ITEMS)
  try { storage()?.setItem(KEY, JSON.stringify(cache)) } catch { /* storage full or blocked: keep in memory */ }
  listeners.forEach(listener => listener())
}

const subscribe = listener => {
  listeners.add(listener)
  const onStorage = event => {
    if (event.key === KEY) {
      cache = null
      listener()
    }
  }
  if (typeof window !== 'undefined') window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage)
  }
}

const EMPTY = []

export const toggleWishlist = id => {
  const ids = read()
  const saved = ids.includes(id)
  write(saved ? ids.filter(item => item !== id) : [id, ...ids])
  return !saved
}

export const removeFromWishlist = id => write(read().filter(item => item !== id))

export const useWishlist = () => {
  const ids = useSyncExternalStore(subscribe, read, () => EMPTY)
  return { ids, count: ids.length, has: id => ids.includes(id), toggle: toggleWishlist, remove: removeFromWishlist }
}
