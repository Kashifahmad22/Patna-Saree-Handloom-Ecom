import { useId, useState } from 'react'
import PropTypes from 'prop-types'
import Icon from './Icons'
import InfoBox from './InfoBox'
import ProductDeclarations from './ProductDeclarations'

const LABELS = {
  fabric: 'Fabric',
  colour: 'Colour',
  composition: 'Composition',
  variety: 'Fabric variety',
  weavingTechnique: 'Weaving technique',
  printTechnique: 'Print technique',
  decorativeWork: 'Decorative work',
  pattern: 'Pattern',
  border: 'Border',
  pallu: 'Pallu',
  zariType: 'Zari type',
  designStyle: 'Design style',
  occasion: 'Occasion',
  sareeLength: 'Length',
  texture: 'Texture',
  fabricFinish: 'Fabric finish',
  fabricFeel: 'Fabric feel',
  weightCategory: 'Weight',
  opacity: 'Transparency',
  drape: 'Drape',
  seasonalSuitability: 'Seasonal suitability',
  origin: 'Origin'
}
const BLOUSE_LABELS = {
  blouseFabric: 'Fabric',
  blouseColour: 'Colour',
  blousePattern: 'Pattern',
  blouseLength: 'Length',
  blousePieceType: 'Type',
  blouseStitching: 'Stitching'
}
const LONG_DESCRIPTION = 220
const clean = value => (typeof value === 'string' ? value.trim() : '')
const rows = (details, labels) => Object.entries(labels).map(([key, label]) => [label, clean(details[key])]).filter(([, value]) => value)

const Tiles = ({ title, items }) => items.length > 0 && (
  <section>
    <h3 className='info-box__label'>{title}</h3>
    <dl className='detail-tiles'>
      {items.map(([label, value]) => (
        <div key={`${label}-${value}`} className={value.length > 34 ? 'detail-tiles__wide' : undefined}><dt>{label}</dt><dd>{value}</dd></div>
      ))}
    </dl>
  </section>
)
Tiles.propTypes = { title: PropTypes.string.isRequired, items: PropTypes.array.isRequired }

const About = ({ title, description }) => {
  const id = useId()
  const [expanded, setExpanded] = useState(false)
  const long = description.length > LONG_DESCRIPTION
  return (
    <section className='info-box__about'>
      <h3 className='info-box__label'>{title}</h3>
      <p id={id} className={long && !expanded ? 'is-clamped' : undefined}>{description}</p>
      {long && (
        <button type='button' className='info-box__more' aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Read less' : 'Read more'}
        </button>
      )}
    </section>
  )
}
About.propTypes = { title: PropTypes.string.isRequired, description: PropTypes.string.isRequired }

const ProductDetailsBox = ({ product, sku = '', support }) => {
  const details = product.details || {}
  const kind = product.productType === 'saree' ? 'Saree' : 'Product'
  const extra = (details.specifications || []).map(spec => [clean(spec.label), clean(spec.value)]).filter(([label, value]) => label && value)
  const work = clean(details.decorativeWork) || clean(details.printTechnique) || clean(details.weavingTechnique) || clean(details.pattern)
  const summary = [clean(details.fabric), work, clean(details.sareeLength)].filter(value => value && value.length <= 28).join(' · ')
  const notes = [
    ['bag', clean(details.whatsIncluded)],
    typeof details.blousePieceIncluded === 'boolean' && ['scissors', `Blouse piece ${details.blousePieceIncluded ? 'included' : 'not included'}`],
    ['care', clean(details.careInstructions)],
    ['eye', 'Colours can look slightly different on each screen and in different light.']
  ].filter(note => note && note[1])

  return (
    <InfoBox icon='saree' title='Product details' summary={summary} open>
      <Tiles title={kind} items={[...rows(details, LABELS), ...extra]} />
      {details.blousePieceIncluded === true && <Tiles title='Blouse' items={rows(details, BLOUSE_LABELS)} />}
      <section>
        <h3 className='info-box__label'>Good to know</h3>
        <ul className='info-list'>
          {notes.map(([icon, note]) => <li key={icon}><Icon name={icon} size={18} /><span className='whitespace-pre-line'>{note}</span></li>)}
        </ul>
        {sku && <p className='info-box__note'>SKU: {sku}</p>}
      </section>
      <ProductDeclarations product={product} support={support} />
      {clean(product.description) && <About title={`About this ${kind.toLowerCase()}`} description={clean(product.description)} />}
    </InfoBox>
  )
}

ProductDetailsBox.propTypes = {
  product: PropTypes.shape({
    productType: PropTypes.string,
    description: PropTypes.string,
    details: PropTypes.object
  }).isRequired,
  sku: PropTypes.string,
  support: PropTypes.object
}

export default ProductDetailsBox
