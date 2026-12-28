# PWR Simulator

A browser simulator of a pressurised water reactor. It simulates the reactor with its primary loop and steam generators. The rest of the plant, up to the turbine and generator, is being built step by step.

**Play it: <https://narubyriverlione.github.io/pwr-simulator/>** (desktop browser).

Status: version 0.3 is live. It works from cold shutdown to full power. New since 0.2: borating and diluting, and a new layout of the reactor panel.

On the `dev` branch, not yet live, is milestone M2.1, steam and bypass:

- The steam pressure is free: taking more steam cools the coolant, and reactor power follows.
- A new page "Steam generation" has the bypass valve, in automatic or manual, with a shut-off at low coolant temperature.
- Steam relief and safety valves limit the steam pressure.
- The red alarms are always in the header and the warnings in a panel, and reference cards explain the heat-up, the bypass limit and the protections.
- A scram on overpower delta T is new.
- The bypass takes about 44 % of full power. Full power and the 100 % power preset wait for the turbine of epic 3, and the electrical output estimate is gone.

Next is M2.2, the condenser and hotwell. See [ROADMAP.md](ROADMAP.md) for what is left.

Setup: Node 24+ and pnpm. `pnpm install`, then `pnpm dev`, `pnpm build`, `pnpm lint`, `pnpm test` (unit and board tests; the scenarios are `pnpm test:sim:golden` and `pnpm test:sim:edge`).

## Scenario reports

The golden and edge scenarios run without a screen and draw their curves:

- `pnpm sim <name>` runs a scenario and writes a CSV and a self-contained HTML page to `sim/reports/`. Without a name it lists the scenarios.
- `pnpm sim:serve [report.html]` serves the newest report, or the one named, on port 4174 (`PORT` to change it), to this machine only.
- `pnpm sim:view [name]` runs a scenario and serves its report. Without a name it runs `approach-to-critical`.

On the page, hover to read all graphs at one time, drag to zoom in and double-click to zoom out.

The reference plant is Sizewell B, with gaps in its public data filled from comparable Westinghouse plants.

## Milestones

A milestone is numbered by its epic and its step.

Epic 1, the reactor:

- **M1.1 MVP:** the core, the primary loop and a simple steam generator, with presets for cold shutdown, hot standby, critical and 1 %, 10 % and 100 % power (100 % waits for epic 3).
- **M1.2 Boron:** boron concentration in the coolant, borate and dilute.

Then the rest of the plant, in two epics ([ADR 0012](docs/adr/0012-from-reactor-to-whole-plant-in-two-epics.md)). Epic 2, the secondary loop:

- **M2.1 Steam and bypass:** free steam pressure, a bypass valve in automatic or manual, and steam relief and safety valves.
- **M2.2 Condenser and hotwell:** cooling water, vacuum, hotwell level, makeup and reject.
- **M2.3 Condensate and feedwater pumps:** pumps and valves operated by hand, a stand-in heater, and a real steam generator level.
- **M2.4 Control and protection:** automatic level control, level alarms, the low level scram and pump trips.
- **M2.5 Complete run:** cold shutdown to about 30 % on the bypass and back down.
- **M2.6 Xenon:** xenon and iodine in the core, and a different history at every start ([what xenon does](docs/plant/xenon.md)).

Epic 3, the turbine and generator. Full power returns with it:

- **M3.1 Turbine run-up:** from standstill to rated speed on steam from the reactor, with its trips.
- **M3.2 Generator and load:** synchronising, load by hand, and the scram on a turbine trip.
- **M3.3 Extraction steam and full power:** heaters on extraction steam, the reheater, and 100 % power.
- **M3.4 Electrical supply:** the plant's own use of power, from the grid or the generator.
- **M3.5 Complete run:** cold shutdown to 100 % and back.

After the epics: **Faults**, equipment that fails, and **Nice to have**, which adds realism but no real step to the plant run.

Later, order not set: cooling down from hot standby to cold shutdown.

- [GLOSSARY.md](GLOSSARY.md): domain terms
- [docs/adr/](docs/adr/): decisions
- [docs/validation.md](docs/validation.md): what the owner still has to check and decide

## Credits

<a href="https://www.flaticon.com/free-icons/atom" title="atom icons">Atom icons created by Smashicons - Flaticon</a>
