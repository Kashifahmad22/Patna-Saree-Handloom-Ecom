import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import PropTypes from 'prop-types'
import { toast } from 'react-toastify'
import { backendUrl } from '../config'
import AdminIcon from './AdminIcon'
import { productPhoto, savedPhoto, shrinkPhoto } from '../utils/shrinkPhoto'

const MAX_LABELS = 3
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

// One place to add photos and have them read. The first photos are sent to the AI for a draft as soon as they are
// added, unless that is switched off. The admin still checks and saves the draft.
const PhotoAutofill = ({ token, photos, productType, facts, typedText, available, startOn, onAdd, onDraft, children }) => {
  const [automatic, setAutomatic] = useState(startOn)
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
    const next = [...labels, ...files].slice(0, MAX_LABELS)
    setLabels(next)
    if (automatic && photos.length > 0) fill(photos, next)
  }

  const addPhotos = async event => {
    const chosen = Array.from(event.target.files || [])
    event.target.value = ''
    const files = await Promise.all(chosen.map(productPhoto))
    if (files.length === 0 || !onAdd(files)) return
    if (available && automatic && !hasNewPhotos) fill(files, labels)
  }

  // Saved photos of an existing product are addresses, new ones are files.
  const hasNewPhotos = photos.some(photo => photo instanceof File)
  const writeAgain = () => {
    if (typedText && !window.confirm('Replace the name and description with new text from the AI?')) return
    fill(photos, labels, { rewrite: true })
  }

  const fill = async (photoFiles, labelFiles, options) => {
    if (working) return
    const controller = new AbortController()
    controllerRef.current = controller
    setWorking(true)
    setMessage('')
    try {
      const form = new FormData()
      for (const file of [...photoFiles, ...labelFiles]) {
        form.append('images', await shrinkPhoto(typeof file === 'string' ? await savedPhoto(file) : file), 'photo.jpg')
      }
      form.append('labelCount', String(labelFiles.length))
      form.append('productType', productType)
      form.append('facts', JSON.stringify(facts))
      const { data } = await axios.post(`${backendUrl}/api/product/autofill`, form, { headers: { token }, signal: controller.signal })
      if (controller.signal.aborted) return
      if (!data.success) throw new Error(data.message)
      const count = onDraft(data.draft, options)
      setMessage(count === 0
        ? 'Nothing new to fill in. What you typed was not changed.'
        : `${count} ${count === 1 ? 'detail' : 'details'} filled in and highlighted below. Check each one: AI can be wrong.`)
    } catch (error) {
      if (axios.isCancel(error) || controller.signal.aborted) return
      setMessage(error.response?.data?.message || 'Could not fill in the details. Try again, or fill in the form by hand.')
    } finally {
      if (!controller.signal.aborted) setWorking(false)
    }
  }

  return (
    <div className='photo-autofill'>
      <div className='photo-drop'>
        <span className='admin-button admin-button--primary' aria-hidden='true'>Add photos</span>
        <span className='text-sm text-gray-600'><span className='photo-drop__mouse'>or drop them here. </span>JPG, PNG or WebP, up to 12 photos.</span>
        <input aria-label='Add product photos' type='file' accept={IMAGE_TYPES.join(',')} multiple onChange={addPhotos} />
      </div>
      <span className='photo-label photo-camera admin-button admin-button--ghost'>
        <AdminIcon name='camera' size={20} /><span aria-hidden='true'>Take a photo</span>
        <input aria-label='Take a photo' type='file' accept='image/*' capture='environment' onChange={addPhotos} />
      </span>
      {available ? (
        <>
          {children}
          <label className='flex items-start gap-2 text-sm'>
            <input type='checkbox' className='mt-1' checked={automatic} onChange={event => setAutomatic(event.target.checked)} />
            <span>Write the name, description and details with AI
              <span className='block text-gray-600'>Photos are sent to Google Gemini. Price, stock and GST are always yours to enter.</span>
            </span>
          </label>
          <div className='flex flex-wrap items-center gap-2'>
            {photos.length > 0 && (
              <button type='button' onClick={writeAgain} disabled={working} className='admin-button admin-button--ghost admin-button--small'>
                {working ? 'Reading photos…' : 'Write again'}
              </button>
            )}
            <span className='photo-label admin-button admin-button--ghost admin-button--small'>
              <span aria-hidden='true'>{labels.length > 0 ? `Label photos: ${labels.length}` : 'Add supplier label (optional)'}</span>
              <input aria-label='Supplier label photo (optional)' type='file' accept={IMAGE_TYPES.join(',')} multiple onChange={addLabels} disabled={working} />
            </span>
            {labels.length > 0 && (
              <button type='button' onClick={() => setLabels([])} disabled={working} className='admin-button admin-button--ghost admin-button--small'>Remove label photos</button>
            )}
            <span className='text-sm text-gray-600'>A label photo fills in fabric, maker and HSN. Customers never see it.</span>
          </div>
          <p role='status' className='text-sm font-medium'>{working ? 'Reading your photos. You can keep working on the form.' : message}</p>
        </>
      ) : <p className='text-sm text-gray-600'>AI can fill in the details from your photos once GEMINI_API_KEY is added in the server settings.</p>}
    </div>
  )
}

PhotoAutofill.propTypes = {
  token: PropTypes.string.isRequired,
  photos: PropTypes.arrayOf(PropTypes.oneOfType([PropTypes.instanceOf(File), PropTypes.string])).isRequired,
  productType: PropTypes.string.isRequired,
  facts: PropTypes.object.isRequired,
  typedText: PropTypes.bool.isRequired,
  available: PropTypes.bool.isRequired,
  startOn: PropTypes.bool.isRequired,
  onAdd: PropTypes.func.isRequired,
  onDraft: PropTypes.func.isRequired,
  children: PropTypes.node
}

export default PhotoAutofill
