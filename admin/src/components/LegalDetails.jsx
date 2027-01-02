import PropTypes from 'prop-types'
import AssistField, { FieldMark } from './AssistField'
import { GST_RATES, MAKER_ROLE_LABELS, isImported } from '../utils/declarations'

// The maker, size and tax details that the law asks for before a product can be published.
const LegalDetails = ({ declarations, marks, assist, onChange, onSupplier }) => (
  <section className='admin-card grid gap-3'>
    <h2 className='font-medium'>Legal details</h2>
    <p className='text-sm text-gray-600'>
      Needed by law before a product can be published. Copy them from the label or ask your supplier. Ask your CA for the
      HSN code and GST rate.
    </p>
    {assist.suppliers.length > 0 && (
      <label className='grid w-full max-w-[800px] gap-1'>Use a saved supplier
        <select value='' onChange={event => onSupplier(event.target.value)} className='w-full min-w-0 px-3 py-2'>
          <option value=''>Choose a supplier from your earlier products</option>
          {assist.suppliers.map((supplier, index) => (
            <option key={`${supplier.makerName}|${supplier.makerAddress}`} value={index}>{supplier.makerName}, {supplier.makerAddress}</option>
          ))}
        </select>
        <span className='text-sm text-gray-600'>Size, HSN code and GST rate are filled only if blank. Check that they are right for this fabric.</span>
      </label>
    )}
    <div className='grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-[800px]'>
      <label className='grid min-w-0 content-start gap-1'>
        <span className='flex flex-wrap items-center gap-2'>The name below is the<FieldMark mark={marks['declarations.makerRole']} /></span>
        <select value={declarations.makerRole} onChange={event => onChange('makerRole', event.target.value)} className='px-3 py-2 w-full min-w-0'>
          <option value=''>Choose one</option>
          {Object.entries(MAKER_ROLE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      {[
        ['makerName', 'Name', 160, ''],
        ['makerAddress', 'Full address with PIN code', 300, ''],
        ['netQuantity', 'Net quantity', 80, 'For example: 1 saree with blouse piece'],
        ['dimensions', 'Size in cm or metres', 120, 'For example: 5.5 m x 1.1 m'],
        ['countryOfOrigin', 'Country of origin', 60, 'India'],
        ...(isImported(declarations) ? [
          ['importerName', 'Importer name', 160, ''],
          ['importerAddress', 'Importer address', 300, '']
        ] : []),
        ['hsnCode', 'HSN code', 8, '4, 6 or 8 digits']
      ].map(([field, label, max, placeholder]) => (
        <AssistField key={field} label={label} value={declarations[field]} mark={marks[`declarations.${field}`]}
          suggestions={assist.suggestions[field]} maxLength={max} placeholder={placeholder}
          onChange={value => onChange(field, value)} />
      ))}
      <label className='grid min-w-0 content-start gap-1'>
        <span className='flex flex-wrap items-center gap-2'>GST rate (already inside your price)<FieldMark mark={marks['declarations.gstRatePercent']} /></span>
        <select value={declarations.gstRatePercent ?? ''} onChange={event => onChange('gstRatePercent', event.target.value)} className='px-3 py-2 w-full min-w-0'>
          <option value=''>Choose one</option>
          {GST_RATES.map(rate => <option key={rate} value={rate}>{rate}%</option>)}
        </select>
      </label>
    </div>
  </section>
)

LegalDetails.propTypes = {
  declarations: PropTypes.object.isRequired,
  marks: PropTypes.object.isRequired,
  assist: PropTypes.shape({ suggestions: PropTypes.object, suppliers: PropTypes.array }).isRequired,
  onChange: PropTypes.func.isRequired,
  onSupplier: PropTypes.func.isRequired
}

export default LegalDetails
