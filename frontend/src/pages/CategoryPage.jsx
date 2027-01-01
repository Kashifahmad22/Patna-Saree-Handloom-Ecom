import { useContext } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ShopContext } from '../context/ShopContext'
import { storefrontNavigation } from '../config/productCategories'
import { resolveCategorySlug } from '../config/canonicalCategories'
import PageHeading from '../components/PageHeading'
import Collection from './Collection'

const CategoryPage = () => {
  const { categorySlug } = useParams()
  const { products, productsLoading, productsError, refreshProducts } = useContext(ShopContext)
  // Legacy slugs (e.g. suit-pants) resolve to their canonical category; unknown slugs fall through to the collection.
  const category = resolveCategorySlug(categorySlug)?.category
  const hasProducts = storefrontNavigation(products).some(({ slug }) => slug === category?.slug)

  if (!category || productsLoading || hasProducts) return <Collection mode='category' />

  // Empty categories are not linked anywhere; this is for old links and typed addresses.
  // Without a loaded catalogue we cannot tell an empty category from a failed request.
  return (
    <main className='collection-page'>
      <PageHeading eyebrow='PSH Sarees & Ethnic Wear' title={category.label}
        intro={productsError
          ? <span role='alert'>We could not load this category right now. Please check your connection and try again.</span>
          : `There are no ${category.label.toLowerCase()} in the store right now.`}>
        <div className='page-heading__actions'>
          {productsError && <button type='button' onClick={refreshProducts} className='button button--wine'>Try again</button>}
          <Link to='/collection' className={`button ${productsError ? 'button--outline' : 'button--wine'}`}>Browse all products</Link>
          <Link to='/' className='button button--outline'>Back to home</Link>
        </div>
      </PageHeading>
    </main>
  )
}

export default CategoryPage
