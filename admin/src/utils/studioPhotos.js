// The finished pictures the server can make, in the order customers see them.
export const SCENES = [
  { id: 'courtyard', label: 'Haveli courtyard', role: 'primary', alt: 'worn in a haveli courtyard', start: true },
  { id: 'studio', label: 'Plain studio', role: 'full-saree', alt: 'full view', start: true },
  { id: 'border', label: 'Border close-up', role: 'border', alt: 'close-up of the border', start: true },
  { id: 'pallu', label: 'Pallu from behind', role: 'pallu', alt: 'pallu from behind', start: false }
]
export const MAX_RAW = 8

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
