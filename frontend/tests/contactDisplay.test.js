import test from 'node:test'
import assert from 'node:assert/strict'
import { tidyAddress, tidyHours, tidySiteSettings } from '../src/utils/contactDisplay.js'

test('address commas get a space; hours shorthand reads as words', () => {
  assert.equal(tidyAddress('Traffic Chowk,Begusarai,Bihar'), 'Traffic Chowk, Begusarai, Bihar')
  assert.equal(tidyAddress(' Main Road ,  Patna, '), 'Main Road, Patna')
  assert.equal(tidyHours('24*7'), 'Open 24/7')
  assert.equal(tidyHours('24 x 7'), 'Open 24/7')
  assert.equal(tidyHours('10am to 8pm, Mon to Sat'), '10am to 8pm, Mon to Sat')
  assert.equal(tidyHours(''), '')
})

test('seller information that repeats the business name is hidden', () => {
  const settings = tidySiteSettings({
    support: { businessHours: '24*7', phone: '1' },
    legal: { businessName: 'Patna Saree Handloom', sellerInformation: 'patna saree handloom ', registeredAddress: 'A,B' }
  })
  assert.equal(settings.legal.sellerInformation, '')
  assert.equal(settings.legal.registeredAddress, 'A, B')
  assert.equal(settings.support.businessHours, 'Open 24/7')
  assert.equal(settings.support.phone, '1')
  assert.equal(tidySiteSettings({ legal: { businessName: 'A', sellerInformation: 'Registered office in Patna' } }).legal.sellerInformation, 'Registered office in Patna')
})
