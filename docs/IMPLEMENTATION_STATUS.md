# Implementation status

The `/workspace` route opens with two-step setup for Personal or Business use. Personal tracks an individual’s time-off dates and stores them separately from Business. The manager frontend is the Business workspace. It has a fixed reporting week, two weeks of chart and calendar data, request submission and review, a daily coverage comparison for either demo week, sample policies, and local appearance settings.

Pending requests show an inline staffing impact summary and can open the simulator with the team and request selected. The results show baseline and projected headcount, the staffing target, and gaps by date. Reviewers can return directly to the linked request.

The demo counts weekdays without holiday calendars. A scenario subtracts selected pending requests from current availability and compares the result with a staffing target. It does not model roles, project coverage, or multi-stage approval. Browser state is local to one browser profile.

The repository also contains workflow API routes, Supabase schemas, and an agent service. The workspace demo described here stores its data in the browser. The [feature matrix](FEATURE_MATRIX.md) tracks the distinction between demo behavior and planned production work.
