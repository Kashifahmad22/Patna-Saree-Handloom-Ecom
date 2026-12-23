import PropTypes from 'prop-types'
import { useLocation } from 'react-router-dom'
import { confirmLeave } from '../utils/unsavedChanges'
import AdminIcon from './AdminIcon'
import { ADMIN_NAV } from '../utils/adminNav'

const STORE_URL = import.meta.env.VITE_STORE_URL || ''

const pageTitle = pathname => {
  for (const section of ADMIN_NAV) {
    for (const item of section.items) {
      if (item.to === '/' ? pathname === '/' : pathname.startsWith(item.to)) return item.label
    }
  }
  return 'Admin'
}

const Navbar = ({ setToken, onMenu = () => {} }) => {
  const { pathname } = useLocation()
  return (
    <header className='admin-topbar'>
      <button type='button' className='admin-topbar__menu' onClick={onMenu} aria-label='Open menu'>
        <AdminIcon name='menu' size={20} />
      </button>
      <p className='admin-topbar__title'>{pageTitle(pathname)}</p>
      <div className='admin-topbar__actions'>
        {STORE_URL && (
          <a className='admin-button admin-button--ghost' href={STORE_URL} target='_blank' rel='noreferrer'>
            <AdminIcon name='external' size={16} /> <span className='hidden sm:inline'>View store</span>
          </a>
        )}
        <button type='button' className='admin-button admin-button--ghost'
          onClick={() => { if (confirmLeave()) setToken('') }}>
          <AdminIcon name='logout' size={16} /> <span>Logout</span>
        </button>
      </div>
    </header>
  )
}

export default Navbar

Navbar.propTypes = {
  setToken: PropTypes.func.isRequired,
  onMenu: PropTypes.func
}
