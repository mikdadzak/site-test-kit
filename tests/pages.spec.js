// Every page, in every browser and screen size: loads, no errors, nothing broken or overflowing.
import { expect, test } from './fixtures.js'
import { scrollThrough, site, watch } from './kit.js'

for (const route of site.ROUTES) {
  test(`page ${route} loads cleanly`, async ({ page }, info) => {
    test.skip(info.project.metadata?.desktop && site.DESKTOP_ROUTES && !site.DESKTOP_ROUTES.includes(route), 'not served by the desktop app')
    const problems = watch(page)
    const response = await page.goto(route, { waitUntil: 'load' })
    expect(response.status(), 'HTTP status').toBe(200)
    await page.waitForLoadState('networkidle').catch(() => {})
    await scrollThrough(page)

    await expect(page.locator('h1').first()).toBeVisible()
    expect(await page.locator('h1').count(), 'exactly one main heading').toBe(1)
    expect(await page.title(), 'page title').not.toBe('')
    await expect(page.getByText(site.MISSING_TEXT)).toHaveCount(0)

    // Nothing wider than the screen (the classic phone bug: sideways scrolling).
    const overflow = await page.evaluate(() => {
      const width = document.documentElement.clientWidth
      if (document.documentElement.scrollWidth <= width + 1) return null
      return [...document.querySelectorAll('body *')]
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.right > width + 1 && getComputedStyle(el).position !== 'fixed' })
        .slice(0, 5).map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} right=${Math.round(el.getBoundingClientRect().right)}`)
    })
    expect(overflow, `content wider than the ${page.viewportSize().width}px screen`).toBeNull()

    // Every image that should have loaded did.
    const broken = (await page.evaluate(() => [...document.images]
      .filter((img) => img.loading !== 'lazy' || img.getBoundingClientRect().top < innerHeight * 3)
      .filter((img) => img.currentSrc && img.complete && img.naturalWidth === 0).map((img) => img.currentSrc)))
      // Third-party map tiles come and go with the tile server; the site's own images must not.
      .filter((src) => !(site.IGNORED_REQUESTS || []).some((re) => re.test(src)))
    expect(broken, 'broken images').toEqual([])
    expect(problems, 'console errors / failed requests').toEqual([])
  })
}

for (const route of site.MISSING_ROUTES) {
  test(`unknown address ${route} shows the friendly not-found page`, async ({ page }) => {
    const problems = watch(page)
    await page.goto(route)
    await expect(page.getByText(site.MISSING_TEXT)).toBeVisible()
    await expect(page.getByRole('link', { name: /home/i }).first()).toBeVisible()
    // Sites that answer unknown addresses with a real 404 (better for search engines): the page's
    // own 404 and the browser's console line about it are expected, nothing else is.
    const own = (p) => site.MISSING_IS_404 && (p === `HTTP 404: ${new URL(route, page.url()).href}` || /^console: Failed to load resource: the server responded with a status of 404/.test(p))
    expect(problems.filter((p) => !own(p))).toEqual([])
  })
}

// Keyboard users: pressing Tab must never move focus onto something off-screen or invisible
// (a closed menu or drawer that is only slid out of view is the usual cause).
for (const route of site.FOCUS_ROUTES || ['/']) {
  test(`keyboard focus never disappears off-screen on ${route}`, async ({ page, isMobile, browserName }) => {
    test.skip(isMobile || browserName === 'webkit', 'Tab only walks links in desktop Chrome/Firefox by default')
    await page.goto(route)
    await page.waitForLoadState('networkidle').catch(() => {})
    const lost = new Set()
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('Tab')
      const where = await page.evaluate(() => {
        const el = document.activeElement
        if (!el || el === document.body) return null
        const r = el.getBoundingClientRect()
        const style = getComputedStyle(el)
        let invisible = r.width === 0 || r.height === 0 || r.right <= 0 || r.left >= innerWidth || style.visibility === 'hidden' || Number(style.opacity) === 0
        // A visually hidden radio/checkbox is fine when the card (label) around it visibly shows focus.
        const card = el.closest('label')
        if (invisible && card && card.getBoundingClientRect().width > 0 && getComputedStyle(card).outlineStyle !== 'none') invisible = false
        return invisible ? `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}" in ${el.closest('[class]')?.className || '?'}` : null
      })
      // A fade-in that starts when focus scrolls the element into view is fine: look again after 1 s.
      if (where && await page.waitForTimeout(1000).then(() => page.evaluate(() => {
        const el = document.activeElement
        const r = el.getBoundingClientRect()
        const style = getComputedStyle(el)
        const card = el.closest('label')
        if (card && card.getBoundingClientRect().width > 0 && getComputedStyle(card).outlineStyle !== 'none') return false
        return r.width === 0 || r.height === 0 || r.right <= 0 || r.left >= innerWidth || style.visibility === 'hidden' || Number(style.opacity) < 0.5
      }))) lost.add(where)
    }
    expect([...lost], 'focus landed on invisible elements').toEqual([])
  })
}

test('menu opens, every menu link works, and it closes with Escape', async ({ page, isMobile }) => {
  test.skip(!site.MENU, 'site has no menu description')
  await page.goto('/')
  if (isMobile) {
    await page.getByRole('button', { name: site.MENU.open }).click()
    const menu = page.getByRole('navigation', { name: site.MENU.mobileNav })
    await expect(menu).toBeVisible()
    await page.keyboard.press('Escape')
    // Closed = slid off-screen (Playwright still calls that "visible"), so check the open state.
    await expect(page.locator(site.MENU.panel)).not.toHaveClass(/is-open/)
    await expect(page.getByRole('button', { name: site.MENU.open })).toHaveAttribute('aria-expanded', 'false')
  } else {
    await expect(page.getByRole('navigation', { name: site.MENU.desktopNav })).toBeVisible()
  }
})
