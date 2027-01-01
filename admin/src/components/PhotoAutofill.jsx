import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import PropTypes from 'prop-types'
import { toast } from 'react-toastify'
import { backendUrl } from '../config'
import { shrinkPhoto } from '../utils/shrinkPhoto'

const MAX_LABELS = 3
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

// Sends the new photos to the server, which asks the AI for a draft. The admin still checks and saves it.
const PhotoAutofill = ({ token, photos, productType, available, onDraft }) => {
  const [labels, setLabels] = useState([])
  const [working, setWorking] = useState(false)
  const [message, setMessage] = useState('')
  const controllerRef = useRef(null)
  useEffect(() => () => controllerRef.current?.abort(), [])

  const addLabels = event => {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (files.some(file => !IMAGE_TYPES.includes(file.type))) {
      toast.error('Use JPG, PNG, or WebP photos.')
      return
    }
    if (labels.length + files.length > MAX_LABELS) toast.error(`Up to ${MAX_LABELS} label photos can be read.`)
    setLabels([...labels, ...files].slice(0, MAX_LABELS))
  }

  const fill = async () => {
    if (working) return
    const controller = new AbortController()
    controllerRef.current = controller
    setWorking(true)
    setMessage('')
    try {
      const form = new FormData()
      for (const file of [...photos, ...labels]) form.append('images', await shrinkPhoto(file), 'photo.jpg')
      form.append('labelCount', String(labels.length))
      form.append('productType', productType)
      const { data } = await axios.post(`${backendUrl}/api/product/autofill`, form, { headers: { token }, signal: controller.signal })
      if (controller.signal.aborted) return
      if (!data.success) throw new Error(data.message)
      const count = onDraft(data.draft)
      setMessage(count === 0
        ? 'Nothing new to fill in. What you typed was not changed.'
        : `${count} ${count === 1 ? 'detail' : 'details'} filled in and highlighted below. Check each one: AI can be wrong.`)
    } catch (error) {
      if (axios.isCancel(error) || controller.signal.aborted) return
      toast.error(error.response?.data?.message || 'Could not fill in the details. Try again, or fill in the form by hand.')
    } finally {
      if (!controller.signal.aborted) setWorking(false)
    }
  }

  return (
    <div className='photo-autofill'>
      <div>
        <h3 className='font-medium'>Let AI draft the details</h3>
        <p className='text-sm text-gray-600'>
          {available
            ? 'It describes what it sees in your new photos. Photos are sent to Google Gemini. It never fills in price, stock or GST.'
            : 'Not set up yet. Add GEMINI_API_KEY in the server settings to use this.'}
        </p>
      </div>
      {available && (
        <>
          <label className='grid gap-1 text-sm'>Supplier label photo (optional)
            <input type='file' accept={IMAGE_TYPES.join(',')} multiple onChange={addLabels} disabled={working} className='w-full min-w-0' />
            <span className='text-gray-600'>Fabric, maker and HSN code are filled in only when they are printed here. Label photos are not saved or shown to customers.</span>
          </label>
          {labels.length > 0 && (
            <p className='flex flex-wrap items-center gap-2 text-sm'>
              {labels.length} label {labels.length === 1 ? 'photo' : 'photos'} added
              <button type='button' onClick={() => setLabels([])} disabled={working} className='admin-button admin-button--ghost admin-button--small'>Remove label photos</button>
            </p>
          )}
          <button type='button' onClick={fill} disabled={working || photos.length === 0} className='admin-button admin-button--primary w-fit'>
            {working ? 'Reading photos…' : 'Fill from photos'}
          </button>
          {photos.length === 0 && <p className='text-sm text-gray-600'>Add new product photos first.</p>}
          <p role='status' className='text-sm'>{message}</p>
        </>
      )}
    </div>
  )
}

PhotoAutofill.propTypes = {
  token: PropTypes.string.isRequired,
  photos: PropTypes.arrayOf(PropTypes.instanceOf(File)).isRequired,
  productType: PropTypes.string.isRequired,
  available: PropTypes.bool.isRequired,
  onDraft: PropTypes.func.isRequired
}

export default PhotoAutofill
