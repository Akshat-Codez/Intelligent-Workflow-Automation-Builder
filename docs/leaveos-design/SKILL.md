---
name: leaveos-design
description: "This skill should be used when the user explicitly says 'LeaveOS style', 'LeaveOS design', '/leaveos-design', or directly asks to use/apply the LeaveOS design system. NEVER trigger automatically for generic UI or design tasks."
version: 1.0.0
---

# LeaveOS design

This skill records the pine-and-paper design study. The current app uses the Ivory & Champagne theme and applies the ledger patterns below.

Use the local Manrope variable font defined in the Astryx theme’s font stylesheet. Read [platform mapping](references/platform-mapping.md) before editing.

## Design philosophy

Treat time off and staffing like a well-kept ledger. Give dates, staff counts, and decisions a predictable structure. Reserve amber for a shortfall that someone may need to address.

## Craft rules

- Lead with the date range or job-to-do and keep decisions near their supporting data.
- Keep team labels and numerical columns aligned. Use tabular figures and explicit availability denominators.
- Pair marked conditions with words. A low cell says how many people are short.
- Prefer one ruled surface for related records. Apply a surface tint only to a condition that needs attention.

## Anti-patterns

- Avoid pill rows for a table of comparable values.
- Keep demo and production facts distinguishable.
- Avoid rules that depend on green versus amber alone.

## Workflow

1. Load Manrope from the existing app asset and inspect the relevant live view.
2. Map component roles to the [design model](design-model.yaml) and [token reference](references/tokens.md).
3. Use [component patterns](references/components.md) with Astryx controls and native table semantics.
4. Verify responsive layout, keyboard interaction, and light and dark mode using the existing app.
