import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const URL = 'http://127.0.0.1:5173'

mkdirSync('shots', { recursive: true })

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--force-device-scale-factor=1'],
  defaultViewport: { width: 1440, height: 920 },
})

const page = await browser.newPage()
const errors = []
page.on('pageerror', (err) => errors.push(err.message))
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text())
})

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function clickByText(text) {
  return page.evaluate((needle) => {
    const button = [...document.querySelectorAll('button')].find(
      (el) => (el.textContent ?? '').includes(needle) && !el.disabled,
    )
    if (button) {
      button.click()
      return true
    }
    return false
  }, text)
}

async function hasOverlay() {
  return page.evaluate(() => Boolean(document.querySelector('.overlay')))
}

async function hasMaintenanceDialog() {
  return page.evaluate(() => Boolean(document.querySelector('.maintenance-overlay')))
}

async function resolvePending() {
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

await page.goto(URL, { waitUntil: 'networkidle0' })
await wait(300)
await clickByText('4 人')
await wait(150)
await clickByText('开始旅行')
await wait(600)

let rolls = 0
let jailShot = false
let actions = 0

for (let i = 0; i < 400; i += 1) {
  if (await hasOverlay()) break

  if (await hasMaintenanceDialog()) {
    await clickByText('确认扣除')
    await wait(600)
    continue
  }

  if (!jailShot) {
    const jail = await page.evaluate(() => {
      const el = [...document.querySelectorAll('button')].find((b) =>
        (b.textContent ?? '').includes('保释金'),
      )
      return Boolean(el)
    })
    if (jail) {
      jailShot = true
      await page.screenshot({ path: 'shots/09-jail.png' })
      console.log('captured jail state')
    }
  }

  const rolled = await clickByText('掷骰子')
  if (rolled) {
    rolls += 1
    await wait(3600)
  } else {
    await wait(250)
    continue
  }

  let result = await resolvePending()
  if (result !== 'none') actions += 1

  for (let drain = 0; drain < 12; drain += 1) {
    if (result !== 'skip' && result !== 'auction-pass') break
    await wait(300)
    result = await resolvePending()
    if (result !== 'none') actions += 1
  }

  await wait(250)
}

await wait(500)
await page.screenshot({ path: 'shots/10-gameover.png' })
const summary = await page.evaluate(() => {
  const overlay = document.querySelector('.overlay')
  const logs = [...document.querySelectorAll('.log-line')].map((el) => el.textContent)
  return {
    overlay: overlay?.textContent ?? null,
    logs,
    round: document.querySelector('.round-line')?.textContent ?? null,
  }
})

console.log(JSON.stringify({ rolls, actions, jailShot, errors, summary }, null, 2))
await browser.close()
