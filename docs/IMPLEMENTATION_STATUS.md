# Implementation status

The manager frontend is the first implemented slice. It has a fixed reporting week, two weeks of chart and calendar data, request submission and review, a five-day coverage comparison, sample policies, and local appearance settings.

The demo counts weekdays without holiday calendars. A scenario subtracts selected pending requests from current availability and compares the result with a staffing target. It does not model roles, project coverage, or multi-stage approval. Browser state is local to one browser profile.

The repository has no existing backend, database migrations, integrations, or CI pipeline. The [feature matrix](FEATURE_MATRIX.md) tracks the distinction between demo behavior and planned production work.
