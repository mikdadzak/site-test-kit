// Accessibility (WCAG 2.1 AA) on every page with axe-core. Serious and critical problems fail;
// minor ones are listed in the report without failing.
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './fixtures.js'
import { scrollThrough, site } from './kit.js'

for (const route of [...site.ROUTES, ...site.MISSING_ROUTES.slice(0, 1)]) {
  test(`accessibility ${route}`, async ({ page }, info) => {
    test.skip(!['desktop-chrome', 'iphone'].includes(info.project.name), 'one desktop + one phone engine is enough for axe')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(route)
    await page.waitForLoadState('networkidle').catch(() => {})
    await scrollThrough(page)
    await page.waitForTimeout(700)  // let fade-in / stagger animations finish before measuring contrast
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    const describe = (v) => `${v.impact}: ${v.id} (${v.help}) ×${v.nodes.length}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`
    const minor = results.violations.filter((v) => !['serious', 'critical'].includes(v.impact))
    for (const v of minor) info.annotations.push({ type: 'a11y-minor', description: describe(v) })
    expect(results.violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map(describe)).toEqual([])
  })
}
