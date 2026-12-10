import { expect, test, type Page } from '@playwright/test'

const DEPOSIT = '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed' // must match VITE_DEPOSIT_ADDRESS in CI
const MY_ADDR = '0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359'
const TX = '0x' + 'ab'.repeat(32)

async function mockNetwork(page: Page) {
  await page.route('**/data-api.binance.vision/**', (r) => r.fulfill({ json: { symbol: 'BNBUSDT', price: '600.00000000' } }))
  await page.route('**/api.coinbase.com/**', (r) => r.fulfill({ json: { data: { amount: '601.00', currency: 'USD' } } }))
  await page.route('**/api.coingecko.com/**', (r) => r.fulfill({ json: { binancecoin: { usd: 600.5 } } }))
}

test('full manual buy flow: amount -> address -> pay -> submit', async ({ page }) => {
  await mockNetwork(page)
  let submitted: Record<string, unknown> | undefined
  await page.route('**/api/orders', async (r) => {
    submitted = JSON.parse(r.request().postData() ?? '{}')
    await r.fulfill({ json: { ok: true } })
  })

  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Buy USDT with BNB')
  await page.getByRole('radio', { name: /^100\s?USDT/ }).click()
  await page.getByRole('button', { name: /Continue with 100/ }).click()

  const addr = page.getByLabel(/wallet address/i)
  await addr.fill('0x123')
  await addr.blur()
  await expect(page.getByText(/valid BNB Smart Chain address/i)).toBeVisible()
  await addr.fill(DEPOSIT)
  await expect(page.getByText(/our deposit address/i)).toBeVisible() // can't pay yourself
  await addr.fill(MY_ADDR)
  const lock = page.getByRole('button', { name: /Lock rate/ })
  await expect(lock).toBeDisabled() // needs the confirmation checkbox
  await page.getByRole('checkbox').check()
  await lock.click()

  await page.waitForURL(/\/pay\/OD-[0-9A-Z]{6}$/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Send 0.168210 BNB')
  await expect(page.getByText(DEPOSIT, { exact: true }).first()).toBeVisible()
  await expect(page.getByAltText(/QR code/i)).toBeVisible()

  await page.getByLabel(/Transaction hash/i).fill(`https://bscscan.com/tx/${TX}`)
  await page.getByRole('button', { name: /I've sent the payment/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Order received')
  expect(submitted).toMatchObject({ usdt: 100, receiveAddress: MY_ADDR, txHash: TX, bnbWei: '168210000000000000' })

  await page.goto('/orders')
  await expect(page.getByText('Submitted', { exact: true })).toBeVisible()
})

test('submission failure keeps the user safe and offers a copyable summary', async ({ page }) => {
  await mockNetwork(page)
  await page.route('**/api/orders', (r) => r.fulfill({ status: 502, json: { error: 'delivery_failed' } }))
  await page.goto('/')
  await page.getByRole('radio', { name: /^50\s?USDT/ }).click()
  await page.getByRole('button', { name: /Continue with 50/ }).click()
  await page.getByLabel(/wallet address/i).fill(MY_ADDR)
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: /Lock rate/ }).click()
  await page.getByLabel(/Transaction hash/i).fill(TX)
  await page.getByRole('button', { name: /I've sent the payment/ }).click()
  await expect(page.getByText(/could not reach the order desk/i)).toBeVisible()
  await expect(page.getByText(/OTC-Den order OD-/)).toBeVisible()
})

test('quotes are paused when price sources disagree', async ({ page }) => {
  await page.route('**/data-api.binance.vision/**', (r) => r.fulfill({ json: { price: '600' } }))
  await page.route('**/api.coinbase.com/**', (r) => r.fulfill({ json: { data: { amount: '700' } } }))
  await page.route('**/api.coingecko.com/**', (r) => r.fulfill({ json: { binancecoin: { usd: 601 } } }))
  await page.goto('/')
  await expect(page.getByText(/sources disagree/i)).toBeVisible()
  await expect(page.getByRole('button', { name: /Choose an amount/ })).toBeDisabled()
})

test('static pages render', async ({ page }) => {
  await page.goto('/terms')
  await expect(page.getByRole('heading', { name: /Terms/i })).toBeVisible()
  await page.goto('/orders')
  await expect(page.getByText(/No orders on this device yet/i)).toBeVisible()
  await page.goto('/pay/OD-AAAAAA')
  await expect(page.getByText(/Order not found on this device/i)).toBeVisible()
})
