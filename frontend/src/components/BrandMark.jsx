import PropTypes from 'prop-types'

// PSH monogram: serif letters in a fine gold frame with diamond corners, and a short zari-style rule
// beneath, echoing a saree border. The background is transparent and the letters use currentColor, so
// the mark takes the colour of the brand name beside it and sits naturally on any header or footer.
// Decorative: the brand name carries the accessible text.
// The admin app has an identical copy (admin/src/components/BrandMark.jsx); keep the two in step.
const GOLD = '#b8893a'

const BrandMark = ({ size = 48, className = '' }) => (
  <svg className={`brand-mark ${className}`} width={size} height={size} viewBox='0 0 64 64'
    aria-hidden='true' focusable='false' xmlns='http://www.w3.org/2000/svg'>
    <rect x='3' y='3' width='58' height='58' fill='none' stroke={GOLD} strokeWidth='1.75' />
    <g fill={GOLD}>
      <path d='M3 .2 5.8 3 3 5.8 .2 3Z' />
      <path d='M61 .2 63.8 3 61 5.8 58.2 3Z' />
      <path d='M3 58.2 5.8 61 3 63.8 .2 61Z' />
      <path d='M61 58.2 63.8 61 61 63.8 58.2 61Z' />
    </g>
    <text x='32' y='36.5' textAnchor='middle' fill='currentColor'
      style={{ fontFamily: "'Playfair Display', Georgia, 'Times New Roman', serif", fontSize: 22.5, fontWeight: 700, letterSpacing: '0' }}>PSH</text>
    <path d='M18 45.5h10.5M35.5 45.5H46' stroke={GOLD} strokeWidth='1.4' strokeLinecap='round' />
    <path d='M32 42.6 34.9 45.5 32 48.4 29.1 45.5Z' fill='#b0144f' />
  </svg>
)

BrandMark.propTypes = {
  size: PropTypes.number,
  className: PropTypes.string
}

export default BrandMark
