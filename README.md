# PWR Simulator

A browser simulator of a pressurised water reactor. The first version (MVP) simulates the reactor with its primary loop and a simple steam generator.

**Play it: <https://narubyriverlione.github.io/pwr-simulator/>** (desktop browser).

Status: MVP 0.2 is live. The engine and the board work from cold shutdown to full power. On `dev`, borating and diluting are in and the layout of the reactor panel is done; see [ROADMAP.md](ROADMAP.md) for what is left.

Setup: Node 24+ and pnpm. `pnpm install`, then `pnpm dev`, `pnpm build`, `pnpm lint`, `pnpm test`.

## Scenario reports

The golden and edge scenarios run without a screen and draw their curves:

- `pnpm sim <name>` runs a scenario and writes a CSV and a self-contained HTML page to `sim/reports/`. Without a name it lists the scenarios.
- `pnpm sim:serve [report.html]` serves the newest report, or the one named, on port 4174 (`PORT` to change it), to this machine only.
- `pnpm sim:view [name]` runs a scenario and serves its report. Without a name it runs `approach-to-critical`.

On the page, hover to read all graphs at one time, drag to zoom in and double-click to zoom out.

The reference plant is Sizewell B, with gaps in its public data filled from comparable Westinghouse plants.

## Milestones

1. **MVP:** the core, the primary loop and a simple steam generator, with presets for cold shutdown, hot standby, critical and 1 %, 10 % and 100 % power.
2. **Boron:** boron concentration in the coolant, borate and dilute.
3. **Xenon:** xenon and samarium poisoning of the core.

Later, order not set: cooling down from hot standby to cold shutdown.

- [GLOSSARY.md](GLOSSARY.md): domain terms
- [docs/adr/](docs/adr/): decisions
- [docs/validation.md](docs/validation.md): what the owner still has to check and decide

## Credits

<a href="https://www.flaticon.com/free-icons/atom" title="atom icons">Atom icons created by Smashicons - Flaticon</a>
