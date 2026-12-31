# Site Test Kit

One set of browser tests for many websites. Each site gets a small config file, and the same checks run on all of them.

## Try it

```sh
git clone https://github.com/mikdadzak/site-test-kit.git
cd site-test-kit
npm install
npx playwright install chromium firefox webkit
npm test
```

This tests the small example site in `sites/example/`. To see the report:

```sh
npx playwright show-report reports/example/local/html
```

## What it checks

| Area | Checks |
|---|---|
| Pages, on 5 setups (Chrome, Safari, Firefox, iPhone, small Android) | Page loads, no console errors or failed requests, one main heading, no sideways scrolling, no broken images, a friendly not-found page |
| Keyboard | Focus never lands on something hidden, and the menu closes with Escape |
| Accessibility | axe-core against WCAG 2.1 AA. Serious and critical problems fail the run |
| Links | Opens every internal link and fetches every external one |
| Load | A gentle, read-only k6 test |
| Security | gitleaks, npm audit and semgrep on the site's source |

"iPhone" and "Android" are Playwright's emulated devices, not real phones.

## Commands

```sh
./run.sh example local       # browser tests on a throwaway local copy
./run.sh example live        # browser tests, load test and Lighthouse on the real site
./run.sh example security    # scans of the site's source
```

`live` needs [k6](https://k6.io) and Chrome. `security` needs gitleaks and semgrep.

Only test sites you own or have permission to test.

## Add your site

1. Copy `sites/example/` to `sites/<name>/`.
2. In `site.mjs`, set `LIVE_URL`, `ROUTES`, `MISSING_TEXT` and `MENU`.
3. Change `serve.mjs` so it starts a local copy of your site on the port it is given.
4. Put tests that only suit this site in `sites/<name>/tests/`. Name browser tests `pages`, `a11y`, `resilience` or `checkout.spec.js`, and tests that run once `api`, `security`, `concurrency` or `live.spec.js`.

Tests that place orders or send messages must skip the live site:

```js
import { LOCAL } from '../../../tests/kit.js'
test.skip(!LOCAL, 'never place orders on the live site')
```

## How it works

Every test worker starts its own copy of the site on its own port. Tests can run side by side without sharing carts, stock or rate limits.

## Licence

[MIT](LICENSE)
