// Measures re-measure latency for a few break-the-room interactions.
import { chromium } from 'playwright'
const url = process.argv[2] ?? 'http://localhost:5173/'
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
await page.goto(url)
await page.waitForTimeout(2500)
const read = async () => (await page.locator('.timing dd').innerText()).split('\n')[0]
const results = []
await page.locator('select').first().selectOption('glare')
await page.waitForTimeout(1500)
results.push(['load glare', await read()])
const time = page.locator('input[type=range]').first()
await time.focus()
for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowRight')
await page.waitForTimeout(400)
results.push(['time slider ×8', await read()])
await page.getByRole('button', { name: 'Add pillar' }).click()
await page.waitForTimeout(400)
results.push(['add pillar', await read()])
const ac = page.locator('input[type=range]').nth(1)
await ac.focus()
for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowRight')
await page.waitForTimeout(400)
results.push(['AC slider ×10', await read()])
console.log(results.map((r) => r.join(': ')).join('\n'))
console.log(errors.length ? errors.join('\n') : 'no errors')
await browser.close()
