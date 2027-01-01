import PropTypes from 'prop-types'

// Stroke icons that inherit the current text colour. Decorative by default (aria-hidden); give the
// surrounding button or link an accessible name.
const paths = {
  search: <><circle cx='11' cy='11' r='7' /><path d='m20 20-3.5-3.5' /></>,
  heart: <path d='M12 20.5s-7.5-4.6-9.3-9.2C1.5 8 3.6 4.5 7.1 4.5c2 0 3.5 1.1 4.9 2.9 1.4-1.8 2.9-2.9 4.9-2.9 3.5 0 5.6 3.5 4.4 6.8-1.8 4.6-9.3 9.2-9.3 9.2Z' />,
  user: <><circle cx='12' cy='8' r='4' /><path d='M4 21c1.2-4 4.3-6 8-6s6.8 2 8 6' /></>,
  bag: <><path d='M5 8h14l-1.2 12.1a1 1 0 0 1-1 .9H7.2a1 1 0 0 1-1-.9L5 8Z' /><path d='M9 10V7a3 3 0 0 1 6 0v3' /></>,
  menu: <><path d='M4 7h16' /><path d='M4 12h16' /><path d='M4 17h16' /></>,
  close: <><path d='M6 6l12 12' /><path d='M18 6 6 18' /></>,
  chevronLeft: <path d='m15 5-7 7 7 7' />,
  chevronRight: <path d='m9 5 7 7-7 7' />,
  chevronDown: <path d='m5 9 7 7 7-7' />,
  arrowRight: <><path d='M5 12h14' /><path d='m13 6 6 6-6 6' /></>,
  saree: <><path d='M8 3.5c1 2 2.3 3 4 3s3-1 4-3l3.5 2L18 10l-1.5-.8L18 20.5H6L7.5 9.2 6 10 4.5 5.5 8 3.5Z' /><path d='M8 16.5c4 0 7-2.5 8.6-6.5' /></>,
  box: <><path d='M12 3 4 7v10l8 4 8-4V7l-8-4Z' /><path d='m4 7 8 4 8-4M12 11v10' /></>,
  home: <><path d='m3.5 11 8.5-7 8.5 7' /><path d='M6 9.5V20h12V9.5M10 20v-5.5h4V20' /></>,
  store: <><path d='M4.5 10v10h15V10' /><path d='M5 4h14l2 5a2.3 2.3 0 0 1-4.5.5 2.3 2.3 0 0 1-4.5 0 2.3 2.3 0 0 1-4.5 0A2.3 2.3 0 0 1 3 9l2-5Z' /><path d='M10 20v-5h4v5' /></>,
  headset: <><path d='M4.5 14v-2a7.5 7.5 0 0 1 15 0v2' /><path d='M4.5 13.5h3v5h-1.5a1.5 1.5 0 0 1-1.5-1.5v-3.5ZM19.5 13.5h-3v5H18a1.5 1.5 0 0 0 1.5-1.5v-3.5Z' /><path d='M18 18.5c0 1.7-1.5 2.5-4 2.5' /></>,
  flag: <path d='M6 21V4h12l-2.5 4L18 12H6' />,
  calendar: <><rect x='4' y='5.5' width='16' height='15' rx='2' /><path d='M4 10h16M8.5 3.5v4M15.5 3.5v4' /></>,
  alert: <><path d='M12 4 2.8 19.5h18.4L12 4Z' /><path d='M12 10v4.5M12 17v.1' /></>,
  care: <><path d='m3 7 2 12h14l2-12' /><path d='M3.5 10c1.4 1.3 2.8 1.3 4.2 0s2.9-1.3 4.3 0 2.9 1.3 4.3 0 2.8-1.3 4.2 0' /></>,
  scissors: <><circle cx='6' cy='6.5' r='2.5' /><circle cx='6' cy='17.5' r='2.5' /><path d='M8 8.2 20 18M8 15.8 20 6' /></>,
  eye: <><path d='M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z' /><circle cx='12' cy='12' r='2.8' /></>,
  share: <><path d='M12 15V3.5M8 7l4-3.5L16 7' /><path d='M7 11H5v9.5h14V11h-2' /></>,
  star: <path d='m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5Z' />,
  truck: <><path d='M3 6h11v10H3z' /><path d='M14 10h4l3 3v3h-7' /><circle cx='7' cy='17.5' r='1.8' /><circle cx='17' cy='17.5' r='1.8' /></>,
  card: <><rect x='2.5' y='5.5' width='19' height='13' rx='2' /><path d='M2.5 10h19' /><path d='M6.5 14.5h4' /></>,
  cash: <><rect x='2.5' y='6' width='19' height='12' rx='1.5' /><circle cx='12' cy='12' r='2.6' /><path d='M6 9.5v5M18 9.5v5' /></>,
  shield: <><path d='M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6L12 3Z' /><path d='m8.8 12 2.2 2.2 4.3-4.4' /></>,
  returns: <><path d='M4 9h12a4 4 0 0 1 0 8H8' /><path d='m7 5-3 4 3 4' /></>,
  chat: <path d='M4 5.5h16v10H9l-5 4v-14Z' />,
  sparkle: <><path d='M12 3v5M12 16v5M3 12h5M16 12h5' /><path d='m6.5 6.5 2.5 2.5M15 15l2.5 2.5M6.5 17.5 9 15M15 9l2.5-2.5' /></>,
  loom: <><path d='M5 3v18M19 3v18' /><path d='M5 7h14M5 12h14M5 17h14' /><path d='M9 3v18M14 3v18' strokeDasharray='2 2' /></>,
  mail: <><rect x='3' y='5.5' width='18' height='13' rx='1.5' /><path d='m4 7 8 6 8-6' /></>,
  phone: <path d='M6.6 3.5h3l1.5 4-2 1.3a11 11 0 0 0 5.1 5.1l1.3-2 4 1.5v3a2 2 0 0 1-2.2 2C10.4 17.8 6.2 13.6 5.6 6.7a2 2 0 0 1 1-3.2Z' />,
  stopwatch: <><circle cx='12' cy='13.5' r='7.5' /><path d='M12 9.5v4l2.5 1.8M9.5 3h5M12 3v3M18.5 6.5 20 8' /></>,
  bolt: <path d='M13.5 2.5 5 13.5h6l-1 8 8.5-11h-6l1-8Z' />,
  tag: <><path d='M3.5 12.3V4.5a1 1 0 0 1 1-1h7.8l8.2 8.2a1.4 1.4 0 0 1 0 2L13.7 20.5a1.4 1.4 0 0 1-2 0L3.5 12.3Z' /><circle cx='8' cy='8' r='1.4' /></>,
  clock: <><circle cx='12' cy='12' r='8.5' /><path d='M12 7.5V12l3 2' /></>,
  pin: <><path d='M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11Z' /><circle cx='12' cy='10' r='2.3' /></>,
  instagram: <><rect x='3.5' y='3.5' width='17' height='17' rx='4.5' /><circle cx='12' cy='12' r='4' /><circle cx='17.2' cy='6.8' r='.6' fill='currentColor' /></>,
  facebook: <path d='M14.5 8.5H17V5h-2.5C12 5 10.5 6.6 10.5 9v2H8v3.5h2.5V21H14v-6.5h2.6l.4-3.5h-3V9.3c0-.5.3-.8.5-.8Z' />,
  youtube: <><rect x='2.5' y='6' width='19' height='12' rx='3.5' /><path d='m10.5 9.5 4 2.5-4 2.5v-5Z' fill='currentColor' /></>,
  whatsapp: <><path d='M4 20l1.2-3.8A8 8 0 1 1 8 19l-4 1Z' /><path d='M9.5 9.2c.3 2 2.1 3.9 4 4.6l1.2-1.1 1.8.8c-.2 1-1 1.6-2 1.6-3 0-6.4-3.4-6.4-6.4 0-1 .6-1.8 1.6-2l.8 1.8-1 .7Z' /></>,
  link: <><path d='M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1' /><path d='M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1' /></>
}

const Icon = ({ name, size = 20, strokeWidth = 1.6, className = '', filled = false }) => (
  <svg
    className={`icon ${className}`.trim()}
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill={filled ? 'currentColor' : 'none'}
    stroke='currentColor'
    strokeWidth={strokeWidth}
    strokeLinecap='round'
    strokeLinejoin='round'
    aria-hidden='true'
    focusable='false'
  >
    {paths[name] || paths.sparkle}
  </svg>
)

Icon.propTypes = {
  name: PropTypes.oneOf(Object.keys(paths)).isRequired,
  size: PropTypes.number,
  strokeWidth: PropTypes.number,
  className: PropTypes.string,
  filled: PropTypes.bool
}

export default Icon
