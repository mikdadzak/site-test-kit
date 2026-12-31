// Shared by every site's tests: which site/target is running and page-health watchers.
export const SITE_NAME = process.env.SITE || 'example'
export const TARGET = process.env.TARGET || 'local'
export const LOCAL = TARGET === 'local'
export const site = await import(`../sites/${SITE_NAME}/site.mjs`)
export const BASE = LOCAL ? site.LOCAL_URL : site.LIVE_URL

// Records console errors, uncaught exceptions and failed requests on a page.
export function watch(page) {
  const problems = []
  const ignored = (url) => (site.IGNORED_REQUESTS || []).some((re) => re.test(url))
  // Playwright's WebKit build lacks the icons of the native <video controls> bar and logs
  // "Button failed to load, iconName = pip-placard …": the test browser's own noise, not the site's.
  page.on('console', (msg) => { if (msg.type() === 'error' && !ignored(msg.location()?.url || '') && !/^Button failed to load, iconName = [a-z-]*placard/.test(msg.text()) && !(site.IGNORED_CONSOLE || []).some((re) => re.test(msg.text()))) problems.push(`console: ${msg.text()}`) })
  page.on('pageerror', (err) => problems.push(`exception: ${err.message}`))
  page.on('requestfailed', (req) => {
    const why = req.failure()?.errorText || ''
    // Navigating away aborts in-flight requests; that is not a fault.
    if (!ignored(req.url()) && !/ERR_ABORTED|NS_BINDING_ABORTED|cancelled|Load request cancelled/i.test(why)) problems.push(`failed: ${req.url()} (${why})`)
  })
  page.on('response', (res) => { if (res.status() >= 400 && !ignored(res.url())) problems.push(`HTTP ${res.status()}: ${res.url()}`) })
  return problems
}

// Scrolls to the bottom in steps so lazy images and reveal animations load.
export async function scrollThrough(page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += Math.max(300, innerHeight * 0.8)) {
      window.scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 120))
    }
    window.scrollTo(0, document.body.scrollHeight)
    await new Promise((r) => setTimeout(r, 400))
  })
}
