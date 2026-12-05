# LeaveOS component patterns

| Component | Structure and states |
| --- | --- |
| Coverage ledger | One native table with scoped team and date headers. Show the minimum under the team name, available out of total in each cell, and a meter. State a shortfall as a number with the word “short.” Use the week switcher to keep the data in view. |
| Filter group | Use Astryx SegmentedControl with a group label and short option names. Keep arrow-key selection, a visible focus ring, and a distinct selected state. |
| Request table | Lead with the employee. On narrow screens, place dates and leave type beneath the name. Keep status text and the review action accessible. Provide a clear-filters action for a filtered empty result. |
| Setup action | Use one primary action per step. Show Back on the details step and surface validation beneath the active field. |
