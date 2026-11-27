import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const URL = 'http://127.0.0.1:5173'

mkdirSync('shots', { recursive: true })

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--force-device-scale-factor=1'],
})

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function clickByText(page, text) {
  const clicked = await page.evaluate((needle) => {
    const button = [...document.querySelectorAll('button')].find((el) =>
      (el.textContent ?? '').includes(needle),
    )
    if (button) {
      button.click()
      return true
    }
    return false
  }, text)
  if (!clicked) throw new Error(`button not found: ${text}`)
}

async function resolvePending(page) {
  return page.evaluate(() => {
    const buttons = [...document.querySelectorAll('button')]
    const buy = buttons.find((el) => (el.textContent ?? '').trim() === '购买' && !el.disabled)
    const skip = buttons.find((el) => (el.textContent ?? '').includes('放弃拍卖') && !el.disabled)
    const cont = buttons.find((el) => (el.textContent ?? '').trim() === '继续' && !el.disabled)
    const card = buttons.find((el) => (el.textContent ?? '').trim() === '确定' && !el.disabled)
    const auctionPass = buttons.find(
      (el) => (el.textContent ?? '').includes('放弃竞拍') && !el.disabled,
    )
    if (buy) {
      buy.click()
      return 'buy'
    }
    if (skip) {
      skip.click()
      return 'skip'
    }
    if (cont) {
      cont.click()
      return 'continue'
    }
    if (card) {
      card.click()
      return 'card'
    }
    if (auctionPass) {
      auctionPass.click()
      return 'auction-pass'
    }
    return 'none'
  })
}

// ---------------- desktop ----------------
const page = await browser.newPage()
page.on('pageerror', (err) => console.log('[pageerror]', err.message))
page.on('console', (msg) => {
  if (msg.type() === 'error') console.log('[console.error]', msg.text())
})
await page.setViewport({ width: 1440, height: 920 })
await page.goto(URL, { waitUntil: 'networkidle0' })
await wait(400)
await page.screenshot({ path: 'shots/01-setup.png' })

await clickByText(page, '4 人')
await wait(200)
await clickByText(page, '开始旅行')
await wait(800)
await page.screenshot({ path: 'shots/02-board.png' })

await clickByText(page, '掷骰子')
await wait(280)
await page.screenshot({ path: 'shots/03b-moving.png' })
await wait(3400)
await page.screenshot({ path: 'shots/03-roll.png' })

let resolved = await resolvePending(page)
for (let drain = 0; drain < 12; drain += 1) {
  if (resolved !== 'skip' && resolved !== 'auction-pass') break
  await wait(300)
  resolved = await resolvePending(page)
}
await wait(600)
await clickByText(page, '掷骰子')
await wait(3600)
await page.screenshot({ path: 'shots/04-second-turn.png' })

await page.setViewport({ width: 1280, height: 800 })
await wait(500)
await page.screenshot({ path: 'shots/05-1280.png' })

// ---------------- mobile ----------------
const mobile = await browser.newPage()
mobile.on('pageerror', (err) => console.log('[mobile pageerror]', err.message))
await mobile.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true })
await mobile.goto(URL, { waitUntil: 'networkidle0' })
await wait(400)
await mobile.screenshot({ path: 'shots/06-mobile-setup.png', fullPage: true })

await clickByText(mobile, '开始旅行')
await wait(800)
await mobile.screenshot({ path: 'shots/07-mobile-board.png', fullPage: true })

await clickByText(mobile, '掷骰子')
await wait(1600)
await mobile.screenshot({ path: 'shots/08-mobile-roll.png', fullPage: true })

// ---------------- tablet ----------------
const tablet = await browser.newPage()
await tablet.setViewport({ width: 1024, height: 768 })
await tablet.goto(URL, { waitUntil: 'networkidle0' })
await wait(400)
await tablet.screenshot({ path: 'shots/11-tablet-setup.png' })
await clickByText(tablet, '开始旅行')
await wait(800)
await tablet.screenshot({ path: 'shots/12-tablet-board.png', fullPage: true })

await browser.close()
console.log('screenshots ready')
