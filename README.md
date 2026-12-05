# LeaveOS

LeaveOS is a workforce planning and absence management platform. The first slice is an interactive manager workspace for reviewing leave and checking staffing coverage.

## Run locally

Requires Node.js 20.9 or newer.

```sh
cd apps/web
npm ci
npm run dev
```

Open http://localhost:3000. See [testing](docs/TESTING.md) for Chromium setup and checks.

## Try the demo

1. Open **Run a scenario** under **Needs attention**. Include Priya Sharma’s pending leave to see the 23 June coverage gap. Reset the scenario to clear the comparison.
2. Open **Leave requests**, select Priya’s request, and approve it. **Team calendar** now shows the reduced Product Design coverage. Reload the page to see the saved decision.
3. Use **New request** to create another request, then find it with the inbox search. **Settings → Reset demo** restores the sample requests.

The Northstar Studio demo uses a fixed June 2026 snapshot. Requests and theme persist in this browser. Production authentication, approval orchestration, company policies, and shared storage are future work.

See [project context](docs/PROJECT_CONTEXT.md), [architecture](docs/ARCHITECTURE.md), and the [roadmap](docs/ROADMAP.md).
