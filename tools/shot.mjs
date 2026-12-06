// Screenshot helper: node tools/shot.mjs <url> <out.png> [clickSeat]
import { chromium } from 'playwright'
const [url = 'http://localhost:5173/', out = 'shot.png', action = ''] = process.argv.slice(2)
const browser = await chromium.launch({ args: ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 })
const logs = []
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && logs.push(`${m.type()}: ${m.text()}`))
page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`))
await page.goto(url)
await page.waitForTimeout(2500)
for (const step of action.split(';').filter(Boolean)) {
  const [kind, arg] = step.split(':')
  if (kind === 'seat') await page.locator(`.sm-seat[aria-label^="${arg}:"]`).click()
  if (kind === 'click') await page.getByRole('button', { name: arg }).first().click()
  if (kind === 'select') await page.locator('select').first().selectOption(arg)
  if (kind === 'wait') await page.waitForTimeout(+arg)
  await page.waitForTimeout(700)
}
await page.waitForTimeout(800)
await page.screenshot({ path: out, fullPage: false })
console.log(logs.slice(0, 15).join('\n') || 'no console errors')
await browser.close()
