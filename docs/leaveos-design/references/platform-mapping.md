# LeaveOS platform mapping

In Next.js, load Manrope from `apps/web/public/manrope.woff2` through `apps/web/src/themes/leaveos/leaveos.fonts.css`. The generated Astryx theme module imports the font stylesheet. Declare light and dark token pairs in `leaveosTheme.ts` and rebuild with the project's Astryx CLI.

Legacy workspace styles read their semantic CSS variables from the theme blocks in `apps/web/app/globals.css`. For the coverage ledger use `--surface`, `--line`, `--chart`, `--amber`, `--amber-ink`, and `--target`. For Astryx controls use the component API and shared workspace theme.

Use native table and meter semantics for staffing data. Read [the model](../design-model.yaml) when introducing a new role. Treat this specification as a mapping to the installed LeaveOS stack.
