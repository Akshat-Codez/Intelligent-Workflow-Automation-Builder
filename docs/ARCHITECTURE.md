# Architecture

## Frontend today

- `apps/web/app` provides the Next.js entry, layout, and semantic light and dark theme variables.
- `apps/web/features/workspace.tsx` owns navigation, dialogs, and browser persistence. Hash links preserve the active view on reload.
- `apps/web/features/dashboard.tsx` and `views.tsx` render dashboard and task-specific views. Recharts renders availability from the same inputs used by the calendar.
- `apps/web/lib/demo.ts` defines the seed requests, roster, weekday counting, and coverage calculations. Pending requests affect only an explicitly selected simulation until approved.

## Target architecture

Keep Next.js as the presentation layer and introduce a FastAPI modular monolith for authorization, requests, balances, workflows, policy, simulation, and audit. Use PostgreSQL for transactional data and an outbox for notification and integration delivery. Queue processing and AI adapters can evolve around stable service contracts. Production data flows through authenticated APIs rather than the current browser store.

## Astryx components

The workspace filters, name and search inputs, review buttons, and empty states use Astryx. The LeaveOS theme extends Astryx Neutral with the current Manrope and Ivory & Champagne palette. The Hue skill preserves the earlier pine-and-paper design study. Business appearance settings also set the Astryx color mode.

From `apps/web`, run `npx astryx theme build src/themes/leaveos/leaveosTheme.ts` after changing the theme source. The theme file, generated CSS, and built module travel together. Use `npx astryx doctor --built .` after building the app.

The [LeaveOS design skill](leaveos-design/SKILL.md) records the UI’s tokens and component patterns. Its [coverage preview](leaveos-design/preview.html) illustrates the ledger with the demo roster.
