import { useId } from 'react'
import PropTypes from 'prop-types'

// Patna Saree Handloom mark: a draped saree pallu with a folded top, a maroon border carrying gold buttis
// down its edge and a zari hem that sweeps out at the foot. It carries its own colours (cream body,
// maroon border, gold detail), so it reads on light and dark surfaces alike.
// Decorative: the wordmark or brand name beside it carries the accessible text.
// The admin app has an identical copy (admin/src/components/BrandMark.jsx); keep the two in step.
const MAROON = '#7d1a2c'
const GOLD = '#d8b26a'
const CREAM = '#fbf1e2'

const BODY = 'M23 4.5C27.5 2 33 2.6 34.6 6.6C35.4 16 36.6 28 40.4 37.6C43.6 45.6 49 51.4 56.5 54.6C53 58 49.6 56.6 46 59C42.4 61.2 39 59.4 35 61.2C31 62.8 27 60.6 22.6 61.6C18.4 62.2 15 60.8 12 58.2C17 50 21 42 21 32C21 22.2 15.8 14.2 18.6 8.4C19.6 6.6 21.2 5.4 23 4.5Z'

const BrandMark = ({ size = 48, className = '' }) => {
  const clipId = `brand-mark-${useId().replace(/:/g, '')}`
  return (
    <svg className={`brand-mark ${className}`} width={size} height={size} viewBox='0 0 64 64'
      aria-hidden='true' focusable='false' xmlns='http://www.w3.org/2000/svg'>
      <defs><clipPath id={clipId}><path d={BODY} /></clipPath></defs>
      <path d={BODY} fill={CREAM} />
      <g clipPath={`url(#${clipId})`} fill='none'>
        {/* pleats */}
        <path d='M26.5 9C28.6 23 28 38 25.6 56M29.6 9C32 23 32.6 38 32.6 57M32.4 10C35.4 24 38 38 42 55M34.4 14C38 27 42.6 40 50 53'
          stroke={MAROON} strokeWidth='.85' opacity='.36' />
        {/* border with buttis */}
        <path d='M12 58C17 50 21 42 21 32C21 22 16 14 18.6 8.4C19.6 6.6 21.2 5.4 23 4.5' stroke={MAROON} strokeWidth='9' />
        <path d='M14.6 56.5C19.6 48.5 23.3 41.5 23.3 32C23.3 22.5 18.6 14.5 21.3 9.4'
          stroke={GOLD} strokeWidth='1.6' strokeLinecap='round' strokeDasharray='0 3.9' />
        {/* zari hem */}
        <path d='M60 55Q42 63.5 22 62.4C17 62.4 13 61 10 58' stroke={MAROON} strokeWidth='13' />
        <path d='M55 52.4Q42 58.6 22 58.2C17.6 58.2 15 57.3 13 55.6'
          stroke={GOLD} strokeWidth='1.6' strokeLinecap='round' strokeDasharray='0 3.6' />
        <path d='M52 49.8Q41 55.4 22 55C18.2 55 15.8 54.2 14.2 52.9' stroke={GOLD} strokeWidth='.8' />
      </g>
      {/* folded top */}
      <path d='M23 4.5C27.5 2 33 2.6 34.6 6.6C31.4 10.4 26.4 10 23 4.5Z' fill={MAROON} />
      <path d='M25.6 5.6C28.4 7.6 30.8 7.8 32.6 6.4' fill='none' stroke={GOLD} strokeWidth='.9'
        strokeLinecap='round' strokeDasharray='0 2.2' />
      <path d={BODY} fill='none' stroke={MAROON} strokeWidth='1.5' strokeLinejoin='round' />
    </svg>
  )
}

BrandMark.propTypes = {
  size: PropTypes.number,
  className: PropTypes.string
}

export default BrandMark
