// Shared test kit for client sites.
//   SITE=example TARGET=local npx playwright test   (full suite on a local copy)
//   SITE=example TARGET=live  npx playwright test   (read-only checks on the real site)
// Locally every worker starts its own copy of the site (tests/fixtures.js).
import { defineConfig, devices } from '@playwright/test'

const SITE_NAME = process.env.SITE || 'example'
const TARGET = process.env.TARGET || 'local'
const local = TARGET === 'local'
const site = await import(`./sites/${SITE_NAME}/site.mjs`)
const browsers = /\/(pages|a11y|resilience|checkout)\.spec\.js$/

export default defineConfig({
  testDir: '.',
  testMatch: [`tests/**/*.spec.js`, `sites/${SITE_NAME}/tests/**/*.spec.js`],
  // "tests/**" also matches sites/<other>/tests: only this site's own folder may run.
  testIgnore: [new RegExp(`/sites/(?!${SITE_NAME}/)`)],
  outputDir: `reports/${SITE_NAME}/${TARGET}/artifacts`,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  retries: local ? 0 : 1,   // the live site goes over the internet: one retry for a network blip
  workers: local ? 4 : 3,   // keep live traffic modest
  fullyParallel: true,
  reporter: [['list'], ['html', { open: 'never', outputFolder: `reports/${SITE_NAME}/${TARGET}/html` }], ['json', { outputFile: `reports/${SITE_NAME}/${TARGET}/results.json` }]],
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    serviceWorkers: 'block',
  },
  metadata: { site: SITE_NAME, target: TARGET },
  projects: [
    { name: 'desktop-chrome', testMatch: browsers, use: { ...devices['Desktop Chrome'] } },
    { name: 'desktop-safari', testMatch: browsers, use: { ...devices['Desktop Safari'] } },
    { name: 'desktop-firefox', testMatch: browsers, use: { ...devices['Desktop Firefox'] } },
    { name: 'iphone', testMatch: browsers, use: { ...devices['iPhone 13'] } },
    { name: 'android-small', testMatch: browsers, use: { ...devices['Galaxy S9+'], viewport: { width: 360, height: 740 } } },
    // The packaged desktop app is the same web UI inside WKWebView (Safari's engine).
    ...(site.DESKTOP ? [{ name: 'desktop-app', testMatch: browsers, metadata: { desktop: true }, use: { ...devices['Desktop Safari'], viewport: { width: 1440, height: 900 } } }] : []),
    // Browser-free checks (APIs, headers, links, concurrency): run once, not per browser.
    { name: 'server', testMatch: /\/(api|security|concurrency|links|live)\.spec\.js$/ },
  ],
})
