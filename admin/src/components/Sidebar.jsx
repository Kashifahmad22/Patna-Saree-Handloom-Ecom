import { NavLink } from 'react-router-dom'
import PropTypes from 'prop-types'
import AdminIcon from './AdminIcon'
import BrandMark from './BrandMark'
import InstallApp from './InstallApp'
import { ADMIN_NAV } from '../utils/adminNav'

const Sidebar = ({ open = false, onClose = () => {} }) => (
  <>
    {open && <div className='admin-sidebar-backdrop' onClick={onClose} aria-hidden='true' />}
    <aside className={`admin-sidebar ${open ? 'is-open' : ''}`} aria-label='Admin navigation'>
      <div className='admin-sidebar__brand'>
        <BrandMark className='admin-sidebar__mark' />
        <span>
          <strong>PSH Sarees</strong>
          <small>Store admin</small>
        </span>
        <button type='button' className='admin-sidebar__close' onClick={onClose} aria-label='Close menu'>
          <AdminIcon name='close' />
        </button>
      </div>
      <nav className='admin-sidebar__nav'>
        {ADMIN_NAV.map(section => (
          <div key={section.group} className='admin-sidebar__group'>
            <p className='admin-sidebar__label'>{section.group}</p>
            {section.items.map(item => (
              <NavLink key={item.to} to={item.to} end={item.end} onClick={onClose}
                className={({ isActive }) => `admin-sidebar__link ${isActive ? 'is-active' : ''}`}>
                <AdminIcon name={item.icon} />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <InstallApp />
      <p className='admin-sidebar__foot'>Prices in ₹ · times in IST</p>
    </aside>
  </>
)

Sidebar.propTypes = {
  open: PropTypes.bool,
  onClose: PropTypes.func
}

export default Sidebar
