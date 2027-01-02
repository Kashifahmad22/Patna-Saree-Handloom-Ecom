import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import PropTypes from 'prop-types'
import { backendUrl } from '../config'
import { MAX_RAW, SCENES, SETS, suggestSet } from '../utils/studioPhotos'
import { productPhoto, shrinkPhoto } from '../utils/shrinkPhoto'

const MAX_NOTE = 300

// A failed picture arrives as a file too, so its message has to be read from it.
const messageFrom = async error => {
  try {
    return JSON.parse(await error.response.data.text()).message
  } catch {
    return error.response?.status === 413 ? 'These photos are too large.' : 'The picture could not be made. Check your connection and try again.'
  }
}

// Turns the raw photos into finished shop pictures in the house style. Each picture is asked for separately, so the
// ones that are ready stay when another fails.
const StudioPhotos = ({ token, photos, productType, colour, finished, onFinished, onBusy }) => {
  const [chosen, setChosen] = useState(() => SCENES.filter(scene => scene.start).map(scene => scene.id))
  const [pickedSet, setPickedSet] = useState('')
  const [keepReal, setKeepReal] = useState(true)
  const [note, setNote] = useState('')
  const [jobs, setJobs] = useState({})
  const controllerRef = useRef(null)
  useEffect(() => {
    controllerRef.current = new AbortController()
    return () => controllerRef.current.abort()
  }, [])

  const suggested = suggestSet(colour)
  const set = pickedSet || suggested
  const working = Object.values(jobs).some(job => job === 'working')
  const setJob = (scene, value) => setJobs(current => ({ ...current, [scene]: value }))
  const todo = chosen.filter(scene => !finished.includes(scene))

  const make = async scenes => {
    if (working || scenes.length === 0) return
    const { signal } = controllerRef.current
    const used = photos
    setJobs(Object.fromEntries(scenes.map(scene => [scene, 'working'])))
    onBusy(true)
    try {
      const sent = await Promise.all(used.map(file => shrinkPhoto(file)))
      await Promise.all(scenes.map(async scene => {
        try {
          const form = new FormData()
          sent.forEach(blob => form.append('images', blob, 'photo.jpg'))
          form.append('scene', scene)
          form.append('set', set)
          form.append('productType', productType)
          form.append('note', note)
          const { data } = await axios.post(`${backendUrl}/api/product/studio-photo`, form, { headers: { token }, responseType: 'blob', signal })
          const file = await productPhoto(new File([data], `${scene}.${data.type.split('/')[1]}`, { type: data.type }))
          if (signal.aborted) return
          onFinished({ scene, file, used, keepReal })
          setJob(scene, 'done')
        } catch (error) {
          if (!signal.aborted) setJob(scene, await messageFrom(error))
        }
      }))
    } catch {
      if (!signal.aborted) setJobs(Object.fromEntries(scenes.map(scene => [scene, 'One of your photos could not be read. Remove it and try again.'])))
    } finally {
      if (!signal.aborted) onBusy(false)
    }
  }

  const problems = SCENES.filter(scene => jobs[scene.id] && !['working', 'done'].includes(jobs[scene.id]))
  return (
    <section className='studio-photos' aria-labelledby='studio-photos-title'>
      <h3 id='studio-photos-title'>Make shop photos with AI</h3>
      <p className='text-sm text-gray-600'>
        Turns your {photos.length === 1 ? 'photo' : `${photos.length} photos`} into finished PSH catalogue pictures, with the same light and model every time.
        Best with 5 to {MAX_RAW} clear photos: full saree, border, pallu, blouse piece and one close-up. Google charges about ₹7 a picture.
      </p>
      <fieldset className='studio-photos__scenes' disabled={working}>
        <legend className='sr-only'>Pictures to make</legend>
        {SCENES.map(({ id, label }) => {
          const ready = finished.includes(id)
          return (
            <div key={id} className='studio-photos__scene'>
              <label>
                <input type='checkbox' checked={ready || chosen.includes(id)} disabled={ready}
                  onChange={event => setChosen(event.target.checked ? [...chosen, id] : chosen.filter(item => item !== id))} />
                {label}
              </label>
              {jobs[id] === 'working' && <span>Making…</span>}
              {ready && !working && (
                <button type='button' className='admin-button admin-button--ghost admin-button--small' aria-label={`Make again: ${label}`} onClick={() => make([id])}>Make again</button>
              )}
            </div>
          )
        })}
      </fieldset>
      <label className='grid gap-1 text-sm'>Background
        <select value={set} onChange={event => setPickedSet(event.target.value)} disabled={working} className='w-full min-w-0 px-3 py-2'>
          {SETS.map(({ id, label }) => <option key={id} value={id}>{label}{id === suggested ? ' (suggested for this colour)' : ''}</option>)}
        </select>
      </label>
      <label className='grid gap-1 text-sm'>Anything the AI must get right? (optional)
        <input value={note} maxLength={MAX_NOTE} onChange={event => setNote(event.target.value)} disabled={working}
          placeholder='For example: the border is silver, not gold' className='w-full min-w-0 px-3 py-2' />
      </label>
      <label className='flex items-start gap-2 text-sm'>
        <input type='checkbox' className='mt-1' checked={keepReal} onChange={event => setKeepReal(event.target.checked)} disabled={working} />
        <span>Keep one of my real photos as the last picture
          <span className='block text-gray-600'>Customers see the true piece, which means fewer returns.</span>
        </span>
      </label>
      {(todo.length > 0 || working) && (
        <button type='button' className='admin-button admin-button--primary' disabled={working} onClick={() => make(todo)}>
          {working ? 'Making your photos…' : `Make ${todo.length} shop ${todo.length === 1 ? 'photo' : 'photos'} (about ₹${todo.length * 7})`}
        </button>
      )}
      <p role='status' className='text-sm font-medium'>
        {working
          ? 'This takes up to a minute or two. Keep this page open; you can fill in the rest of the form.'
          : finished.length > 0 && problems.length === 0 && 'Your shop photos are in the list below. Compare the colour, border and pallu with the real piece before you save.'}
      </p>
      {problems.map(({ id, label }) => <p key={id} role='alert' className='text-sm text-red-700'>{label}: {jobs[id]}</p>)}
    </section>
  )
}

StudioPhotos.propTypes = {
  token: PropTypes.string.isRequired,
  photos: PropTypes.arrayOf(PropTypes.instanceOf(File)).isRequired,
  productType: PropTypes.string.isRequired,
  colour: PropTypes.string.isRequired,
  finished: PropTypes.arrayOf(PropTypes.string).isRequired,
  onFinished: PropTypes.func.isRequired,
  onBusy: PropTypes.func.isRequired
}

export default StudioPhotos
