import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import PropTypes from 'prop-types'
import { toast } from 'react-toastify'
import { backendUrl } from '../config'
import PageHeader from '../components/PageHeader'
import AdminIcon from '../components/AdminIcon'

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_BYTES = 8 * 1024 * 1024

const ProductPoster = ({ token }) => {
  const [poster, setPoster] = useState(null)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setError('')
    try {
      const { data } = await axios.get(`${backendUrl}/api/storefront/admin`, { headers: { token } })
      setPoster(data.settings.productPoster || null)
      setLoaded(true)
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load the poster.')
    }
  }, [token])
  useEffect(() => { load() }, [load])

  const send = async (method, body, message) => {
    setBusy(true)
    try {
      const { data } = await axios({ method, url: `${backendUrl}/api/storefront/admin/poster`, data: body, headers: { token } })
      setPoster(data.productPoster)
      toast.success(message)
    } catch (err) {
      toast.error(err.response?.data?.message || 'The poster was not changed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const choose = event => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!IMAGE_TYPES.includes(file.type)) { toast.error('Use a JPG, PNG or WebP image.'); return }
    if (file.size > MAX_BYTES) { toast.error('The image must be 8 MB or smaller.'); return }
    const form = new FormData()
    form.append('images', file)
    send('put', form, 'Poster is now on every product page.')
  }

  const remove = () => {
    if (window.confirm('Remove the poster from every product page?')) send('delete', undefined, 'Poster removed.')
  }

  return (
    <div className='admin-page'>
      <PageHeader eyebrow='Marketing' title='Product poster'
        intro='One image shown on every product page, below the delivery check. Use it for a season or a sale. With no image, nothing is shown there.' />
      <section className='admin-card'>
        <div className='admin-card__header'><h2>{poster ? 'Showing now' : 'Poster image'}</h2></div>
        {error && <p role='alert'>{error} <button type='button' className='admin-button admin-button--ghost admin-button--small' onClick={load}>Try again</button></p>}
        {!error && !loaded && <p className='admin-empty'>Loading…</p>}
        {loaded && (
          <div className='poster-editor'>
            {poster
              ? <img src={poster.imageUrl} width={poster.width} height={poster.height} alt='Current product poster' />
              : <p className='admin-empty poster-editor__empty'><AdminIcon name='image' size={28} />No poster. Product pages show nothing here.</p>}
            <p className='text-sm text-gray-600'>
              Best size: 1200 × 400 pixels (three times as wide as it is tall). The whole image is shown and the website adds no text, so put any words, such as the sale name, in the image itself. JPG, PNG or WebP, up to 8 MB. Customers who tap it go to all products.
            </p>
            <div className='poster-editor__actions'>
              <label className={`admin-button admin-button--primary ${busy ? 'is-disabled' : ''}`}>
                {busy ? 'Saving…' : poster ? 'Change image' : 'Upload image'}
                <input type='file' className='sr-only' accept={IMAGE_TYPES.join(',')} disabled={busy} onChange={choose} />
              </label>
              {poster && <button type='button' className='admin-button admin-button--danger' disabled={busy} onClick={remove}>Remove poster</button>}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

ProductPoster.propTypes = { token: PropTypes.string.isRequired }

export default ProductPoster
