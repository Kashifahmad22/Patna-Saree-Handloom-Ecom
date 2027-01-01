export const ADMIN_NAV = [
  { group: 'Overview', items: [
    { to: '/', label: 'Dashboard', icon: 'dashboard', end: true }
  ] },
  { group: 'Catalogue', items: [
    { to: '/add', label: 'Add product', icon: 'plus' },
    { to: '/list', label: 'Products', icon: 'box' },
    { to: '/sales', label: 'Run a sale', icon: 'percent' },
    { to: '/coupons', label: 'Coupons', icon: 'tag' },
    { to: '/poster', label: 'Product poster', icon: 'image' }
  ] },
  { group: 'Sales', items: [
    { to: '/orders', label: 'Orders', icon: 'orders' },
    { to: '/payment-exceptions', label: 'Payment exceptions', icon: 'alert' },
    { to: '/complaints', label: 'Complaints', icon: 'alert' },
    { to: '/reviews', label: 'Reviews', icon: 'star' },
    { to: '/subscribers', label: 'Subscribers', icon: 'mail' }
  ] },
  { group: 'Store', items: [
    { to: '/settings', label: 'Storefront settings', icon: 'settings' }
  ] }
]
