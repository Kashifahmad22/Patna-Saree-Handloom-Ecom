// The finished pictures the server can make, in the order customers see them.
export const SCENES = [
  { id: 'main', label: 'Main photo, full length', role: 'primary', alt: 'draped on a model', start: true },
  { id: 'seated', label: 'Seated, pallu spread', role: 'pallu', alt: 'seated with the pallu spread open', start: true },
  { id: 'studio', label: 'Plain studio', role: 'full-saree', alt: 'full view', start: true },
  { id: 'border', label: 'Border close-up', role: 'border', alt: 'close-up of the border', start: true },
  { id: 'pallu', label: 'Pallu from behind', role: 'pallu', alt: 'pallu from behind', start: false }
]
// Backgrounds, each with the saree colours that stand out in front of it.
export const SETS = [
  { id: 'haveli', label: 'Haveli courtyard' },
  { id: 'gold', label: 'Gold silk curtains', suits: /\b(red|maroon|wine|burgundy|crimson|rust)\b/ },
  { id: 'maroon', label: 'Maroon royal room', suits: /\b(yellow|mustard|gold|golden|cream|ivory|white|beige|silver|grey)\b/ },
  { id: 'jasmine', label: 'Green with jasmine strings', suits: /\b(pink|rani|magenta|purple|lavender|orange|peach|coral)\b/ }
]
export const MAX_RAW = 8

// The first colour named is the main one, as in "red and gold".
export const suggestSet = colour => {
  const found = SETS.map(({ id, suits }) => ({ id, at: suits ? colour.toLowerCase().search(suits) : -1 })).filter(item => item.at >= 0)
  return found.sort((a, b) => a.at - b.at)[0]?.id || 'haveli'
}

// The real photos to work from: those used before (they may have left the list) and any added since.
export const rawUploads = (uploads, used) =>
  [...new Set([...used, ...uploads.filter(item => !item.scene).map(item => item.file)])].slice(0, MAX_RAW)

const place = item => (item.scene ? SCENES.findIndex(scene => scene.id === item.scene) : SCENES.length)

// Puts a finished picture into the list of new photos. The raw photos it was made from leave the list, except the
// first when `keepReal` is set: customers can then compare with the real piece.
export const placeFinished = (uploads, { scene: id, file, name, used, keepReal }) => {
  if (uploads.some(item => item.scene === id)) return uploads.map(item => (item.scene === id ? { ...item, file } : item))
  const scene = SCENES.find(item => item.id === id)
  const rest = uploads.filter(item => item.scene || !used.includes(item.file) || (keepReal && item.file === used[0]))
  const list = [...rest, { file, scene: id, role: scene.role, altText: `${name.trim() || 'Product'}, ${scene.alt}` }]
    .sort((a, b) => place(a) - place(b))
  // The first finished picture leads the product page; the others show what they are.
  return list.map((item, index) => {
    if (index === 0) return { ...item, role: 'primary' }
    if (item.role !== 'primary') return item
    return { ...item, role: item.scene ? SCENES[place(item)].role : 'other' }
  })
}
