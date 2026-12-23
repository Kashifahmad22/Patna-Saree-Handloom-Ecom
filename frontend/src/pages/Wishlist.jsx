import { useContext, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ShopContext } from '../context/ShopContext'
import ProductItem from '../components/ProductItem'
import EmptyState from '../components/EmptyState'
import PageHeading from '../components/PageHeading'
import { useWishlist } from '../utils/wishlist'

const Wishlist = () => {
  const { products, productsLoading, getProductById } = useContext(ShopContext)
  const { ids, remove } = useWishlist()
  const [fetched, setFetched] = useState({})

  // Saved items outside the loaded catalogue page are fetched one by one; unpublished ones simply drop out.
  useEffect(() => {
    if (productsLoading) return
    const known = new Set(products.map(product => product._id))
    const missing = ids.filter(id => !known.has(id) && !(id in fetched))
    if (missing.length === 0) return
    let cancelled = false
    Promise.all(missing.map(id => getProductById(id).then(product => [id, product]).catch(() => [id, null])))
      .then(entries => { if (!cancelled) setFetched(current => ({ ...current, ...Object.fromEntries(entries) })) })
    return () => { cancelled = true }
  }, [ids, products, productsLoading, getProductById, fetched])

  const byId = new Map(products.map(product => [product._id, product]))
  const items = ids.map(id => byId.get(id) || fetched[id]).filter(Boolean)
  const pending = productsLoading || ids.some(id => !byId.has(id) && !(id in fetched))

  return (
    <main className='wishlist-page'>
      <PageHeading eyebrow='Saved for later' title='Your wishlist'
        intro={ids.length === 0 ? 'Tap the heart on any piece to save it here.' : `${items.length} ${items.length === 1 ? 'piece' : 'pieces'} saved on this device.`} />

      {ids.length === 0 && (
        <EmptyState icon='heart' title='Your wishlist is empty' text='Save sarees you love and come back to them any time.'>
          <Link to='/collection?sort=newest' className='button button--wine'>Browse new arrivals</Link>
        </EmptyState>
      )}

      {items.length > 0 && (
        <div className='product-grid product-grid--collection'>
          {items.map(product => (
            <div key={product._id} className='wishlist-grid__item'>
              <ProductItem product={product} />
              <button type='button' className='wishlist-grid__remove' onClick={() => remove(product._id)}>
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      {pending && ids.length > 0 && <p role='status' className='py-6 text-center text-sm text-stone-600'>Loading your saved pieces…</p>}
    </main>
  )
}

export default Wishlist
