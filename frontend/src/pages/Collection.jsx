import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import PropTypes from 'prop-types'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ShopContext } from '../context/ShopContext'
import ProductItem from '../components/ProductItem'
import PromotionBanner from '../components/PromotionBanner'
import Icon from '../components/Icons'
import { campaigns, campaignBySlug } from '../config/campaigns'
import { categoryForSlug, categoryFilterOptions, collectionCategoryParams, productCategories } from '../config/productCategories'

const PAGE_SIZE = 12
const SORTS = ['newest', 'price-asc', 'price-desc']
const EMPTY_FACETS = { fabrics: [], colours: [], occasions: [] }
const DRAWER_QUERY = '(max-width: 1023px)'
const PRODUCT_TYPES = Object.fromEntries(productCategories.map(category => [
  category.slug,
  { value: category.type, label: category.label }
]))

// The chosen value always stays in the list, even if the narrowed facets no longer include it,
// so the dropdown never shows a blank selection.
const withSelected = (options, value) => (
  value && !options.some(option => option.value.toLowerCase() === value.toLowerCase())
    ? [{ value, label: value }, ...options]
    : options
)

const CatalogueSelect = ({ label, value, options, onChange, allLabel }) => {
  const choices = withSelected(options, value)
  const empty = choices.length === 0
  return (
    <label className={`catalogue-filter ${value ? 'catalogue-filter--active' : ''}`}>
      <span>{label}</span>
      <select value={value} onChange={event => onChange(event.target.value)} disabled={empty}>
        <option value=''>{empty ? `No ${label.toLowerCase()} options here` : allLabel}</option>
        {choices.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  )
}

CatalogueSelect.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.string.isRequired,
  options: PropTypes.arrayOf(PropTypes.shape({
    value: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired
  })).isRequired,
  onChange: PropTypes.func.isRequired,
  allLabel: PropTypes.string.isRequired
}

const toOptions = values => values.map(value => ({ value, label: value }))

const Collection = ({ mode = 'all' }) => {
  const { backendUrl } = useContext(ShopContext)
  const navigate = useNavigate()
  const { campaignSlug, categorySlug: routeCategory } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const campaign = mode === 'campaign' ? campaignBySlug(campaignSlug) : null
  const { canonical, subCategory, productType, category, legacyLabel } = collectionCategoryParams({
    mode,
    routeCategory,
    categoryParam: searchParams.get('category') || '',
    productTypeParam: searchParams.get('productType') || ''
  })
  const queryString = searchParams.toString()
  const query = useMemo(() => new URLSearchParams(queryString), [queryString])
  const page = Math.max(1, Number(query.get('page')) || 1)
  const sort = SORTS.includes(query.get('sort')) ? query.get('sort') : 'newest'
  const search = query.get('search') || ''
  const fabric = query.get('fabric') || ''
  const colour = query.get('colour') || ''
  const occasion = query.get('occasion') || ''
  const minPrice = query.get('minPrice') || ''
  const maxPrice = query.get('maxPrice') || ''
  const availableOnly = query.get('availableOnly') === 'true'
  const [items, setItems] = useState([])
  const [facets, setFacets] = useState(EMPTY_FACETS)
  const [facetsError, setFacetsError] = useState('')
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [minPriceDraft, setMinPriceDraft] = useState(minPrice)
  const [maxPriceDraft, setMaxPriceDraft] = useState(maxPrice)
  const drawerRef = useRef(null)
  const toggleRef = useRef(null)
  const resultsRef = useRef(null)

  useEffect(() => {
    setMinPriceDraft(minPrice)
    setMaxPriceDraft(maxPrice)
  }, [minPrice, maxPrice])

  // Facets follow the current context, so each dropdown only offers values that have products here.
  useEffect(() => {
    let active = true
    axios.get(`${backendUrl}/api/product/facets`, {
      params: {
        productType: productType || undefined,
        canonicalCategory: canonical?.id,
        subCategory: subCategory || undefined,
        category: category || undefined,
        collection: campaign?.collectionTag,
        search: search || undefined,
        fabric: fabric || undefined,
        colour: colour || undefined,
        occasion: occasion || undefined
      }
    })
      .then(response => {
        if (!response.data.success) throw new Error(response.data.message || 'Unable to load catalogue filters.')
        if (active) {
          setFacets({ ...EMPTY_FACETS, ...(response.data.facets || {}) })
          setFacetsError('')
        }
      })
      .catch(error => {
        if (active) setFacetsError(error.response?.data?.message || error.message || 'Unable to load catalogue filters.')
      })
    return () => { active = false }
  }, [backendUrl, productType, canonical, subCategory, category, campaign, search, fabric, colour, occasion])

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(async () => {
      if (mode === 'campaign' && !campaign) {
        setItems([])
        setPagination({ page: 1, pages: 0, total: 0 })
        setError('This collection could not be found.')
        setLoading(false)
        return
      }

      setLoading(true)
      setError('')
      try {
        const response = await axios.get(`${backendUrl}/api/product/list`, {
          params: {
            page,
            limit: PAGE_SIZE,
            sort,
            productType: productType || undefined,
            canonicalCategory: canonical?.id,
            subCategory: subCategory || undefined,
            category: category || undefined,
            collection: campaign?.collectionTag,
            search: search || undefined,
            fabric: fabric || undefined,
            colour: colour || undefined,
            occasion: occasion || undefined,
            minPrice: minPrice || undefined,
            maxPrice: maxPrice || undefined,
            availableOnly: availableOnly ? 'true' : undefined
          }
        })
        if (!response.data.success) throw new Error(response.data.message || 'Unable to load this collection.')
        if (active) {
          setItems(response.data.products || [])
          setPagination(response.data.pagination || { page: 1, pages: 0, total: 0 })
        }
      } catch (requestError) {
        if (active) {
          setError(requestError.response?.data?.message || requestError.message || 'Unable to load this collection.')
          setItems([])
        }
      } finally {
        if (active) setLoading(false)
      }
    }, 180)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [
    backendUrl, campaign, category, canonical, subCategory, productType, page, search, sort, mode, fabric, colour, occasion,
    minPrice, maxPrice, availableOnly
  ])

  // Phone and tablet filters open as a drawer: lock the page behind it, close on Escape,
  // and hand focus back to the button that opened it.
  useEffect(() => {
    if (!drawerOpen) return undefined
    const media = window.matchMedia?.(DRAWER_QUERY)
    if (media && !media.matches) {
      setDrawerOpen(false)
      return undefined
    }
    const { overflow } = document.body.style
    const opener = toggleRef.current
    document.body.style.overflow = 'hidden'
    drawerRef.current?.querySelector('.collection-filters__close')?.focus()
    const onKey = event => { if (event.key === 'Escape') setDrawerOpen(false) }
    const onMedia = event => { if (!event.matches) setDrawerOpen(false) }
    document.addEventListener('keydown', onKey)
    media?.addEventListener?.('change', onMedia)
    return () => {
      document.body.style.overflow = overflow
      document.removeEventListener('keydown', onKey)
      media?.removeEventListener?.('change', onMedia)
      opener?.focus({ preventScroll: true })
    }
  }, [drawerOpen])

  const changeQuery = (key, value) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    next.delete('page')
    setSearchParams(next)
  }

  const goToPage = nextPage => {
    changeQuery('page', nextPage > 1 ? String(nextPage) : '')
    resultsRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }

  const applyPriceFilter = event => {
    event.preventDefault()
    let low = minPriceDraft
    let high = maxPriceDraft
    // A reversed range is a slip, not an error: swap it rather than show an empty page.
    if (low && high && Number(low) > Number(high)) [low, high] = [high, low]
    const next = new URLSearchParams(searchParams)
    if (low) next.set('minPrice', low)
    else next.delete('minPrice')
    if (high) next.set('maxPrice', high)
    else next.delete('maxPrice')
    next.delete('page')
    setSearchParams(next)
  }

  const clearFilters = () => {
    if (mode === 'campaign') {
      navigate(`/collections/${campaignSlug}`)
      return
    }
    if (mode === 'category') {
      navigate(`/category/${routeCategory}`)
      return
    }
    setSearchParams({})
  }

  const title = campaign?.name || (mode === 'category'
    ? legacyLabel || subCategory || canonical?.label || categoryForSlug(routeCategory)?.label || category
    : productType ? PRODUCT_TYPES[Object.keys(PRODUCT_TYPES).find(key => PRODUCT_TYPES[key].value === productType)]?.label || 'Shop'
      : 'Shop sarees & ethnic wear')
  const removeParams = keys => {
    const next = new URLSearchParams(searchParams)
    keys.forEach(key => next.delete(key))
    next.delete('page')
    setSearchParams(next)
  }
  const activeFilters = [
    mode !== 'category' && productType && { key: 'productType', label: productType.replace(/-/g, ' '), clear: () => removeParams(['productType']) },
    mode !== 'category' && canonical && {
      key: 'category', label: subCategory || canonical.label, clear: () => removeParams(['category'])
    },
    mode === 'category' && canonical && subCategory && {
      key: 'subCategory', label: subCategory, clear: () => navigate(`/category/${canonical.slug}`)
    },
    mode === 'category' && canonical && legacyLabel && {
      key: 'legacyType', label: legacyLabel, clear: () => navigate(`/category/${canonical.slug}`)
    },
    mode !== 'category' && category && { key: 'category', label: category, clear: () => removeParams(['category']) },
    search && { key: 'search', label: `Search: ${search}`, clear: () => removeParams(['search']) },
    fabric && { key: 'fabric', label: fabric, clear: () => removeParams(['fabric']) },
    colour && { key: 'colour', label: colour, clear: () => removeParams(['colour']) },
    occasion && { key: 'occasion', label: occasion, clear: () => removeParams(['occasion']) },
    (minPrice || maxPrice) && {
      key: 'price',
      label: `₹${minPrice || '0'} – ${maxPrice ? `₹${maxPrice}` : 'any'}`,
      clear: () => removeParams(['minPrice', 'maxPrice'])
    },
    availableOnly && { key: 'availableOnly', label: 'In stock', clear: () => removeParams(['availableOnly']) }
  ].filter(Boolean)
  const headingDescription = campaign?.description || (
    mode === 'category'
      ? `Explore available ${title.toLowerCase()} from PSH.`
      : 'Explore sarees and ethnic wear from the PSH catalogue.'
  )
  const countLabel = `${pagination.total} ${pagination.total === 1 ? 'product' : 'products'}`

  return (
    <main className='collection-page'>
      <nav aria-label='Breadcrumb' className='collection-breadcrumbs'>
        <ol>
          <li><Link to='/' className='crumb-link'>Home</Link></li>
          {title === 'Shop sarees & ethnic wear'
            ? <li><span aria-current='page'>Shop</span></li>
            : <>
              <li><Link to='/collection' className='crumb-link'>Shop</Link></li>
              <li><span aria-current='page'>{title}</span></li>
            </>}
        </ol>
      </nav>

      {campaign ? (
        <PromotionBanner
          eyebrow={campaign.eyebrow}
          title={campaign.name}
          description={campaign.description}
          image={items[0]?.images?.find(image => image.role === 'primary')?.url}
          to='/collection'
          actionLabel='Browse all products'
        />
      ) : (
        <header className='collection-heading'>
          <p className='eyebrow'>PSH Sarees & Ethnic Wear</p>
          <h1>{title}</h1>
          <p>{headingDescription}</p>
        </header>
      )}

      <div className='collection-toolbar' ref={resultsRef}>
        <p className='collection-toolbar__count' aria-live='polite'>
          {loading ? 'Loading products…' : countLabel}
        </p>
        <button type='button' ref={toggleRef} onClick={() => setDrawerOpen(true)}
          className='filter-toggle lg:hidden' aria-expanded={drawerOpen} aria-controls='collection-filters'>
          <Icon name='menu' size={17} />
          <span>Filters</span>
          {activeFilters.length > 0 && <span className='filter-toggle__count' aria-label={`${activeFilters.length} active`}>{activeFilters.length}</span>}
        </button>
        <label className='collection-sort'>
          <span className='collection-sort__label'>Sort by</span>
          <select value={sort} onChange={event => changeQuery('sort', event.target.value)}
            className='sort-select' aria-label='Sort products'>
            <option value='newest'>Newest first</option>
            <option value='price-asc'>Price: low to high</option>
            <option value='price-desc'>Price: high to low</option>
          </select>
        </label>
      </div>

      {activeFilters.length > 0 && (
        <div className='active-filters'>
          <ul aria-label='Active filters'>
            {activeFilters.map(filter => (
              <li key={filter.key}>
                <button type='button' onClick={() => filter.clear()} className='active-filter-chip'
                  aria-label={`Remove filter ${filter.label}`}>
                  {filter.label} <span aria-hidden='true'>×</span>
                </button>
              </li>
            ))}
          </ul>
          {activeFilters.length > 1 && (
            <button type='button' onClick={clearFilters} className='active-filters__clear'>Clear all</button>
          )}
        </div>
      )}

      {facetsError && (
        <p role='status' className='catalogue-notice'>
          Some catalogue filters are unavailable: {facetsError}
        </p>
      )}

      <div className='collection-layout'>
        {drawerOpen && <div className='collection-filters__backdrop lg:hidden' aria-hidden='true' onClick={() => setDrawerOpen(false)} />}
        <aside id='collection-filters' ref={drawerRef}
          className={`collection-filters ${drawerOpen ? 'is-open' : ''}`} aria-label='Product filters'>
          <div className='collection-filters__head'>
            <h2>Refine your search</h2>
            <button type='button' onClick={clearFilters} className='collection-filters__clear'>Clear</button>
            <button type='button' onClick={() => setDrawerOpen(false)} className='collection-filters__close lg:hidden'
              aria-label='Close filters'>
              <Icon name='close' size={20} />
            </button>
          </div>

          <div className='collection-filters__body'>
            <div className='collection-filters__group'>
              {mode !== 'category' && (
                <CatalogueSelect label='Category' value={canonical?.id || ''} options={categoryFilterOptions}
                  onChange={value => changeQuery('category', value)} allLabel='All categories' />
              )}
              <CatalogueSelect label='Fabric' value={fabric} options={toOptions(facets.fabrics)}
                onChange={value => changeQuery('fabric', value)} allLabel='All fabrics' />
              <CatalogueSelect label='Colour' value={colour} options={toOptions(facets.colours)}
                onChange={value => changeQuery('colour', value)} allLabel='All colours' />
              <CatalogueSelect label='Occasion' value={occasion} options={toOptions(facets.occasions)}
                onChange={value => changeQuery('occasion', value)} allLabel='All occasions' />
            </div>

            <form className='catalogue-price-filter' onSubmit={applyPriceFilter}>
              <fieldset>
                <legend>Price range (₹)</legend>
                <div className='catalogue-price-filter__inputs'>
                  <label>
                    <span className='sr-only'>Minimum price</span>
                    <input type='number' min='0' step='1' inputMode='numeric' placeholder='Min'
                      value={minPriceDraft} onChange={event => setMinPriceDraft(event.target.value)} />
                  </label>
                  <span aria-hidden='true' className='catalogue-price-filter__to'>to</span>
                  <label>
                    <span className='sr-only'>Maximum price</span>
                    <input type='number' min='0' step='1' inputMode='numeric' placeholder='Max'
                      value={maxPriceDraft} onChange={event => setMaxPriceDraft(event.target.value)} />
                  </label>
                </div>
                <button type='submit' className='catalogue-apply-button'>Apply price</button>
              </fieldset>
            </form>

            <label className='catalogue-stock-filter'>
              <input type='checkbox' checked={availableOnly} onChange={event =>
                changeQuery('availableOnly', event.target.checked ? 'true' : '')} />
              <span>In-stock options only</span>
            </label>

            {mode === 'campaign' && (
              <div className='collection-filters__campaigns'>
                <h2>Festive collections</h2>
                <div>
                  {campaigns.filter(item => item.slug !== campaignSlug).map(item => (
                    <Link key={item.slug} to={`/collections/${item.slug}`}>{item.name}</Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className='collection-filters__foot lg:hidden'>
            <button type='button' onClick={clearFilters} className='collection-filters__reset'
              disabled={activeFilters.length === 0}>Reset</button>
            <button type='button' onClick={() => setDrawerOpen(false)} className='collection-filters__apply'>
              {loading ? 'Updating…' : `Show ${countLabel}`}
            </button>
          </div>
        </aside>

        <section aria-label={`${title} products`} className='collection-results'>
          {error && <p role='alert' className='border border-red-200 bg-red-50 p-4 text-sm text-red-900'>{error}</p>}
          {!error && loading && items.length === 0 && <p className='py-12 text-center text-sm text-stone-600'>Loading products…</p>}
          {!error && !loading && items.length === 0 && (
            <div className='catalogue-empty text-center'>
              <p className='eyebrow'>A thoughtful edit</p>
              <h2>No products found</h2>
              <p>{campaign
                ? `There are no published products tagged for ${campaign.name} yet.`
                : 'No products match these filters. Try changing your selections.'}</p>
              <button type='button' onClick={clearFilters} className='button button--wine mt-5'>Clear filters</button>
            </div>
          )}
          {!error && items.length > 0 && (
            <div className={`product-grid product-grid--collection ${loading ? 'is-updating' : ''}`} aria-busy={loading}>
              {items.map(product => <ProductItem key={product._id} product={product} />)}
            </div>
          )}

          {pagination.pages > 1 && (
            <nav aria-label='Product pages' className='collection-pagination'>
              <button type='button' disabled={page <= 1 || loading}
                onClick={() => goToPage(page - 1)}
                className='pagination-button'>
                <Icon name='chevronLeft' size={16} /> Previous
              </button>
              <span>Page {page} of {pagination.pages}</span>
              <button type='button' disabled={page >= pagination.pages || loading}
                onClick={() => goToPage(page + 1)}
                className='pagination-button'>
                Next <Icon name='chevronRight' size={16} />
              </button>
            </nav>
          )}
        </section>
      </div>
    </main>
  )
}

Collection.propTypes = {
  mode: PropTypes.oneOf(['all', 'campaign', 'category'])
}

export default Collection
