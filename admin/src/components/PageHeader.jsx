import PropTypes from 'prop-types'

// The one heading used at the top of every admin page. Children are the page's main actions.
const PageHeader = ({ eyebrow, title, intro, children }) => (
  <header className='admin-page__header'>
    <div>
      <p className='admin-page__eyebrow'>{eyebrow}</p>
      <h1 className='admin-page__title'>{title}</h1>
      {intro && <p className='admin-page__intro'>{intro}</p>}
    </div>
    {children && <div className='admin-page__actions'>{children}</div>}
  </header>
)

PageHeader.propTypes = {
  eyebrow: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  intro: PropTypes.string,
  children: PropTypes.node
}

export default PageHeader
