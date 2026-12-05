# LeaveOS

LeaveOS is a workforce planning and absence management platform. The frontend includes a product overview, personal planner, and manager workspace for reviewing leave and checking staffing coverage.

## Run locally

Requires Node.js 22.13 or newer for Astryx tooling.

```sh
cd apps/web
npm ci
npm run dev
```

Open http://localhost:3000 for the product overview or http://localhost:3000/workspace for setup. On first launch of the workspace, choose **Personal use** or **Business use**, then name the workspace. See [testing](docs/TESTING.md) for Chromium setup and checks.

## Try the business demo

1. Open **Run a scenario** under **Needs attention**. Include Priya Sharma’s pending leave to see the 23 June coverage gap. Reset the scenario to clear the comparison.
2. Open **Leave requests**, select Priya’s request, and choose **Check coverage**. The simulator includes her request and shows the shortfall on 23 June. Choose **Review request** to return to the decision, then approve it to see the updated baseline. **Team calendar** shows the same reduced coverage.
3. Use **New request** to create another request, then find it with the inbox search. **Settings → Reset demo** restores the sample requests.

The business demo uses a fixed June 2026 snapshot. Requests and theme persist in this browser. This demo uses browser storage. The repository also includes workflow API routes and a separate [agent service](apps/agent-core/README.md).

The personal planner starts empty. Add time-off dates to see upcoming entries, remaining working days planned, and a history. Use **Switch workspace** to change between Personal and Business. On narrow screens, **Switch workspace** is in the Business navigation menu and Settings. Personal entries have their own browser storage.

See [project context](docs/PROJECT_CONTEXT.md), [architecture](docs/ARCHITECTURE.md), and the [roadmap](docs/ROADMAP.md).
