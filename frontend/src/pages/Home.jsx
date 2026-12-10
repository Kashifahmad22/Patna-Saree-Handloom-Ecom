import { useContext, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ShopContext } from '../context/ShopContext'
import CampaignCard from '../components/CampaignCard'
import Hero from '../components/Hero'
import OccasionGrid from '../components/OccasionGrid'
import OptimizedImage from '../components/OptimizedImage'
import ProductRail, { ScrollRail } from '../components/ProductRail'
import ReviewsStrip from '../components/ReviewsStrip'
import ShopByPrice from '../components/ShopByPrice'
import TrustStrip from '../components/TrustStrip'
import { campaigns } from '../config/campaigns'
import { getProductImage } from '../utils/productDisplay'
import { catalogueState, storefrontNavigation } from '../config/productCategories'
import { resolveProductCategory } from '../config/canonicalCategories'

const CategoryMotif = () => (
  <svg className='category-circle__motif' viewBox='0 0 64 64' aria-hidden='true' focusable='false'>
    <g fill='none' stroke='currentColor' strokeWidth='1.4'>
      <path d='M32 6 38 26 58 32 38 38 32 58 26 38 6 32 26 26Z' />
      <circle cx='32' cy='32' r='6' />
      <circle cx='32' cy='32' r='25' strokeDasharray='1 5' />
    </g>
  </svg>
)

const Home = () => {
  const { products, productsLoading, productsError, refreshProducts, siteSettings, backendUrl } = useContext(ShopContext)

  const categories = useMemo(() => storefrontNavigation(products, catalogueState({ productsLoading, productsError }))
    .map(category => {
      const product = category.status === 'available'
        ? products.find(item => resolveProductCategory(item).category?.slug === category.slug && getProductImage(item))
          || (category.product && getProductImage(category.product) ? category.product : null)
        : null
      return { name: category.label, slug: category.slug, status: category.status, path: `/category/${category.slug}`, product }
    }), [products, productsLoading, productsError])

  // Fabric circles extend the category row, each led by a real product photo.
  const fabrics = useMemo(() => [...new Set(
    products.map(product => product.details?.fabric).filter(value => typeof value === 'string' && value.trim())
  )].map(name => ({
    name,
    product: products.find(item => item.details?.fabric === name && getProductImage(item))
  })).filter(item => item.product).slice(0, 8), [products])

  const campaignProducts = campaigns.map(campaign => ({
    campaign,
    product: products.find(product => (product.collections || []).includes(campaign.collectionTag) && getProductImage(product))
  })).filter(item => item.product)

  const newArrivals = products.slice(0, 10)
  const featured = products.filter(product => product.bestseller || product.fastSelling).slice(0, 10)

  return (
    <main className='home-page'>
      <Hero slides={siteSettings.heroSlides} products={products} brand={siteSettings.brand} />

      <section className='shop-section shop-section--categories' aria-labelledby='home-categories-heading'>
        <div className='shop-heading shop-heading--center'>
          <div>
            <p className='shop-heading__kicker'>Celebrate every occasion in style</p>
            <h2 id='home-categories-heading'>Shop by <span>Category</span></h2>
          </div>
        </div>
        <ScrollRail label='Shop by category' className='scroll-rail--circles'>
          {categories.map(({ name, slug, status, path, product }) => {
            if (status === 'upcoming') {
              return (
                <div key={slug} className='category-circle category-circle--upcoming'>
                  <span className='category-circle__image'><CategoryMotif /></span>
                  <span className='category-circle__name'>{name}</span>
                  <span className='sr-only'> – </span>
                  <span className='coming-soon-badge'>Coming soon</span>
                </div>
              )
            }
            const image = product ? getProductImage(product) : null
            return (
              <Link key={slug} to={path} className='category-circle'>
                <span className='category-circle__image'>
                  {image
                    ? <OptimizedImage src={image.url} alt='' widths={[160, 240, 320]} sizes='140px' />
                    : <CategoryMotif />}
                </span>
                <span className='category-circle__name'>{name}</span>
                <span className='category-circle__cta'>Shop now</span>
              </Link>
            )
          })}
          {fabrics.map(({ name, product }) => {
            const image = getProductImage(product)
            return (
              <Link key={name} to={`/collection?fabric=${encodeURIComponent(name)}`} className='category-circle'>
                <span className='category-circle__image'>
                  <OptimizedImage src={image.url} alt='' widths={[160, 240, 320]} sizes='140px' />
                </span>
                <span className='category-circle__name'>{name}</span>
                <span className='category-circle__cta'>Shop now</span>
              </Link>
            )
          })}
        </ScrollRail>
      </section>

      {productsError && (
        <div role='alert' className='home-alert'>
          <p>The catalogue could not be loaded, so category availability is unknown. Please try again.</p>
          <button type='button' onClick={refreshProducts} className='button button--wine mt-3'>Try again</button>
        </div>
      )}

      <OccasionGrid products={products} />

      <ShopByPrice products={products} />

      <ProductRail id='home-new-heading' title='New' highlight='Arrivals' products={newArrivals}
        to='/collection?sort=newest' linkLabel='View all products' />

      {campaignProducts.length > 0 && (
        <section className='shop-section' aria-labelledby='home-festive-heading'>
          <div className='shop-heading shop-heading--split'>
            <div>
              <p className='shop-heading__eyebrow'>Made for the season</p>
              <h2 id='home-festive-heading'>Festive <span>Collections</span></h2>
            </div>
          </div>
          <div className='campaign-grid'>
            {campaignProducts.map(({ campaign, product }) => (
              <CampaignCard key={campaign.slug} campaign={campaign} product={product} />
            ))}
          </div>
        </section>
      )}

      <ProductRail id='home-featured-heading' title='Our Featured' highlight='Collection' products={featured}
        to='/collection' linkLabel='View all products' />

      {!productsLoading && !productsError && products.length === 0 && (
        <div className='catalogue-empty'>
          <p className='eyebrow'>{siteSettings.brand.publicName}</p>
          <h2>Our online collection is taking shape.</h2>
          <p>Our catalogue is being updated. Please check back soon.</p>
          <Link to='/contact' className='button button--wine'>Contact us</Link>
        </div>
      )}

      {productsLoading && (
        <div className='home-skeleton' role='status' aria-label='Loading the latest catalogue'>
          {Array.from({ length: 4 }, (_, index) => <span key={index} className='home-skeleton__card' />)}
        </div>
      )}

      <ReviewsStrip backendUrl={backendUrl} />
      <TrustStrip settings={siteSettings} />
    </main>
  )
}

export default Home
