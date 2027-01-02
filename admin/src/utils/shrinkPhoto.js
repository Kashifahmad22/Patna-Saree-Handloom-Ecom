// Smaller photos upload quickly on a mobile connection and cost less to read.
const MAX_SIDE = 1600

export const shrinkPhoto = async (file, { maxSide = MAX_SIDE, qualities = [0.8, 0.6, 0.4], maxBytes = 1024 * 1024 } = {}) => {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  for (const quality of qualities) {
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality))
    if (blob && blob.size <= maxBytes) return blob
  }
  throw new Error('This photo could not be prepared.')
}

const LARGE_PHOTO = 3 * 1024 * 1024

// Phone cameras make files too big to upload quickly, or at all. A large one is saved at 3000 pixels, which is still
// sharper than the zoomed photo in the store. Anything that cannot be read is passed on and checked as before.
export const productPhoto = async file => {
  if (file.size <= LARGE_PHOTO) return file
  try {
    const blob = await shrinkPhoto(file, { maxSide: 3000, qualities: [0.9, 0.8], maxBytes: 7 * 1024 * 1024 })
    return blob.size < file.size ? new File([blob], file.name.replace(/\.\w+$/, '.jpg'), { type: 'image/jpeg' }) : file
  } catch {
    return file
  }
}
