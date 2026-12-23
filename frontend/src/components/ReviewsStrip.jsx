import { useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import axios from 'axios'
import { SectionHeading, ScrollRail } from './ProductRail'
import ReviewCard from './ReviewCard'

// Shows the newest approved customer reviews exactly as moderated. Nothing renders until real reviews exist.
const ReviewsStrip = ({ backendUrl }) => {
  const [reviews, setReviews] = useState([])

  useEffect(() => {
    if (!backendUrl) return undefined
    let cancelled = false
    axios.get(`${backendUrl}/api/review/recent`, { params: { limit: 8 } })
      .then(response => { if (!cancelled && response.data.success) setReviews(response.data.reviews || []) })
      .catch(() => { /* the strip is optional; product pages still show reviews */ })
    return () => { cancelled = true }
  }, [backendUrl])

  if (reviews.length === 0) return null

  return (
    <section className='shop-section' aria-labelledby='home-reviews-heading'>
      <SectionHeading id='home-reviews-heading' title='Reviews &' highlight='Ratings' eyebrow='From our customers' />
      <ScrollRail label='Customer reviews' className='scroll-rail--reviews'>
        {reviews.map(review => (
          <ReviewCard key={review._id} review={review} clamp />
        ))}
      </ScrollRail>
    </section>
  )
}

ReviewsStrip.propTypes = { backendUrl: PropTypes.string }

export default ReviewsStrip
