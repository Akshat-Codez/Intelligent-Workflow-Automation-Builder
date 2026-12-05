# Architecture

## Frontend today

- `apps/web/app` provides the Next.js entry, layout, and semantic light and dark theme variables.
- `apps/web/features/workspace.tsx` owns navigation, dialogs, and browser persistence. Hash links preserve the active view on reload.
- `apps/web/features/dashboard.tsx` and `views.tsx` render dashboard and task-specific views. Recharts renders availability from the same inputs used by the calendar.
- `apps/web/lib/demo.ts` defines the seed requests, roster, weekday counting, and coverage calculations. Pending requests affect only an explicitly selected simulation until approved.

## Target architecture

Keep Next.js as the presentation layer and introduce a FastAPI modular monolith for authorization, requests, balances, workflows, policy, simulation, and audit. Use PostgreSQL for transactional data and an outbox for notification and integration delivery. Queue processing and AI adapters can evolve around stable service contracts. Production data flows through authenticated APIs rather than the current browser store.
