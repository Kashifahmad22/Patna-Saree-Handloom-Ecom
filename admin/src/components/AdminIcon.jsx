import PropTypes from 'prop-types'

// Small stroke icon set for the admin shell. Decorative: always aria-hidden; buttons carry their own labels.
const PATHS = {
  dashboard: <><rect x='3' y='3' width='7' height='9' rx='1.5' /><rect x='14' y='3' width='7' height='5' rx='1.5' /><rect x='14' y='12' width='7' height='9' rx='1.5' /><rect x='3' y='16' width='7' height='5' rx='1.5' /></>,
  plus: <><path d='M12 5v14M5 12h14' /></>,
  box: <><path d='M21 8 12 3 3 8v8l9 5 9-5V8Z' /><path d='m3 8 9 5 9-5M12 13v8' /></>,
  orders: <><path d='M6 2h12l2 4v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6l2-4Z' /><path d='M4 6h16M9 11h6M9 15h6' /></>,
  alert: <><path d='M12 3 2 20h20L12 3Z' /><path d='M12 10v4M12 17h.01' /></>,
  tag: <><path d='M3.5 12.3V4.5a1 1 0 0 1 1-1h7.8l8.2 8.2a1.4 1.4 0 0 1 0 2L13.7 20.5a1.4 1.4 0 0 1-2 0L3.5 12.3Z' /><circle cx='8' cy='8' r='1.4' /></>,
  percent: <><path d='M19 5 5 19' /><circle cx='7.5' cy='7.5' r='2.5' /><circle cx='16.5' cy='16.5' r='2.5' /></>,
  star: <><path d='m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9L12 3Z' /></>,
  mail: <><rect x='3' y='5' width='18' height='14' rx='2' /><path d='m3 7 9 6 9-6' /></>,
  settings: <><circle cx='12' cy='12' r='3' /><path d='M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1' /></>,
  logout: <><path d='M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9' /></>,
  external: <><path d='M14 3h7v7M10 14 21 3M19 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5' /></>,
  menu: <><path d='M4 6h16M4 12h16M4 18h16' /></>,
  close: <><path d='M6 6l12 12M18 6 6 18' /></>,
  rupee: <><path d='M6 3h12M6 8h12M14 21 6 13h3a5 5 0 0 0 0-10' /></>,
  bag: <><path d='M6 7h12l1 14H5L6 7Z' /><path d='M9 7a3 3 0 0 1 6 0' /></>,
  users: <><circle cx='9' cy='8' r='4' /><path d='M2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 9M22 21a7 7 0 0 0-4-6.3' /></>,
  truck: <><path d='M2 6h12v10H2zM14 10h4l4 4v2h-8' /><circle cx='6' cy='18' r='2' /><circle cx='18' cy='18' r='2' /></>,
  check: <><path d='m5 12 5 5L20 7' /></>,
  circle: <><circle cx='12' cy='12' r='8' /></>,
  arrowRight: <><path d='M5 12h14M13 6l6 6-6 6' /></>,
  up: <><path d='m6 15 6-6 6 6' /></>,
  down: <><path d='m6 9 6 6 6-6' /></>,
  download: <><path d='M12 3v12M7 10l5 5 5-5M4 21h16' /></>,
  image: <><rect x='3' y='3' width='18' height='18' rx='2' /><circle cx='9' cy='9' r='2' /><path d='m21 15-5-5L5 21' /></>,
  camera: <><path d='M4 7h3.5L9 4.5h6L16.5 7H20a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z' /><circle cx='12' cy='13' r='4' /></>,
  home: <><path d='m3 11 9-8 9 8M5.5 9v12h13V9M10 21v-6h4v6' /></>,
  trash: <><path d='M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3' /></>
}

const AdminIcon = ({ name, size = 18, className = '' }) => (
  <svg className={`admin-icon ${className}`} width={size} height={size} viewBox='0 0 24 24' fill='none'
    stroke='currentColor' strokeWidth='1.8' strokeLinecap='round' strokeLinejoin='round' aria-hidden='true' focusable='false'>
    {PATHS[name] || PATHS.circle}
  </svg>
)

AdminIcon.propTypes = {
  name: PropTypes.string.isRequired,
  size: PropTypes.number,
  className: PropTypes.string
}

export default AdminIcon
