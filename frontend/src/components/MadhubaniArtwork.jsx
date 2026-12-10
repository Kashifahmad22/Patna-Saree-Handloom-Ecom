import PropTypes from 'prop-types'

// A Madhubani (Mithila) frieze in the kachni line style: a lotus-sun at the centre, a pair of fish (an auspicious
// wedding motif), peacocks with eyed tail feathers and lotus plants, framed by the traditional sawtooth border.
// The left half is drawn once and mirrored, so the composition stays symmetrical, as Madhubani panels are.
const WIDTH = 1200
const GOLD_FILL = '#f4e3c3'
const BLUSH_FILL = '#fbe2ea'
const WINE = '#b0144f'

const sawtooth = (top, bottom, step = 16) => {
  let d = ''
  for (let x = 0; x < WIDTH; x += step) d += `M${x} ${bottom}L${x + step / 2} ${top}L${x + step} ${bottom}`
  return d
}

const Fish = ({ x, y }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d='M-46 0C-24-26 26-30 58 0C26 30-24 26-46 0Z' fill={BLUSH_FILL} />
    <path d='M-46 0L-68-20Q-58 0-68 20Z' fill={GOLD_FILL} />
    <path d='M-62-12L-52-2M-62 12L-52 2' />
    <path d='M30-17Q21 0 30 17' />
    <path d='M-4-21Q8-36 22-25M-4 21Q8 36 22 25' />
    {[-30, -15, 0, 15].map(cx => <path key={cx} d={`M${cx - 6}-6q6-8 12 0M${cx - 6} 8q6-8 12 0`} />)}
    <circle cx='41' cy='-4' r='4.5' fill='#fff' />
    <circle cx='42' cy='-4' r='1.8' fill={WINE} stroke='none' />
  </g>
)

Fish.propTypes = { x: PropTypes.number.isRequired, y: PropTypes.number.isRequired }

const TAIL_FEATHERS = [[-112, -16, -58, -6], [-124, 12, -66, 12], [-120, 42, -64, 34], [-100, 66, -54, 52]]

const Peacock = ({ x, y }) => (
  <g transform={`translate(${x} ${y})`}>
    {TAIL_FEATHERS.map(([ex, ey, mx, my]) => (
      <g key={ex + ey}>
        <path d={`M-16 26Q${mx} ${my} ${ex} ${ey}`} />
        <path d={`M${(mx + ex) / 2 - 6} ${(my + ey) / 2 - 6}l-8-6M${(mx + ex) / 2 - 2} ${(my + ey) / 2 + 6}l-6 8`} />
        <circle cx={ex} cy={ey} r='7' fill={GOLD_FILL} />
        <circle cx={ex} cy={ey} r='3' fill={WINE} stroke='none' />
      </g>
    ))}
    <path d='M-20 30C-24 6-6-6 8-10C14-22 12-40 18-50C22-58 32-58 34-50C36-44 30-42 28-36C24-26 30-12 34 2C40 22 20 40-20 30Z' fill={BLUSH_FILL} />
    <path d='M-8 8C2 0 14 6 18 20M-10 18C0 12 10 16 14 26M0 4l4 8M8 6l4 9' />
    <path d='M34-52L45-48L34-45' fill={GOLD_FILL} />
    <circle cx='28' cy='-51' r='1.8' fill={WINE} stroke='none' />
    <path d='M25-57L19-70M27-58L27-73M29-57L35-70' />
    <circle cx='19' cy='-71' r='2.2' fill={WINE} stroke='none' />
    <circle cx='27' cy='-75' r='2.2' fill={WINE} stroke='none' />
    <circle cx='35' cy='-71' r='2.2' fill={WINE} stroke='none' />
    <path d='M-2 34L-4 58M10 34L12 58M-12 58h12M4 58h14' />
  </g>
)

Peacock.propTypes = { x: PropTypes.number.isRequired, y: PropTypes.number.isRequired }

const LotusPlant = ({ x, y }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d='M0 58C-4 30 4 0 0-34' />
    <path d='M0 34C-20 22-34 28-42 40C-26 46-10 42 0 34Z' fill={GOLD_FILL} />
    <path d='M0 34C20 22 34 28 42 40C26 46 10 42 0 34Z' fill={GOLD_FILL} />
    <path d='M0 34L-30 40M0 34L30 40' />
    <path d='M0 6C-16-2-26 4-30 14C-18 18-8 14 0 6Z' fill={BLUSH_FILL} />
    <path d='M0 6C16-2 26 4 30 14C18 18 8 14 0 6Z' fill={BLUSH_FILL} />
    <path d='M0-34C-16-46-12-66 0-78C12-66 16-46 0-34Z' fill={BLUSH_FILL} />
    <path d='M0-34C-26-38-30-54-24-62C-12-58-4-48 0-34ZM0-34C26-38 30-54 24-62C12-58 4-48 0-34Z' fill={GOLD_FILL} />
    <path d='M0-40V-70M-5-44Q0-56 5-44' />
    <circle cx='0' cy='-84' r='2.4' fill={WINE} stroke='none' />
  </g>
)

LotusPlant.propTypes = { x: PropTypes.number.isRequired, y: PropTypes.number.isRequired }

const PETALS = Array.from({ length: 16 }, (_, index) => index * 22.5)
const RING_DOTS = Array.from({ length: 24 }, (_, index) => index * 15)
const INNER_PETALS = Array.from({ length: 8 }, (_, index) => index * 45)

const LotusSun = ({ x, y }) => (
  <g transform={`translate(${x} ${y})`}>
    {PETALS.map((angle, index) => (
      <path key={angle} transform={`rotate(${angle})`} d='M0-42C9-52 9-60 0-68C-9-60-9-52 0-42Z'
        fill={index % 2 ? BLUSH_FILL : GOLD_FILL} />
    ))}
    <circle r='40' fill='#fff' />
    {RING_DOTS.map(angle => (
      <circle key={angle} transform={`rotate(${angle})`} cx='0' cy='-35' r='1.6' fill='currentColor' stroke='none' />
    ))}
    <circle r='29' fill={BLUSH_FILL} />
    {INNER_PETALS.map(angle => (
      <path key={angle} transform={`rotate(${angle})`} d='M0-8C6-14 6-20 0-26C-6-20-6-14 0-8Z' fill='#fff' stroke={WINE} />
    ))}
    <circle r='7' fill={WINE} stroke='none' />
    <circle r='2.6' fill={GOLD_FILL} stroke='none' />
  </g>
)

LotusSun.propTypes = { x: PropTypes.number.isRequired, y: PropTypes.number.isRequired }

const HalfFrieze = () => (
  <>
    <LotusPlant x={84} y={100} />
    <Peacock x={290} y={100} />
    <Fish x={452} y={100} />
    {[[176, 46], [190, 152], [372, 40], [386, 156], [520, 50], [522, 150]].map(([cx, cy]) => (
      <g key={cx + cy} transform={`translate(${cx} ${cy})`}>
        <circle r='3' fill={WINE} stroke='none' />
        <path d='M-9 0h-5M9 0h5M0-9v-5M0 9v5' />
      </g>
    ))}
  </>
)

const MadhubaniArtwork = ({ variant }) => (
  <svg
    className={`madhubani-art madhubani-art--${variant}`}
    viewBox={`0 0 ${WIDTH} 200`}
    preserveAspectRatio='xMidYMid slice'
    aria-hidden='true'
    focusable='false'
  >
    <g className='madhubani-art__frame' fill='none' stroke='currentColor' strokeWidth='1.4' strokeLinejoin='round'>
      <path d={`M0 6H${WIDTH}M0 24H${WIDTH}M0 176H${WIDTH}M0 194H${WIDTH}`} />
      <path d={sawtooth(6, 24)} />
      <path d={sawtooth(176, 194)} />
    </g>
    <g className='madhubani-art__motifs' stroke='currentColor' strokeWidth='1.8' strokeLinecap='round' strokeLinejoin='round' fill='none'>
      <HalfFrieze />
      <g transform={`translate(${WIDTH} 0) scale(-1 1)`}><HalfFrieze /></g>
      <LotusSun x={WIDTH / 2} y={100} />
    </g>
  </svg>
)

MadhubaniArtwork.propTypes = {
  variant: PropTypes.oneOf(['hero', 'footer']).isRequired
}

export default MadhubaniArtwork
