# Testing

Run these commands from `apps/web`.

```sh
npm run build
npm run typecheck
npx playwright install chromium
npm test
```

The Playwright configuration starts a test server on port 3100 by default. Set `PLAYWRIGHT_BASE_URL` to target an existing server and `PLAYWRIGHT_CHROMIUM_PATH` to use system Chromium.

Browser tests cover request approval and calendar changes, browser persistence, weekend-only validation, request creation and rejection, isolated scenario simulation, chart filtering, mobile layout, theme persistence, and Escape handling in dialogs.

## First frontend verification

- `npm run build` succeeded with Next.js 16.5.0.
- `npm run typecheck` passed with strict TypeScript enabled.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:3000 PLAYWRIGHT_CHROMIUM_PATH=/usr/bin/chromium npm test` passed all five tests against the production build. The suite also exercised the notifications panel, a sample policy, and restoring demo requests.
- Desktop and mobile overview captures were inspected at 1440 and 390 pixels. The mobile page measured 390 pixels wide with no page-level horizontal overflow.
