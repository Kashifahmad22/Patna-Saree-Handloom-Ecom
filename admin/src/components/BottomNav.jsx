import { NavLink, useLocation } from 'react-router-dom'
import PropTypes from 'prop-types'
import AdminIcon from './AdminIcon'

const LINKS = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/orders', label: 'Orders', icon: 'orders' },
  { to: '/add', label: 'Add', icon: 'plus', main: true },
  { to: '/list', label: 'Products', icon: 'box' }
]

// The phone's main menu. The product form has its own buttons in this place.
const BottomNav = ({ onMenu }) => {
  const { pathname } = useLocation()
  if (pathname === '/add') return null
  return (
    <nav className='bottom-nav' aria-label='Main'>
      {LINKS.map(({ to, label, icon, end, main }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => `${isActive ? 'is-active' : ''} ${main ? 'bottom-nav__main' : ''}`}>
          <AdminIcon name={icon} size={22} /><span>{label}</span>
        </NavLink>
      ))}
      <button type='button' onClick={onMenu}><AdminIcon name='menu' size={22} /><span>More</span></button>
    </nav>
  )
}

BottomNav.propTypes = { onMenu: PropTypes.func.isRequired }

export default BottomNav
