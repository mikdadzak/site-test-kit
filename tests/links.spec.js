// Every link on every page goes somewhere real. Internal links are opened in a browser (this is a
// single-page app, so a bad address still answers 200 and shows the not-found page); external ones
// are fetched.
import { expect, test } from './fixtures.js'
import { site } from './kit.js'

test('no broken links anywhere on the site', async ({ browser, request, server }, info) => {
  test.setTimeout(site.LINKS_TIMEOUT || 600_000)  // big catalogues (hundreds of product pages) need longer
  const BASE = server.url
  const context = await browser.newContext()
  const page = await context.newPage()
  const sitemap = await (await request.get(`${BASE}/sitemap.xml`)).text()
  const fromSitemap = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname + new URL(m[1]).search)
  const pages = [...new Set([...site.ROUTES, ...fromSitemap])]
  const internal = new Map()  // path -> first page it was seen on
  const external = new Map()
  for (const route of pages) {
    await page.goto(`${BASE}${route}`)
    await page.waitForLoadState('networkidle').catch(() => {})
    const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => a.href))
    for (const href of hrefs) {
      const url = new URL(href)
      if (!/^https?:$/.test(url.protocol)) continue
      const own = url.origin === new URL(BASE).origin || url.hostname.replace(/^www\./, '') === new URL(site.LIVE_URL).hostname
      if (own) { if (!internal.has(url.pathname + url.search)) internal.set(url.pathname + url.search, route) }
      else if (!external.has(href)) external.set(href, route)
    }
  }
  const broken = []
  for (const [target, from] of internal) {
    if (/\.(pdf|jpe?g|png|webp|svg|xml|txt)$/i.test(target)) {
      const res = await request.get(`${BASE}${target}`, { failOnStatusCode: false })
      if (res.status() >= 400) broken.push(`${target} (HTTP ${res.status()}) on ${from}`)
      continue
    }
    await page.goto(`${BASE}${target}`)
    if (await page.getByText(site.MISSING_TEXT).count()) broken.push(`${target} shows "not found", linked from ${from}`)
  }
  const shaky = []
  for (const [href, from] of external) {
    const hostile = (site.BOT_HOSTILE_HOSTS || []).some((re) => re.test(href))
    const res = await request.get(href, { failOnStatusCode: false, timeout: 20_000, maxRedirects: 5 }).catch((e) => ({ status: () => 0, error: e.message }))
    const status = res.status()
    if (status >= 200 && status < 400) continue
    if (hostile && status !== 404 && status !== 410) { shaky.push(`${href} answered ${status || res.error} (site blocks bots; check by hand)`); continue }
    broken.push(`${href} (${status || res.error}) on ${from}`)
  }
  for (const s of shaky) info.annotations.push({ type: 'link-unverified', description: s })
  info.annotations.push({ type: 'links-checked', description: `${internal.size} internal, ${external.size} external, across ${pages.length} pages` })
  await context.close()
  expect(broken).toEqual([])
})
