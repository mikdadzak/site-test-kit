// Example site: copy this folder to sites/<name>/ and change the values.
import os from 'node:os'
import path from 'node:path'

export const REPO = path.resolve(import.meta.dirname, 'public')  // the site's source, for the security scans
export const LIVE_URL = 'https://example.com'                    // your own site only

// Every test worker gets its own copy of the site on its own port, so tests never share state.
export function slot(n = 0) {
  const port = 8711 + n * 10
  return { n, port, url: `http://127.0.0.1:${port}`, runtime: path.join(os.tmpdir(), 'site-test-kit', `example-${n}`) }
}
export const serveScript = path.join(import.meta.dirname, 'serve.mjs')

export const ROUTES = ['/', '/about']
export const MISSING_ROUTES = ['/this-page-does-not-exist']
export const MISSING_TEXT = 'We could not find that page.'
export const MISSING_IS_404 = true
export const FOCUS_ROUTES = ['/']
export const LIGHTHOUSE = ['/', '/about']
export const MENU = { open: 'Open menu', mobileNav: 'Main', desktopNav: 'Main', panel: '#menu' }

// Requests that may fail without failing a test, and hosts that turn automated checks away.
export const IGNORED_REQUESTS = [/google-analytics|googletagmanager/]
export const BOT_HOSTILE_HOSTS = [/instagram\.com/, /facebook\.com/, /wa\.me/]
