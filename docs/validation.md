# Validation

What the owner still has to check or decide about finished work. The tickets themselves are listed under "Needs validation" in [ROADMAP.md](../ROADMAP.md).

- Answer a question under it, or in chat by its number (for example "Q25.1 yes"). The decision then moves to where it belongs (ADR, glossary, spec or a new ticket) and the question is removed.
- When a ticket is checked, take its `needs-validation` label off (`gh issue edit <n> --remove-label needs-validation`) and remove its section. Something wrong becomes a new ticket that links to the old one.
- Only the coordinator adds to this file, from the worker reports.

## Open questions

The questions from #18 to #34 were decided in [#35](https://github.com/NarubyRiverlione/pwr-simulator/issues/35). New ones are listed here.

### #11 Boron: concentration, borate and dilute

- **Q11.1** Without pumps and without residual heat removal the mixing lag is 10 minutes (A), the same as on residual heat removal alone. Natural circulation by itself would suggest about 5 minutes. Proposal: keep 10 minutes.
- **Q11.2** The concentration shows two decimals, so that a single litre is visible. The balanced presets therefore read a fraction off 825, such as 824.89 ppm. Proposal: keep.
- **Q11.3** An injection that reaches its amount is logged ("Borating done"). Proposal: keep.

### #65 Rod lever taps

- **Q65.1** With Latch off, the board has no button that cancels waiting taps: many quick clicks all run. Switching Latch on and off, or a scram, does clear them. Proposal: accept, and open a ticket if it bothers in use.
- **Q65.2** Leaving the page or the window with Latch off keeps the waiting taps. Proposal: keep.
- **Q65.3** With Latch on, a click followed by another selection before the next engine step moves nothing, as a latched press is not a tap. Proposal: keep.

## To check per ticket

### #71 Code review defects

- Pause with all rods in, Latch on, SA, press Out, SCRAM, hold reset, resume: the rods stay in and the lever is released.
- On the reactor or primary loop page, open the preset menu and press Esc: the menu closes and the page stays. A second Esc goes to the overview.
- Start `pnpm sim:serve` twice: the second prints one line that names the port and `PORT`.

Good to know:

- A refusal still stays in the status as before; only the comment in the engine changed.
- No golden or edge run changed.
- CRAP above 6: `driveLever` 10; `driveGroup`, `advance`, `move` and `perform` 7. `speedOf` got no score, as the tool could not match its coverage.

### #69 Command groups in a list

- Nothing to see in the app: the behaviour is unchanged.

Good to know:

- `perform` went from CRAP 7 to 3; no method in `src/engine/engine.ts` is above 6 any more.
- An unknown command had no test; it has one now.
- No golden or edge run changed.

### #73 Latched lever let go before a scram

- Hot standby, Latch on, SC, press Out and let go, SCRAM, hold reset: the lever is released, and a new press moves the rods as usual.

Good to know:

- The two effects named in the ticket, a coolant cold alarm with nobody on the lever and a period short block that stays, could not be reproduced through the engine before the fix: the coolant settles at about 292 °C after a scram, and a dilution scrams on source range high first. The tests are therefore on the rod drive.
- No golden or edge run changed.
- CRAP above 6: `driveLever` 10; `driveGroup`, `advance`, `hold` and `move` 7. `hold` is new in this list, for the one branch the fix added. `speedOf` got no score, as the tool could not match its coverage.

## Not tested yet

- The board in daily use: it has component tests, and a short look in headless Chromium for #28 and #30. The layout of the reactor panel is done: the owner finished it on 25 December 2026, for 1920px and 1280px wide.
