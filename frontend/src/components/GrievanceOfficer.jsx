import PropTypes from 'prop-types'

// The person named in Storefront Settings who handles complaints; nothing is shown until someone is named.
const GrievanceOfficer = ({ officer }) => {
  if (!officer?.name) return null
  return (
    <>
      <strong>{officer.name}</strong>{officer.designation && `, ${officer.designation}`}
      {officer.phone && <> · <a href={`tel:${officer.phone.replace(/[\s()-]/g, '')}`}>{officer.phone}</a></>}
      {officer.email && <> · <a href={`mailto:${officer.email}`}>{officer.email}</a></>}
    </>
  )
}

GrievanceOfficer.propTypes = {
  officer: PropTypes.shape({
    name: PropTypes.string, designation: PropTypes.string, phone: PropTypes.string, email: PropTypes.string
  })
}

export default GrievanceOfficer
