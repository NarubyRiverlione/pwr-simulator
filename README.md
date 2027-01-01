# PWR Simulator

A browser simulator of a pressurised water reactor. It simulates the reactor with its primary loop and steam generators, and the secondary loop: steam through the bypass to the condenser, and the water back through the deaerator and the feed pumps. The turbine runs up to 3000 rpm on steam, and the generator puts its full load on the grid.

**Play it: <https://pwr-sim.naruby.link/>** (desktop browser).

## Status

**Live** is version 0.3.2, up to milestone M3.2, the turbine run-up. The plant runs from cold shutdown to what the bypass can take, about 44 % of full power, and the turbine from standstill to 3000 rpm. Full power comes with the next release. The version number follows the milestones ([ADR 0017](docs/adr/0017-version-number-follows-the-milestones.md)).

On the `dev` branch M3.3, the generator and load, and M3.4, extraction steam and full power, are built: epic 3 now runs to 100 % power. What the plant has besides the reactor, the bypass and the condenser:

- **The whole path of the water:** condensate pumps, a deaerator with its heating, two feed pumps, a low and a high pressure heater on extraction steam and a feedwater valve. A small start-up feed pump draws from the storage tank.
- **A real steam generator level**, with swell and shrink.
- **Level control:** the feedwater valve and the start-up feed pump hold the level by themselves, or the operator takes over by hand.
- **Protection:** a scram on low steam generator level, and trips of the feed pumps on high steam generator level and low deaerator level. On STANDBY the start-up feed pump starts by itself.
- **The procedure:** the button "Procedure" opens the operating procedure in a panel that floats over the page and can be dragged aside, chapters from cold shutdown to 100 % turbine load, turbine run-up and synchronising included, and one for the cool down from hot standby, with steps to tick off ([text](docs/plant/procedure.md)).
- **Turbine support systems:** lube oil and jacking oil, turning gear and gland steam on the page "Turbine", with their interlocks and warnings. Without sealed glands there is no vacuum.
- **Main steam isolation valves:** one switch on the page "Steam generation", shut in cold shutdown.
- **Turbine run-up:** on the page "Turbine", reset the turbine and pick 500, 1500 or 3000 rpm, or the overspeed test. It trips on overspeed, lost vacuum or oil, a scram and more, and coasts down for about 80 minutes. The secondary overview shows whether it is tripped.
- **Generator and load:** on the page "Generator", synchronise, then set the turbine load from 5 to 100 % at 1, 3 or 5 %/min and keep the coolant on the reference temperature. A turbine trip above 50 % reactor power scrams. The secondary overview shows the breaker and the electrical output.
- **Full power:** a moisture separator and a reheater with its switch, extraction steam to the heaters and the deaerator, a bypass that works on the coolant temperature on load and catches a large load drop, and a preset at 100 % power.
- **A landing page:** the app opens on it, with the exercise "First start-up" chosen. Pick an exercise, or a preset and a history ("Surprise me", "Choose" or "No xenon"), and press "Start". "Back to main" in the header comes back to it, and "Back to session" returns.
- **The plant guide:** the button "Plant guide" on the landing page tells a new player how a PWR works, what each component does and what surprises a new operator ([text](docs/plant/guide.md)). The **plant diagram**, on that page and in the guide, is an overview of the complete plant without readings; a click on a component opens its text.
- **A power history at the start:** cold shutdown, hot standby and critical start after a random run and scram (or the one chosen), shown on the reactor page. Xenon, iodine and decay heat follow from it ([what xenon does](docs/plant/xenon.md)). For a start that can be repeated, add `?xenon=off` (no xenon) or `?xenon=80,6` (80 % power, scram 6 hours ago) to the address, before the `#`.
- **The 1/M plot:** on the reactor page "Show plot" puts it in place of the core display. Points taken by hand, against rod steps or boron, predict where the core will be critical.
- **The board:** a primary and a secondary overview instead of one, the pages "Steam generation" and "Secondary loop", and the version in the header.

See [ROADMAP.md](ROADMAP.md) for what is left.

## Setup

Node 24+ and pnpm. `pnpm install`, then `pnpm dev`, `pnpm build`, `pnpm lint`, `pnpm test` (unit and board tests; the scenarios are `pnpm test:sim:golden` and `pnpm test:sim:edge`).

## Scenario reports

The golden and edge scenarios run without a screen and draw their curves:

- `pnpm sim <name>` runs a scenario and writes a CSV and a self-contained HTML page to `sim/reports/`. Without a name it lists the scenarios.
- `pnpm sim:serve [report.html]` serves the newest report, or the one named, on port 4174 (`PORT` to change it), to this machine only.
- `pnpm sim:view [name]` runs a scenario and serves its report. Without a name it runs `approach-to-critical`.

The turbine run-up is in the golden runs `run-up` and `turbine-trip` and the edge scenarios such as `run-up-without-power` and `overspeed-test`. Synchronising and load are in the golden runs `load-up`, `trip-low-load` and `trip-high-load`. Full power is in the golden runs `hold-power-100`, `raise-to-100` and `load-drop-50`, and the edge scenarios `load-drop-40`, `feed-pumps-lost-full`, `feed-pump-lost-full`, `reheater-off-on` and `cooling-water-lost-full`.

On the page, hover to read all graphs at one time, drag to zoom in and double-click to zoom out.

The reference plant is Sizewell B, with gaps in its public data filled from comparable Westinghouse plants.

## Milestones

A milestone is numbered by its epic and its step.

Epic 1, the reactor (done):

- **M1.1 MVP:** the core, the primary loop and a simple steam generator, with presets for cold shutdown, hot standby, critical and 1 %, 10 % and 100 % power (100 % came with M3.4).
- **M1.2 Boron:** boron concentration in the coolant, borate and dilute.

Then the rest of the plant, in two epics ([ADR 0012](docs/adr/0012-from-reactor-to-whole-plant-in-two-epics.md)). Epic 2, the secondary loop (M2.1 to M2.7 are done):

- **M2.1 Steam and bypass:** free steam pressure, a bypass valve in automatic or manual, and steam relief and safety valves.
- **M2.2 Condenser and hotwell:** cooling water, vacuum, hotwell level, makeup and reject.
- **M2.3 Condensate and feedwater pumps:** pumps and valves operated by hand, a stand-in heater, and a real steam generator level.
- **M2.4 Control and protection:** automatic level control, the low level scram, pump trips, and the start-up feed pump starting by itself.
- **M2.5 Complete run:** cold shutdown to about 30 % on the bypass and back down.
- **M2.6 Xenon:** xenon and iodine in the core, and a different history at every start ([what xenon does](docs/plant/xenon.md)).
- **M2.7 Landing page and plant guide:** a page that starts a session, with exercises to try, and a plant guide for new players.

Epic 3, the turbine and generator (M3.1 to M3.4 are built), now to full power:

- **M3.1 Turbine support systems:** oil, turning gear and seals, until the turbine is ready to roll.
- **M3.2 Turbine run-up:** from standstill to rated speed on steam from the reactor, with its trips.
- **M3.3 Generator and load:** synchronising, load by hand, and the scram on a turbine trip.
- **M3.4 Extraction steam and full power:** heaters on extraction steam, the reheater, and 100 % power.
- **M3.5 Electrical supply:** the plant's own use of power, from the grid or the generator.
- **M3.6 Complete run:** cold shutdown to 100 % and back.

Epic 4, release ready, comes after the plant is complete:

- **M4.1 Save and resume:** keep a session across a reload or restart.
- **M4.2 Exercises with goals:** the simulator says when an exercise is done, with turbine and generator exercises.
- **M4.3 First-time player:** the manual complete, the credits in the app, an itch.io page, and feedback from players.
- **M4.4 Publish:** the official release, 1.0.0, then the decision on Steam.

After the epics: **Faults**, equipment that fails, and **Nice to have**, which adds realism but no real step to the plant run.

- [GLOSSARY.md](GLOSSARY.md): domain terms
- [docs/adr/](docs/adr/): decisions
- [docs/raise_questions.md](docs/raise_questions.md): what the owner still has to decide

## License

Copyright © 2026-2027 Naruby Riverlione. The code is under the [GNU Affero General Public License, version 3](LICENSE) (AGPL-3.0). The icon under Credits has its own license.

## Credits

<a href="https://www.flaticon.com/free-icons/atom" title="atom icons">Atom icons created by Smashicons - Flaticon</a>
