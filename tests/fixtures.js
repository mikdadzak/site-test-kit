// `test` for every suite: locally each worker gets its own copy of the site (see sites/<site>/serve.mjs),
// live it is the real address. Use `server` for the URL and, locally, the slot's paths.
import { spawn } from 'node:child_process'
import { test as base, expect } from '@playwright/test'
import { LOCAL, site } from './kit.js'

export { expect }

async function waitFor(url, ms = 30_000) {
  const end = Date.now() + ms
  while (Date.now() < end) {
    try { await fetch(url); return } catch { /* not listening yet (any HTTP answer, even 401, means up) */ }
    await new Promise((r) => setTimeout(r, 150))
  }
  throw new Error(`test server did not start: ${url}`)
}

export const test = base.extend({
  server: [async ({}, use, workerInfo) => {
    if (!LOCAL) return use({ url: site.LIVE_URL, live: true })
    const slot = site.slot(workerInfo.parallelIndex)
    const child = spawn('node', [site.serveScript], { env: { ...process.env, KIT_SLOT: String(slot.n) }, stdio: ['pipe', 'ignore', 'inherit'] })
    await waitFor(`${slot.url}/`)
    if (slot.desktopUrl) await waitFor(`${slot.desktopUrl}/`)
    await use({ ...slot, live: false })
    child.kill('SIGTERM')
  }, { scope: 'worker' }],
  // Projects marked { desktop: true } test the desktop-app copy when the site has one.
  baseURL: async ({ server }, use, testInfo) => use(testInfo.project.metadata?.desktop && server.desktopUrl ? server.desktopUrl : server.url),
  // Sites behind Basic Auth: the browser answers the login prompt with the test login.
  httpCredentials: async ({}, use) => use(LOCAL ? site.HTTP_CREDENTIALS : site.LIVE_HTTP_CREDENTIALS),
  // Endpoints no browser test may really call (e.g. one that emails real customers).
  page: async ({ page, baseURL, server }, use) => {
    // Sites with a login: sign in like a user would (local copies only; never on the live site).
    if (LOCAL && site.signIn && baseURL === server.url) await site.signIn(page.context().request, baseURL)
    for (const re of site.NEVER_CALL || []) {
      await page.route((url) => re.test(url.pathname), (route) => (route.request().method() === 'GET'
        ? route.continue()
        : route.fulfill({ status: 418, contentType: 'application/json', body: JSON.stringify({ detail: 'blocked by site-test-kit' }) })))
    }
    await use(page)
  },
})
