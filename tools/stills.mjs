// POV stills for the video hook: front row vs behind the pillar, before and after (pillar hall).
import { chromium } from 'playwright'
const base = process.argv[2] ?? 'http://localhost:5173/'
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 })
await page.goto(base + '#/room')
await page.waitForSelector('.sm-seat')
await page.waitForTimeout(2500)
for (const seat of ['R1-C6', 'R11-C3']) {
  await page.locator(`.sm-seat[aria-label^="${seat}:"]`).click()
  await page.waitForTimeout(1500)
  for (const when of ['Before', 'After']) {
    await page.getByRole('button', { name: when, exact: true }).click()
    await page.waitForTimeout(1200)
    await page.locator('.pov-stage').screenshot({ path: `video/assets/stills/pov-${seat}-${when.toLowerCase()}.png` })
    const idc = await page.locator('.inspector .big-delta').innerText()
    console.log(seat, when, idc.replace(/\s+/g, ' '))
  }
}
await browser.close()
