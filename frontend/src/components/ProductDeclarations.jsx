import PropTypes from 'prop-types'

const MAKER_LABELS = { manufacturer: 'Manufactured by', packer: 'Packed by', marketer: 'Marketed by' }
const join = (...parts) => parts.filter(Boolean).join(', ')

// The details the law asks an online shop to state for each product, exactly as entered in the admin panel.
const ProductDeclarations = ({ product, support = {} }) => {
  const info = product.declarations || {}
  const imported = info.countryOfOrigin && info.countryOfOrigin.trim().toLowerCase() !== 'india'
  const rows = [
    ['Product', product.productType === 'saree' ? 'Saree' : product.category],
    ['MRP', Number.isFinite(product.mrp) && `₹${product.mrp.toLocaleString('en-IN', { maximumFractionDigits: 2 })} (inclusive of all taxes)`],
    ['Net quantity', info.netQuantity],
    ['Size', info.dimensions],
    [MAKER_LABELS[info.makerRole] || 'Maker', join(info.makerName, info.makerAddress)],
    ['Country of origin', info.countryOfOrigin],
    ['Imported by', imported && join(info.importerName, info.importerAddress)],
    ['Customer care', join(support.phone, support.email)]
  ].filter(([, value]) => value)
  if (!info.makerName && !Number.isFinite(product.mrp)) return null

  return (
    <section>
      <h3 className='info-box__label'>Product information</h3>
      <dl className='detail-rows'>
        {rows.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
    </section>
  )
}

ProductDeclarations.propTypes = {
  product: PropTypes.shape({
    productType: PropTypes.string,
    category: PropTypes.string,
    mrp: PropTypes.number,
    declarations: PropTypes.object
  }).isRequired,
  support: PropTypes.shape({ phone: PropTypes.string, email: PropTypes.string })
}

export default ProductDeclarations
