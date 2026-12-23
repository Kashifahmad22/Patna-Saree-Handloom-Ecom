export const socialIconFor = label => {
  const key = String(label || '').toLowerCase()
  if (key.includes('insta')) return 'instagram'
  if (key.includes('face')) return 'facebook'
  if (key.includes('you')) return 'youtube'
  if (key.includes('whats')) return 'whatsapp'
  return 'link'
}
