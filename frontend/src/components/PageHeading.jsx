import PropTypes from 'prop-types'

// The one page heading: every page except the homepage hero and the product details opens with this block.
const PageHeading = ({ eyebrow, title, intro, children }) => (
  <header className='page-heading'>
    {eyebrow && <p className='eyebrow'>{eyebrow}</p>}
    <h1>{title}</h1>
    {intro && <p className='page-heading__intro'>{intro}</p>}
    {children}
  </header>
)

PageHeading.propTypes = {
  eyebrow: PropTypes.string,
  title: PropTypes.string.isRequired,
  intro: PropTypes.node,
  children: PropTypes.node
}

export default PageHeading
