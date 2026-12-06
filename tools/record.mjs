// Records scripted shots of the app as MP4s (CDP screencast → ffmpeg), 1920×1080.
// node tools/record.mjs <baseUrl> <outDir> [shot...]
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync, rmSync } from 'node:fs'

const [base = 'http://localhost:5173/', out = 'video/assets/clips', ...only] = process.argv.slice(2)
const W = 1920, H = 1080
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

async function record(name, fn) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] })
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
  const ctx = { page, base, wait, act: (code) => page.evaluate(code) }
  await fn.setup?.(ctx)
  const cdp = await page.context().newCDPSession(page)
  const frames = []
  cdp.on('Page.screencastFrame', async (f) => {
    frames.push({ data: Buffer.from(f.data, 'base64'), t: f.metadata.timestamp })
    await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: W, maxHeight: H, everyNthFrame: 1 })
  const t0 = Date.now() / 1000
  await fn.run(ctx)
  const t1 = Date.now() / 1000
  await cdp.send('Page.stopScreencast')
  await browser.close()
  const dir = `${out}/_${name}`
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  let list = ''
  frames.forEach((f, i) => {
    writeFileSync(`${dir}/${String(i).padStart(5, '0')}.jpg`, f.data)
    const next = i + 1 < frames.length ? frames[i + 1].t : t1
    const dur = Math.max(0.001, next - Math.max(f.t, i === 0 ? t0 : f.t))
    list += `file '${String(i).padStart(5, '0')}.jpg'\nduration ${dur.toFixed(4)}\n`
  })
  list += `file '${String(frames.length - 1).padStart(5, '0')}.jpg'\n`
  writeFileSync(`${dir}/list.txt`, list)
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', `${dir}/list.txt`, '-vf', `fps=30,scale=${W}:${H}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', `${out}/${name}.mp4`])
  rmSync(dir, { recursive: true, force: true })
  console.log(`${name}: ${frames.length} frames, ${(t1 - t0).toFixed(1)} s`)
}

const room = async ({ page, base, wait }, scenario = 'pillar-hall') => {
  await page.goto(base + '#/room')
  await page.waitForSelector('.sm-seat', { timeout: 20000 })
  if (scenario !== 'pillar-hall') await page.locator('select').first().selectOption(scenario)
  await wait(2500)
}
const seat = (page, id) => page.locator(`.sm-seat[aria-label^="${id}:"]`).click()

const shots = {
  // Overview of the measured room, then into one seat's eyes.
  measure: {
    setup: (c) => room(c),
    async run({ page, wait }) {
      await wait(1500)
      await seat(page, 'R11-C3')
      await wait(2500)
      await page.getByRole('button', { name: 'Selected seat' }).click()
      await wait(3500)
      await page.getByRole('button', { name: 'Overview' }).click()
      await wait(2500)
    },
  },
  // Break the room: a pillar glides across, the sun moves, the AC comes on.
  break: {
    setup: (c) => room(c, 'noisy-ac'),
    async run({ page, wait, act }) {
      await act(() => { const { useStore } = window.__percept; useStore.getState().editRoom((r) => { const ac = r.noise.find((n) => n.id === 'ac'); if (ac) ac.on = false }) })
      await wait(1200)
      await page.getByRole('button', { name: 'Add pillar' }).click()
      await wait(600)
      for (let i = 0; i <= 40; i++) {
        await act((k) => { const { useStore, edits } = window.__percept; const s = useStore.getState(); const id = s.room.occluders.at(-1).id; s.editRoom((r) => edits.moveOccluder(r, id, -2.4 + k * 0.08, 5.2)) }, i)
        await wait(70)
      }
      await wait(800)
      for (let i = 0; i <= 30; i++) {
        await act((k) => window.__percept.useStore.getState().editRoom((r) => { r.timeOfDay = 9 + k * 0.25 }), i)
        await wait(60)
      }
      await wait(600)
      for (let db = 45; db <= 74; db += 1) {
        await act((v) => { const { useStore, edits } = window.__percept; useStore.getState().editRoom((r) => edits.setAc(r, v)) }, db)
        await wait(60)
      }
      await wait(2000)
    },
  },
  // Compile: the slide re-lays itself out, the heatmap goes yellow, the four columns.
  compile: {
    setup: (c) => room(c),
    async run({ page, wait }) {
      await wait(1500)
      await page.getByRole('button', { name: 'Compile for this room' }).click()
      await wait(4000)
      await page.locator('.compare').scrollIntoViewIfNeeded()
      await wait(1500)
      await page.locator('.col-average').click()
      await wait(2500)
      await page.locator('.col-percept').click()
      await wait(2500)
    },
  },
  // Seat POV before → after for the seat behind the pillar.
  pov: {
    setup: async (c) => {
      await room(c, 'full-house')
      await seat(c.page, 'R13-C2')
      await c.wait(1500)
    },
    async run({ page, wait }) {
      await wait(1500)
      await page.getByRole('button', { name: 'After', exact: true }).click()
      await wait(3000)
      await page.getByRole('button', { name: 'Before', exact: true }).click()
      await wait(1500)
      await page.getByRole('button', { name: 'After', exact: true }).click()
      await wait(2000)
    },
  },
  // The coverage report in the impossible corner.
  report: {
    setup: (c) => room(c, 'impossible'),
    async run({ page, wait }) {
      await wait(1200)
      await page.getByRole('button', { name: /still below/ }).click()
      await wait(4500)
      await page.mouse.wheel(0, 300)
      await wait(2000)
    },
  },
  // Your own deck: upload, compile, results.
  deck: {
    async setup({ page, base, wait }) {
      await page.goto(base + '#/test')
      await wait(1500)
    },
    async run({ page, wait }) {
      await wait(800)
      await page.getByRole('button', { name: /Physics lecture/ }).click()
      await page.waitForSelector('.thumbs')
      await wait(1500)
      await page.locator('.thumb').nth(1).click()
      await wait(1200)
      await page.locator('.slide .el-equation').first().click()
      await wait(1000)
      await page.getByRole('button', { name: 'Compile for this room' }).click()
      await page.waitForSelector('.results')
      await wait(3500)
    },
  },
}

for (const [name, fn] of Object.entries(shots)) if (!only.length || only.includes(name)) await record(name, fn)
