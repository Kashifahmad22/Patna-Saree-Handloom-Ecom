import { useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import PropTypes from 'prop-types'
import { useBlocker, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'react-toastify'
import { backendUrl } from '../config'
import PageHeader from '../components/PageHeader'
import { HIGHLIGHT_OPTIONS, applyHighlight, highlightFromProduct } from '../utils/productHighlight'
import AssistField, { FieldMark } from '../components/AssistField'
import LiveNumbers from '../components/LiveNumbers'
import { PHONE, PRODUCT_STEPS } from '../utils/productSteps'
import ProductSteps, { Step } from '../components/ProductSteps'
import MoreDetails from '../components/MoreDetails'
import PhotoAutofill from '../components/PhotoAutofill'
import StudioPhotos from '../components/StudioPhotos'
import StockFields from '../components/StockFields'
import LegalDetails from '../components/LegalDetails'
import ImageRow from '../components/ImageRow'
import { MAX_IMAGES, blankProduct, changeOption, formSnapshot, prepareProduct, productFromServer } from '../utils/productForm'
import { isArchived, statusLabel } from '../utils/productStatus'
import { setUnsavedChanges, hasUnsavedChanges, LEAVE_MESSAGE } from '../utils/unsavedChanges'
import { applyDraft, applySupplier, copyProduct, marksInside, typedFacts, visibleDraft, withoutMark } from '../utils/productAssist'
import { placeFinished, rawUploads } from '../utils/studioPhotos'
import { resolveLoadState } from '../utils/catalogueList'
import {
  ATTRIBUTE_FIELDS, MAX_ATTRIBUTE_LENGTH, attributeError, legacyAttributeNote
} from '../utils/productAttributes'
import {
  imagesUnchanged, moveItem, primaryMessage, setRole
} from '../utils/productImages'

const allowedImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])
const maxImageSize = 8 * 1024 * 1024

const SAREE_FIELDS = [
  ['composition', 'Composition (only if known)'],
  ['variety', 'Silk / cotton variety (if known)'],
  ['weavingTechnique', 'Weaving technique (if verified)'],
  ['texture', 'Texture / finish'],
  ['fabricFinish', 'Fabric finish'],
  ['weightCategory', 'Weight category (if known)'],
  ['opacity', 'Transparency / opacity (if known)'],
  ['drape', 'Drape characteristics (if known)'],
  ['fabricFeel', 'Fabric feel (if known)'],
  ['seasonalSuitability', 'Seasonal suitability (if known)'],
  ['origin', 'Origin / place of manufacture (if verified)'],
  ['pattern', 'Pattern'],
  ['border', 'Border details'],
  ['pallu', 'Pallu details'],
  ['zariType', 'Zari type (if known)'],
  ['decorativeWork', 'Decorative work / embroidery'],
  ['printTechnique', 'Print technique (if known)'],
  ['designStyle', 'Design style'],
  ['occasion', 'Suitable occasion (if known)'],
  ['sareeLength', 'Saree length'],
  ['careInstructions', 'Care instructions'],
  ['whatsIncluded', 'Exactly what is included']
]
const MORE_DETAIL_PATHS = [...SAREE_FIELDS.map(([field]) => `details.${field}`), 'details.specifications']

const Add = ({ token }) => {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const editId = searchParams.get('id')
  // ?copy= starts a new product from an earlier one; ?id= edits a product.
  const copyId = editId ? null : searchParams.get('copy')
  const sourceId = editId || copyId
  const [product, setProduct] = useState(blankProduct)
  const [collectionTags, setCollectionTags] = useState('')
  const [uploads, setUploads] = useState([])
  // Real photos that finished AI pictures were made from. They leave the product but are needed to make one again.
  const [usedPhotos, setUsedPhotos] = useState([])
  const [makingPhotos, setMakingPhotos] = useState(false)
  // Fields filled by AI, a copy or a saved supplier that the admin has not confirmed yet.
  const [marks, setMarks] = useState({})
  const [assist, setAssist] = useState({ suggestions: {}, suppliers: [], aiAvailable: false })
  const uncheckedCount = Object.keys(marks).length
  const latest = useRef({})
  latest.current = { product, marks }
  // Details and images exactly as stored, used so untouched legacy values are kept and not re-validated.
  const [savedDetails, setSavedDetails] = useState()
  const [savedImages, setSavedImages] = useState()
  const [saving, setSaving] = useState(false)
  // On a phone the form is shown one step at a time. On a wider screen all steps are on the page.
  const [step, setStep] = useState(1)
  const goToStep = next => {
    setStep(next)
    window.scrollTo({ top: 0 })
  }
  // The phone keyboard's Go key sends the form. Before the last step that would save it half filled.
  const keepTyping = event => {
    if (event.key !== 'Enter' || event.target.tagName !== 'INPUT' || step === PRODUCT_STEPS.length ||
      !window.matchMedia(PHONE).matches) return
    event.preventDefault()
    event.target.blur()
  }
  // A missing value may be in a step that is not on screen: open it, then let the browser point at the field.
  // The browser reports every missing field in turn; only the first one counts.
  const openingRef = useRef(false)
  const showInvalid = event => {
    const field = event.target
    const target = field.closest('[data-step]')
    if (!openingRef.current && (field.offsetParent !== null || !target)) return
    event.preventDefault()
    if (openingRef.current) return
    openingRef.current = true
    setStep(Number(target.dataset.step))
    requestAnimationFrame(() => requestAnimationFrame(() => {
      openingRef.current = false
      field.reportValidity()
    }))
  }
  const savingRef = useRef(false)
  const [restoring, setRestoring] = useState(false)
  const [baseline, setBaseline] = useState(() => formSnapshot(blankProduct(), ''))
  const isDirty = uploads.length > 0 || formSnapshot(product, collectionTags) !== baseline

  useEffect(() => {
    setUnsavedChanges(isDirty)
    if (!isDirty) return undefined
    const warn = event => {
      event.preventDefault()
      event.returnValue = LEAVE_MESSAGE
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [isDirty])

  useEffect(() => () => setUnsavedChanges(false), [])

  // Covers in-app links and the browser Back/Forward buttons. The module flag (not React state) is read
  // so that a successful save, which clears it just before navigating, is never blocked.
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    hasUnsavedChanges() &&
    (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search))
  useEffect(() => {
    if (blocker.state !== 'blocked') return
    if (window.confirm(LEAVE_MESSAGE)) {
      setUnsavedChanges(false)
      blocker.proceed()
    } else {
      blocker.reset()
    }
  }, [blocker])

  const previews = useMemo(() => uploads.map(item => ({
    ...item,
    url: URL.createObjectURL(item.file)
  })), [uploads])

  useEffect(() => () => previews.forEach(item => URL.revokeObjectURL(item.url)), [previews])

  useEffect(() => {
    const controller = new AbortController()
    // Suggestions are a convenience: if they cannot load, the form works as usual.
    axios.get(`${backendUrl}/api/product/admin/form-suggestions`, { headers: { token }, signal: controller.signal })
      .then(({ data }) => {
        if (data.success) setAssist({ suggestions: data.suggestions || {}, suppliers: data.suppliers || [], aiAvailable: data.aiAvailable === true })
      })
      .catch(() => {})
    return () => controller.abort()
  }, [token])

  const formKey = editId || (copyId ? `copy:${copyId}` : '')
  // The load result is tagged with the product it belongs to. Whenever it differs from the current ?id=,
  // the form is treated as loading, so the previous product can never render for even one frame.
  const [loadInfo, setLoadInfo] = useState({ key: formKey, state: sourceId ? 'loading' : 'ready', message: '' })
  const loadState = resolveLoadState(loadInfo, formKey)
  const loadMessage = loadInfo.message
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    setMarks({})
    setStep(1)
    setUsedPhotos([])
    setMakingPhotos(false)
    if (!sourceId) {
      setProduct(blankProduct())
      setCollectionTags('')
      setUploads([])
      setSavedDetails(undefined)
      setSavedImages(undefined)
      setBaseline(formSnapshot(blankProduct(), ''))
      setLoadInfo({ key: '', state: 'ready', message: '' })
      return undefined
    }

    // Reset to a clean blank form so a previous product's data or dirty state can never leak in.
    setLoadInfo({ key: formKey, state: 'loading', message: '' })
    setProduct(blankProduct())
    setCollectionTags('')
    setUploads([])
    setSavedDetails(undefined)
    setSavedImages(undefined)
    setBaseline(formSnapshot(blankProduct(), ''))
    const controller = new AbortController()
    axios.get(`${backendUrl}/api/product/admin/${encodeURIComponent(sourceId)}`, {
      headers: { token },
      signal: controller.signal
    })
      .then(({ data }) => {
        if (controller.signal.aborted) return
        const found = data.product
        if (!data.success || !found || found._id !== sourceId) throw new Error('The server returned an unexpected response.')
        if (copyId) {
          const copy = copyProduct(found, blankProduct())
          const copiedTags = (found.collections || []).join(', ')
          setProduct(copy.product)
          setMarks(copy.marks)
          setCollectionTags(copiedTags)
          setBaseline(formSnapshot(copy.product, copiedTags))
          setLoadInfo({ key: formKey, state: 'ready', message: '' })
          return
        }
        const loaded = productFromServer(found)
        const tags = (found.collections || []).join(', ')
        setProduct(loaded)
        setSavedDetails(found.details || {})
        setSavedImages(found.images || [])
        setCollectionTags(tags)
        setBaseline(formSnapshot(loaded, tags))
        setLoadInfo({ key: formKey, state: 'ready', message: '' })
      })
      .catch(error => {
        if (axios.isCancel(error) || controller.signal.aborted) return
        if (error.response?.status === 404) {
          setLoadInfo({ key: formKey, state: 'notfound', message: 'Product not found. It may have been removed.' })
        } else if (error.response?.status === 400) {
          setLoadInfo({ key: formKey, state: 'notfound', message: 'This product link is not valid.' })
        } else {
          setLoadInfo({
            key: formKey,
            state: 'error',
            message: error.response?.data?.message || 'Unable to load the product. Check your connection and try again.'
          })
        }
      })
    return () => controller.abort()
  }, [copyId, formKey, sourceId, token, reloadKey])

  // Editing a value by hand confirms it.
  const confirmMark = path => setMarks(current => withoutMark(current, path))
  const setField = (field, value) => {
    setProduct(current => ({ ...current, [field]: value }))
    confirmMark(field)
  }
  const setDetail = (field, value) => {
    setProduct(current => ({ ...current, details: { ...current.details, [field]: value } }))
    confirmMark(`details.${field}`)
  }
  const setDeclaration = (field, value) => {
    setProduct(current => ({ ...current, declarations: { ...current.declarations, [field]: value } }))
    confirmMark(`declarations.${field}`)
  }
  const detailProps = field => ({
    value: product.details[field],
    mark: marks[`details.${field}`],
    suggestions: assist.suggestions[field],
    onChange: value => setDetail(field, value)
  })

  // Reads the form as it is now, not as it was when the AI request started.
  const fillFromDraft = (draft, options) => {
    const result = applyDraft(latest.current.product, latest.current.marks, visibleDraft(latest.current.product, draft), options)
    setProduct(result.product)
    setMarks(result.marks)
    return result.count
  }
  const chooseSupplier = index => {
    const supplier = assist.suppliers[index]
    if (!supplier) return
    const result = applySupplier(product, marks, supplier)
    setProduct(result.product)
    setMarks(result.marks)
  }
  const addCollection = tag => setCollectionTags(current => (current.trim() ? `${current.replace(/[,\s]+$/, '')}, ${tag}` : tag))
  const currentTags = collectionTags.split(',').map(tag => tag.trim().toLowerCase())
  const unusedTags = (assist.suggestions.collections || []).filter(tag => !currentTags.includes(tag.toLowerCase())).slice(0, 8)

  const addUploads = selected => {
    if (product.images.length + uploads.length + selected.length > MAX_IMAGES) {
      toast.error(`A product can have up to ${MAX_IMAGES} images.`)
      return false
    }
    const invalidFile = selected.find(file => !allowedImageTypes.has(file.type) || file.size > maxImageSize)
    if (invalidFile) {
      toast.error(!allowedImageTypes.has(invalidFile.type)
        ? `${invalidFile.name} is not a supported image. Use JPG, PNG, or WebP.`
        : `${invalidFile.name} is larger than 8 MB.`)
      return false
    }
    const hasPrimaryImage = product.images.some(image => image.role === 'primary') ||
      uploads.some(item => item.role === 'primary')
    setUploads(current => [
      ...current,
      ...selected.map((file, index) => ({
        file,
        role: !hasPrimaryImage && current.length === 0 && index === 0 ? 'primary' : 'other',
        altText: ''
      }))
    ])
    return true
  }

  const addFinishedPhoto = ({ used, ...finished }) => {
    setUsedPhotos(used)
    setUploads(current => placeFinished(current, { ...finished, used, name: latest.current.product.name }))
    // A finished picture leads the product page, so a saved one cannot be the main photo any more.
    setProduct(current => ({ ...current, images: current.images.map(image => (image.role === 'primary' ? { ...image, role: 'other' } : image)) }))
    setMarks(current => ({ ...current, photos: 'ai' }))
  }
  const rawPhotos = rawUploads(uploads, usedPhotos)
  // A rewrite replaces these, so the admin is asked first when they were typed by hand.
  const typedText = ['name', 'description'].some(field => product[field].trim() && !marks[field])

  const setVariant = (index, field, value) => setProduct(current => ({
    ...current,
    variants: current.variants.map((variant, itemIndex) =>
      itemIndex === index ? { ...variant, [field]: value } : variant)
  }))
  const setVariantOption = (index, part, value) => setProduct(current => ({
    ...current,
    variants: current.variants.map((variant, itemIndex) => itemIndex === index ? changeOption(variant, part, value) : variant)
  }))
  const setSpecification = (index, field, value) => setProduct(current => ({
    ...current,
    details: {
      ...current.details,
      specifications: current.details.specifications.map((specification, itemIndex) =>
        itemIndex === index ? { ...specification, [field]: value } : specification)
    }
  }))

  const onSubmitHandler = async event => {
    event.preventDefault()
    if (savingRef.current) return

    if (makingPhotos) {
      toast.error('Your shop photos are still being made. Wait for them before you save.')
      return
    }
    if (uncheckedCount > 0) {
      toast.error('Check the highlighted details, then press "I have checked these".')
      return
    }

    if (!backendUrl || !/^https?:\/\//i.test(backendUrl)) {
      toast.error('Admin API URL is not configured. Set VITE_BACKEND_URL to the backend URL.')
      return
    }
    if (!token) {
      toast.error('Your admin session is missing. Sign in again before saving.')
      return
    }
    const { error, step: errorStep, payload } = prepareProduct({ product, uploads, collectionTags, savedDetails, savedImages })
    if (error) {
      setStep(errorStep)
      toast.error(error)
      return
    }

    const formData = new FormData()
    formData.append('product', JSON.stringify(payload))
    formData.append('imageRoles', JSON.stringify(uploads.map(item => item.role)))
    formData.append('imageAlts', JSON.stringify(uploads.map(item => item.altText || '')))
    formData.append('imageVariants', JSON.stringify(uploads.map(item => item.variantSku || '')))
    uploads.forEach(item => formData.append('images', item.file))

    savingRef.current = true
    setSaving(true)
    try {
      const url = editId
        ? `${backendUrl}/api/product/${editId}`
        : `${backendUrl}/api/product/add`
      const response = await axios({
        method: editId ? 'put' : 'post',
        url,
        data: formData,
        headers: { token }
      })
      if (!response.data.success) throw new Error(response.data.message)
      toast.success(editId
        ? 'Product updated.'
        : product.status === 'published' ? 'Product published.' : 'Product saved as a draft.')
      if (!editId) {
        setProduct(blankProduct())
        setCollectionTags('')
        setUploads([])
      }
      setUnsavedChanges(false)
      navigate('/list')
    } catch (error) {
      const message = error.response?.data?.message ||
        (error.code === 'ERR_NETWORK'
          ? 'Cannot reach the backend. Check the backend URL, server status, and allowed CORS origin.'
          : error.message || 'Unable to save product.')
      toast.error(message)
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  const restoreToDraft = async () => {
    if (restoring || savingRef.current || !editId) return
    setRestoring(true)
    try {
      const response = await axios.patch(
        `${backendUrl}/api/product/${editId}/status`,
        { status: 'draft' },
        { headers: { token } }
      )
      if (!response.data.success) throw new Error(response.data.message)
      setProduct(current => ({ ...current, status: 'draft' }))
      setBaseline(current => {
        const parsed = JSON.parse(current)
        parsed.product.status = 'draft'
        return JSON.stringify(parsed)
      })
      toast.success('Product restored to Draft. It is not published.')
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Unable to restore product.')
    } finally {
      setRestoring(false)
    }
  }

  const applyStockSummary = summary => setProduct(current => ({
    ...current,
    variants: current.variants.map(variant => variant._id === summary._id
      ? { ...variant, stockOnHand: summary.stockOnHand, reserved: summary.reserved }
      : variant)
  }))

  const applyImageChange = ({ saved, uploads: nextUploads }) => {
    setProduct(current => ({ ...current, images: saved }))
    setUploads(nextUploads)
  }
  const changeRole = (kind, index, role) =>
    applyImageChange(setRole(product.images, uploads, kind, index, role))
  const setSavedAlt = (index, altText) => setProduct(current => ({
    ...current,
    images: current.images.map((image, imageIndex) => (imageIndex === index ? { ...image, altText } : image))
  }))
  const setUploadAlt = (index, altText) => setUploads(current =>
    current.map((upload, i) => (i === index ? { ...upload, altText } : upload)))
  const changeImageVariant = (kind, index, variantSku) => {
    const apply = (_, i) => i === index
    if (kind === 'saved') {
      setProduct(current => ({ ...current, images: current.images.map((image, i) => (apply(image, i) ? { ...image, variantSku } : image)) }))
    } else {
      setUploads(current => current.map((upload, i) => (apply(upload, i) ? { ...upload, variantSku } : upload)))
    }
  }
  const variantSkus = product.variants.map(variant => variant.sku.trim().toUpperCase()).filter(Boolean)
  const moveSaved = (from, to) => setProduct(current => ({ ...current, images: moveItem(current.images, from, to) }))
  const moveUpload = (from, to) => setUploads(current => moveItem(current, from, to))

  const removeExistingImage = index => setProduct(current => ({
    ...current,
    images: current.images.filter((_, imageIndex) => imageIndex !== index)
  }))

  if (loadState !== 'ready') {
    return (
      <section className='text-sm'>
        {loadState === 'loading' && <p role='status' className='py-6 text-gray-500'>Loading product…</p>}
        {loadState !== 'loading' && (
          <div role='alert' className='border border-red-300 bg-red-50 p-4'>
            <p className='text-red-700'>{loadMessage}</p>
            <div className='mt-3 flex gap-2'>
              {loadState === 'error' && (
                <button type='button' onClick={() => setReloadKey(key => key + 1)} className='admin-button admin-button--ghost'>Retry</button>
              )}
              <button type='button' onClick={() => navigate('/list')} className='admin-button admin-button--ghost'>Back to catalogue</button>
            </div>
          </div>
        )}
      </section>
    )
  }

  return (
    <form onSubmit={onSubmitHandler} onInvalidCapture={showInvalid} onKeyDown={keepTyping} className='admin-page product-form'>
      <PageHeader eyebrow='Catalogue' title={editId ? 'Edit product' : 'Add product'}
        intro={copyId ? 'Copied from an earlier product. Add photos, a name, colour, price, SKU and stock for the new piece.' : 'Photos, details, price and stock for one product.'} />

      <ProductSteps step={step} onStep={goToStep} saving={saving} editing={Boolean(editId)}>
      <Step number={1} current={step}>
      <section className='admin-card grid gap-3'>
        <h2 className='font-medium'>Product images</h2>
        <PhotoAutofill key={formKey} token={token} photos={rawPhotos.length > 0 ? rawPhotos : product.images.map(image => image.url).slice(0, 8)}
          productType={product.productType} facts={typedFacts(product, marks)} typedText={typedText}
          available={assist.aiAvailable} startOn={!editId} onAdd={addUploads} onDraft={fillFromDraft}>
          <AssistField label='Fabric, as your supplier told you (used in the text)' {...detailProps('fabric')} maxLength={MAX_ATTRIBUTE_LENGTH}
            placeholder='For example: Banarasi silk' />
        </PhotoAutofill>
        {assist.aiAvailable && rawPhotos.length > 0 && (
          <StudioPhotos key={`studio:${formKey}`} token={token} photos={rawPhotos} productType={product.productType} colour={product.details.colour || ''}
            finished={uploads.filter(item => item.scene).map(item => item.scene)} onFinished={addFinishedPhoto} onBusy={setMakingPhotos} />
        )}
        {(product.images.length > 0 || uploads.length > 0) && (
          <p className='text-sm text-gray-500'>
            The primary photo is shown on product cards and first in the gallery. Alt text describes a photo for screen
            readers and search engines; leave it blank to use the product name.
          </p>
        )}
        {primaryMessage(product.images, uploads) && (
          imagesUnchanged(product.images, uploads, savedImages)
            ? <p role='status' className='text-sm text-amber-800 border border-amber-300 bg-amber-50 p-2'>
              {primaryMessage(product.images, uploads)} Saving other changes still works; choosing a primary is only
              required when you change the images.
            </p>
            : <p role='alert' className='text-sm text-red-700 border border-red-300 bg-red-50 p-2'>
              {primaryMessage(product.images, uploads)}
            </p>
        )}
        {product.images.map((image, index) => (
          <ImageRow key={image.url} kind='saved' position={index + 1} src={image.url} image={image}
            index={index} total={product.images.length} skus={variantSkus} onVariant={changeImageVariant}
            onRole={changeRole} onAlt={setSavedAlt} onMove={moveSaved}
            onRemove={removeExistingImage} />
        ))}
        {previews.map((item, index) => (
          <ImageRow key={`${item.file.name}-${index}`} kind='upload' position={product.images.length + index + 1}
            src={item.url} image={item} index={index} total={previews.length} skus={variantSkus}
            onVariant={changeImageVariant} onRole={changeRole}
            onAlt={setUploadAlt} onMove={moveUpload}
            onRemove={i => setUploads(current => current.filter((_, j) => j !== i))} />
        ))}
      </section>
      </Step>

      <Step number={2} current={step}>
      <section className='admin-card grid gap-3'>
        <h2 className='font-medium'>Product basics</h2>
        <div className='grid w-full max-w-[800px] gap-3'>
          <AssistField required label='Product name' value={product.name} mark={marks.name}
            onChange={value => setField('name', value)} placeholder='For example: Maroon floral saree' />
          <AssistField required rows={9} label='Description' value={product.description} mark={marks.description}
            onChange={value => setField('description', value)} placeholder='What the product is and how it looks' />
          <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
            <label className='grid min-w-0 content-start gap-1'>Product type
              <select value={product.productType} onChange={event => setField('productType', event.target.value)} className='w-full min-w-0 px-3 py-2'>
                <option value='saree'>Saree</option>
                <option value='suit'>Suit</option>
                <option value='suit-set'>Suit set</option>
                <option value='dress'>Dress</option>
                <option value='suit-piece'>Suit piece / dress material</option>
                <option value='lehenga'>Lehenga</option>
                <option value='kurti'>Kurti</option>
                <option value='other'>Other ethnic wear</option>
              </select>
            </label>
            <AssistField required label='Category' value={product.category} suggestions={assist.suggestions.category}
              onChange={value => setField('category', value)} />
          </div>
        </div>
      </section>

      <section className='admin-card grid gap-3'>
        <h2 className='font-medium'>Fabric and colour</h2>
        <p className='text-sm text-gray-600'>
          Optional. Shown on product cards when filled in. Enter only what is true for this product; leave blank if
          unknown. Placeholders such as N/A or None are not accepted.
        </p>
        <div className='grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-[800px]'>
          {ATTRIBUTE_FIELDS.map(({ key, label, placeholder }) => {
            const error = attributeError(label, product.details[key], savedDetails?.[key])
            const note = legacyAttributeNote(label, product.details[key], savedDetails?.[key])
            return (
              <AssistField key={key} label={`${label} (optional)`} {...detailProps(key)}
                maxLength={MAX_ATTRIBUTE_LENGTH + 20} placeholder={placeholder} aria-invalid={Boolean(error)}>
                {error && <span role='alert' className='text-sm text-red-700'>{error}</span>}
                {note && <span role='status' className='text-sm text-amber-800'>{note}</span>}
              </AssistField>
            )
          })}
        </div>
      </section>

      {product.productType === 'saree' && (
        <section className='admin-card grid grid-cols-1 gap-3'>
          <h2 className='font-medium'>Blouse piece</h2>
          <label className='grid grid-cols-1 gap-1 w-full sm:w-fit'>
            <span className='flex flex-wrap items-center gap-2'>Is a blouse piece included? (needed to publish)<FieldMark mark={marks['details.blousePieceIncluded']} /></span>
            <select value={product.details.blousePieceIncluded === true ? 'yes'
              : product.details.blousePieceIncluded === false ? 'no' : ''}
              onChange={event => setDetail('blousePieceIncluded',
                event.target.value === '' ? null : event.target.value === 'yes')}
              className='px-3 py-2 w-full min-w-0'>
              <option value=''>Select actual product information</option>
              <option value='yes'>Included</option>
              <option value='no'>Not included</option>
            </select>
          </label>
          {product.details.blousePieceIncluded && (
            <div className='grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-[800px]'>
              {[
                ['blousePieceType', 'Attached or separate'],
                ['blouseFabric', 'Blouse fabric'],
                ['blouseColour', 'Blouse colour'],
                ['blouseLength', 'Blouse length'],
                ['blousePattern', 'Blouse pattern'],
                ['blouseStitching', 'Stitched / unstitched']
              ].map(([field, label]) => (
                <AssistField key={field} label={label} {...detailProps(field)} />
              ))}
            </div>
          )}
        </section>
      )}
      </Step>

      <Step number={3} current={step}>
      <section className='admin-card grid gap-3'>
        <h2 className='font-medium'>Price</h2>
        <div className='flex flex-wrap gap-3'>
          <label className='grid gap-1'>Selling price (₹)
            <input required min='0' step='0.01' type='number' value={product.price}
              onChange={event => setField('price', event.target.value)} className='px-3 py-2' />
          </label>
          <label className='grid gap-1'>MRP (₹, needed to publish)
            <input min='0' step='0.01' type='number' value={product.mrp}
              onChange={event => setField('mrp', event.target.value)} className='px-3 py-2' />
          </label>
        </div>
      </section>

      <StockFields token={token} editId={editId} variants={product.variants} onVariant={setVariant} onOption={setVariantOption}
        onVariants={change => setProduct(current => ({ ...current, variants: change(current.variants) }))}
        onStock={applyStockSummary} />
      </Step>

      <Step number={4} current={step}>
      <LegalDetails declarations={product.declarations} marks={marks} assist={assist} onChange={setDeclaration} onSupplier={chooseSupplier} />
      </Step>

      <Step number={5} current={step}>
      <LiveNumbers showViewing={product.showViewing === true} boughtWindow={product.boughtWindow || ''}
        onChange={change => setProduct(current => ({ ...current, ...change }))} />

      <MoreDetails key={formKey} unchecked={marksInside(marks, MORE_DETAIL_PATHS)}>
        {product.productType === 'saree' && (
          <section className='admin-card grid grid-cols-1 gap-3'>
            <h2 className='font-medium'>Saree details</h2>
            <div className='grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-[800px]'>
              {SAREE_FIELDS.map(([field, label]) => (
                <AssistField key={field} label={label} {...detailProps(field)} />
              ))}
            </div>
          </section>
        )}

        <section className='admin-card grid gap-3'>
          <h2 className='font-medium'>Collections and link</h2>
          <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 max-w-[800px]'>
            <AssistField label='Subcategory (optional)' value={product.subCategory} suggestions={assist.suggestions.subCategory}
              onChange={value => setField('subCategory', value)} />
            <AssistField label='Link name (optional; made from the product name)' value={product.slug}
              onChange={value => setField('slug', value)} placeholder='maroon-floral-saree' />
          </div>
          <label className='grid gap-1 w-full max-w-[600px]'>Collection tags
            <input value={collectionTags} onChange={event => setCollectionTags(event.target.value)}
              className='px-3 py-2' placeholder='For example: Dhanteras, Silk Sarees (comma-separated)' />
            <span className='text-sm text-gray-500'>Tags power collection and festive campaign pages. Enter only collections this product belongs to.</span>
          </label>
          {unusedTags.length > 0 && (
            <div className='flex flex-wrap gap-2'>
              {unusedTags.map(tag => (
                <button key={tag} type='button' onClick={() => addCollection(tag)} className='admin-button admin-button--ghost admin-button--small'>Add {tag}</button>
              ))}
            </div>
          )}
        </section>

        <section className='admin-card grid gap-3'>
          <h2 className='flex flex-wrap items-center gap-2 font-medium'>Additional specifications<FieldMark mark={marks['details.specifications']} /></h2>
          <p className='text-sm text-gray-500'>Add only product facts you have verified. Leave irrelevant fields blank.</p>
          {(product.details.specifications || []).map((specification, index) => (
            <div key={index} className='flex flex-wrap gap-3'>
              <input value={specification.label || ''} onChange={event => setSpecification(index, 'label', event.target.value)}
                className='px-3 py-2' placeholder='Specification name' />
              <input value={specification.value || ''} onChange={event => setSpecification(index, 'value', event.target.value)}
                className='px-3 py-2' placeholder='Verified value' />
              <button type='button' onClick={() => setProduct(current => ({
                ...current,
                details: {
                  ...current.details,
                  specifications: current.details.specifications.filter((_, itemIndex) => itemIndex !== index)
                }
              }))} className='admin-button admin-button--ghost'>Remove</button>
            </div>
          ))}
          <button type='button' onClick={() => setProduct(current => ({
            ...current,
            details: {
              ...current.details,
              specifications: [...(current.details.specifications || []), { label: '', value: '' }]
            }
          }))} className='admin-button admin-button--ghost w-fit'>Add specification</button>
        </section>

        <section className='admin-card grid gap-2'>
          <h2 className='font-medium'>Product highlights</h2>
          <label className='grid gap-1 sm:max-w-xs'>
            <span className='text-sm font-medium'>Product badge</span>
            <select value={highlightFromProduct(product)}
              onChange={event => setProduct(current => applyHighlight(current, event.target.value))}
              className='px-3 py-2'>
              {HIGHLIGHT_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
          <p className='text-sm text-gray-600'>
            Shown to customers on the product and in listings. Only choose a badge that is true for this product.
          </p>
          <p className='text-sm text-gray-600'>
            <strong>Low Stock</strong> is added automatically when only a few pieces are left in the inventory above.
            It cannot be switched on by hand, and customers never see the exact number.
          </p>
        </section>
      </MoreDetails>

      <section className='admin-card grid gap-3'>
        <h2 className='font-medium'>Show in the shop</h2>
        <div className='grid justify-items-start gap-1'>Status
          {isArchived(product.status) ? (
            <div className='flex flex-wrap items-center gap-2'>
              <span className='px-3 py-2 border bg-gray-100'>{statusLabel('archived')}</span>
              <button type='button' onClick={restoreToDraft} disabled={restoring || saving}
                className='admin-button admin-button--ghost'>
                {restoring ? 'Restoring…' : 'Restore to Draft'}
              </button>
              <span className='text-xs text-gray-500'>Restoring keeps the product hidden until you publish it.</span>
            </div>
          ) : (
            <select value={product.status} onChange={event => setField('status', event.target.value)} className='px-3 py-2'>
              <option value='draft'>Draft: only you can see it</option>
              <option value='published'>Published: on sale in the shop</option>
            </select>
          )}
        </div>
      </section>
      </Step>

      {uncheckedCount > 0 && (
        <div className={`check-bar ${step < PRODUCT_STEPS.length ? 'check-bar--later' : ''}`} role='status'>
          <span className='text-sm'>{uncheckedCount} highlighted {uncheckedCount === 1 ? 'detail needs' : 'details need'} your check before saving.</span>
          <button type='button' onClick={() => setMarks({})} className='admin-button admin-button--ghost'>I have checked these</button>
        </div>
      )}
      </ProductSteps>
    </form>
  )
}

Add.propTypes = { token: PropTypes.string.isRequired }

export default Add
