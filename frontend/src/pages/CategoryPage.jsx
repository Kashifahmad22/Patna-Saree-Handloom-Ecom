import { useContext } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ShopContext } from '../context/ShopContext'
import { storefrontCategories, isUpcomingStorefrontCategory } from '../config/productCategories'
import { resolveCategorySlug } from '../config/canonicalCategories'
import PageHeading from '../components/PageHeading'
import Collection from './Collection'

const CategoryPage = () => {
  const { categorySlug } = useParams()
  const { products, productsLoading, productsError, refreshProducts } = useContext(ShopContext)
  // Legacy slugs (e.g. suit-pants) resolve to their canonical category; unknown slugs fall through to the collection.
  const canonicalSlug = resolveCategorySlug(categorySlug)?.category.slug
  const upcomingCandidate = storefrontCategories.find(category => category.slug === canonicalSlug && !category.alwaysAvailable)

  if (!upcomingCandidate) return <Collection mode='category' />
  if (productsLoading) {
    return <main className='collection-page'><p role='status' className='py-20 text-center text-sm text-stone-600'>Loading…</p></main>
  }
  // Without a loaded catalogue we cannot tell an empty category from a failed request, so never say "Coming soon".
  if (productsError) {
    return (
      <main className='collection-page'>
        <PageHeading eyebrow='PSH Sarees & Ethnic Wear' title={upcomingCandidate.label}
          intro={<span role='alert'>We could not load this category right now. Please check your connection and try again.</span>}>
          <div className='page-heading__actions'>
            <button type='button' onClick={refreshProducts} className='button button--wine'>Try again</button>
            <Link to='/category/sarees' className='button button--outline'>Shop sarees</Link>
            <Link to='/' className='button button--outline'>Back to home</Link>
          </div>
        </PageHeading>
      </main>
    )
  }
  if (!isUpcomingStorefrontCategory(canonicalSlug, products)) return <Collection mode='category' />

  return (
    <main className='collection-page'>
      <PageHeading eyebrow='PSH Sarees & Ethnic Wear' title={upcomingCandidate.label}
        intro={`Our ${upcomingCandidate.label.toLowerCase()} collection is being prepared. In the meantime, explore what is available now.`}>
        <p className='page-heading__badge'><span className='coming-soon-badge'>Coming soon</span></p>
        <div className='page-heading__actions'>
          <Link to='/category/sarees' className='button button--wine'>Shop sarees</Link>
          <Link to='/' className='button button--outline'>Back to home</Link>
        </div>
      </PageHeading>
    </main>
  )
}

export default CategoryPage
