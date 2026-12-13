// Turns policy text typed in the admin into typed blocks for the policy pages.
// Accepts plain text and light Markdown (#/## headings, **bold**, - and 1. lists),
// so the store owner can paste from a document or an AI draft and still get a
// clean page: no stray #, ** or duplicate titles reach customers.
// Output is data only and is rendered as React text, never as HTML.

const BULLET = /^\s*(?:[-*•–]|\d{1,2}[.)])\s+/
const ORDERED = /^\s*\d{1,2}[.)]\s+/
const MD_HEADING = /^\s*(#{1,6})\s+(.+?)\s*#*\s*$/
const NUMBERED_HEADING = /^\s*\d{1,2}[.)]\s+(.{2,70})$/
const UPDATED = /^\s*\**\s*last\s+updated\s*:?\s*\**\s*:?\s*(.+?)\s*\**\s*$/i
const DETAIL = /^\s*\**\s*([A-Z][A-Za-z/&' -]{1,30}?)\s*:\s*\**\s*(\S.*)$/
const TERMINAL = /[.,;:!?]$/

/** Drops Markdown escapes, quote markers and trailing hard-break spaces. */
const tidy = line => line
  .replace(/\\([*_#\\-])/g, '$1')
  .replace(/\s+$/, '')
  .replace(/^\s*>\s?/, '')

const plain = text => String(text).replace(/\*\*/g, '').replace(/__/g, '').trim()

const isTitleCase = line => {
  const words = line.split(/\s+/)
  if (words.length < 2 || words.length > 6) return false
  return words.every(word => word.length <= 3 || /^[A-Z(]/.test(word))
}

const isListItemLine = line => {
  const text = plain(line)
  return text.length > 0 && text.length <= 90 && /^[A-Z0-9"(“]/.test(text)
}

const splitBlocks = text => String(text || '')
  .replace(/\r\n?/g, '\n')
  .split(/\n\s*\n/)
  .map(block => block.split('\n').map(tidy).filter(line => line.trim()))
  .filter(lines => lines.length)
  // A Markdown heading starts its own block even without a blank line after it,
  // and a run of bullet lines splits from the lead-in sentence above it.
  .flatMap(lines => {
    const out = []
    let current = []
    let currentIsList = null
    const flush = () => { if (current.length) out.push(current); current = []; currentIsList = null }
    for (const line of lines) {
      if (MD_HEADING.test(line)) {
        flush()
        out.push([line])
        continue
      }
      const isBullet = BULLET.test(line)
      if (currentIsList !== null && isBullet !== currentIsList) flush()
      current.push(line)
      currentIsList = isBullet
    }
    flush()
    return out
  })

/**
 * Parses a policy into { updated, blocks }.
 * Blocks: heading (level 2 or 3), paragraph, list, details (label/value rows) and signoff.
 */
export const parsePolicyDocument = text => {
  let blocks = splitBlocks(text)
  let updated = null

  // "Last updated" becomes page metadata wherever it appears.
  blocks = blocks.map(lines => lines.filter(line => {
    const match = line.match(UPDATED)
    if (match && plain(match[1]).length <= 40) {
      updated = updated || plain(match[1])
      return false
    }
    return true
  })).filter(lines => lines.length)

  // A leading "# Title" repeats the page's own title; drop it, and a bold
  // business-name line directly under it.
  const firstHeading = blocks[0]?.[0]?.match(MD_HEADING)
  if (firstHeading && firstHeading[1].length === 1) {
    const rest = blocks[0].slice(1)
    blocks = rest.length ? [rest, ...blocks.slice(1)] : blocks.slice(1)
    if (blocks[0]?.length === 1 && /^\s*\*\*[^*]+\*\*\s*$/.test(blocks[0][0]) && plain(blocks[0][0]).length <= 60) {
      blocks = blocks.slice(1)
    }
  }

  const hasMarkdownSections = blocks.some(lines => lines.length === 1 && (lines[0].match(MD_HEADING)?.[1].length || 0) >= 2)
  const numberedHeadings = blocks.filter(lines =>
    lines.length === 1 && NUMBERED_HEADING.test(lines[0]) && !TERMINAL.test(plain(lines[0]))).length
  const numberedSections = !hasMarkdownSections && numberedHeadings >= 2

  const out = []
  let listMode = false

  const pushItem = item => {
    const last = out[out.length - 1]
    if (last && last.type === 'list' && last.collected) last.items.push(item)
    else out.push({ type: 'list', ordered: false, items: [item], collected: true })
  }

  blocks.forEach((lines, index) => {
    const isLast = index === blocks.length - 1
    const single = lines.length === 1
    const line = lines[0]
    const text = plain(line)

    const md = single && line.match(MD_HEADING)
    if (md) {
      const level = md[1].length <= 2 ? 2 : 3
      out.push({ type: 'heading', level, text: plain(md[2]).replace(ORDERED, '') })
      listMode = level === 3
      return
    }

    if (single && numberedSections && NUMBERED_HEADING.test(line) && !TERMINAL.test(text)) {
      out.push({ type: 'heading', level: 2, text: text.replace(ORDERED, '') })
      listMode = false
      return
    }

    if (lines.every(l => BULLET.test(l))) {
      out.push({
        type: 'list',
        ordered: lines.every(l => ORDERED.test(l)),
        items: lines.map(l => l.replace(BULLET, '').trim())
      })
      listMode = false
      return
    }

    if (lines.length >= 2 && lines.every(l => DETAIL.test(l))) {
      out.push({
        type: 'details',
        rows: lines.map(l => {
          const [, label, value] = l.match(DETAIL)
          return { label: plain(label), value: plain(value) }
        })
      })
      listMode = false
      return
    }

    if (isLast && index > 0 && single && text.length <= 80 && (/^\s*\*\*.+\*\*\s*$/.test(line) || / [–—-] /.test(text))) {
      out.push({ type: 'signoff', text })
      return
    }

    if (single && text.length <= 40 && !TERMINAL.test(text) && isTitleCase(text) && !ORDERED.test(text)) {
      out.push({ type: 'heading', level: 3, text })
      listMode = true
      return
    }

    if (single && text.length >= 3 && text.length <= 60 && /[A-Z]/.test(text) && text === text.toUpperCase() && !isLast) {
      out.push({ type: 'heading', level: 2, text })
      listMode = false
      return
    }

    if (listMode && single && isListItemLine(line)) {
      pushItem(line.trim())
      return
    }

    out.push({ type: 'paragraph', text: lines.map(l => l.trim()).join(' ') })
    listMode = single && /:\**\s*$/.test(line)
  })

  return {
    updated,
    blocks: out.map(block => {
      if (block.type !== 'list') return block
      return { type: 'list', ordered: block.ordered, items: block.items }
    })
  }
}

/** Blocks only, for callers that don't need the metadata. */
export const parsePolicyText = text => parsePolicyDocument(text).blocks

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/
const PHONE = /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/

/**
 * Splits a line into inline segments: strong text, email and phone links.
 * Website addresses stay plain text.
 */
export const splitInline = text => {
  const segments = []
  const source = String(text || '')
  const pattern = new RegExp(`\\*\\*(.+?)\\*\\*|(${EMAIL.source})|(${PHONE.source})`, 'g')
  let last = 0
  for (const match of source.matchAll(pattern)) {
    if (match.index > last) segments.push({ type: 'text', value: source.slice(last, match.index) })
    if (match[1] !== undefined) segments.push({ type: 'strong', value: match[1] })
    else if (match[2] !== undefined) segments.push({ type: 'email', value: match[2] })
    else {
      const digits = match[3].replace(/[\s-]/g, '')
      segments.push({ type: 'phone', value: match[3], href: `tel:${digits.startsWith('+') ? digits : `+91${digits}`}` })
    }
    last = match.index + match[0].length
  }
  if (last < source.length) segments.push({ type: 'text', value: source.slice(last) })
  return segments.map(segment => segment.type === 'text' ? { ...segment, value: segment.value.replace(/\*\*|__/g, '') } : segment)
}

/** "Label: text" list items get a bold label, e.g. "Payment Providers: To process payments." */
export const splitLabel = item => {
  const match = String(item).match(/^\**([A-Z][\w &/'-]{1,28}?)\**:\**\s+(.+)$/)
  return match ? { label: match[1], text: match[2] } : null
}
