// Run with:  npm test   (uses Node's built-in test runner; no extra packages)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HIDDEN, HIDDEN_EMAIL, hasContact, hasPhone, maskContacts, maskPhones } from './copyGuard.js'

test('phone numbers in the usual shapes are hidden', () => {
  for (const n of ['5125550187', '(512) 555-0187', '512-555-0187', '+1 (512) 555-0187', '+91 63604 42520', '+916360442520', '91 6360442520', '1-512-555-0187']) {
    assert.equal(maskPhones(n), HIDDEN, n)
    assert.ok(hasPhone(n), n)
  }
})

test('a number inside a sentence is hidden and the rest is kept', () => {
  assert.equal(maskPhones('Call Kavya on +1 (512) 555-0187 after 6 PM.'), `Call Kavya on ${HIDDEN} after 6 PM.`)
  assert.equal(maskPhones('Home 512-555-0187, work 408-555-0162'), `Home ${HIDDEN}, work ${HIDDEN}`)
})

test('names, ids, dates, money and short numbers are left alone', () => {
  for (const t of ['Kavya Menon', 'MT-1024', 'TX-4101', 'TP-5001', '2026-12-01', '2026-12-01 06:05:47', '$12,345.67', '$1,234,567', '42', '555-0187', '123-45-6789', 'kavya.m@example.com', '']) {
    assert.equal(maskPhones(t), t, t)
    assert.equal(hasPhone(t), false, t)
  }
})

test('missing values are safe', () => {
  assert.equal(maskPhones(undefined), '')
  assert.equal(maskPhones(null), '')
  assert.equal(hasPhone(undefined), false)
})

test('email addresses are hidden too, and the rest of the text is kept', () => {
  assert.equal(maskContacts('Mail tara.s+x@example.co.in now'), `Mail ${HIDDEN_EMAIL} now`)
  assert.equal(maskContacts('a@b.com, 512-555-0187'), `${HIDDEN_EMAIL}, ${HIDDEN}`)
  assert.ok(hasContact('kavya.m@example.com'))
  assert.equal(hasContact('Kavya Menon MT-1024 $1,200'), false)
})
