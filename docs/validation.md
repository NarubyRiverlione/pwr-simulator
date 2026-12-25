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

### #11 Boron: concentration, borate and dilute

On the reactor page, third row:

- Hot standby, Dilute 250 L, Start: the concentration falls by about 1 ppm and settles some 40 s after the injection ends; reactivity rises by about 12 pcm.
- Hot standby, Borate 30 L: about 1 ppm up and 11 pcm down.
- Cold shutdown with residual heat removal off, Start: refused, and the status LCD says why. Switched off during an injection: the injection stops, is logged and does not resume.
- Hot standby, Dilute 25000 L at 300×, repeated until about 60000 L is in: the alarm "Neutron level rising while shut down" lights and playback drops to 1×.
- The look of the boron plate, and of the annunciator with ten alarms, at your window size.

Good to know:

- Assumed (A): borate 1.9 L/s, dilute 5.0 L/s, one loop transit as the mixing lag with pumps running, 10 minutes without.
- `scram-restart` was recorded anew with the owner's approval: the moderator now follows the concentration. The largest difference is 0.217 bar in one pressure sample; the rod positions are the same.
- Arrow keys and Esc no longer change the page while an input has the focus.
- The scenario reports have a boron graph.
- CRAP above 6: `approachByDilution` 10 (a scenario operator), `perform` 7.

### #65 Rod lever taps

- Hot standby, SA, Fast: one click on Out gives one step. Holding Out for about 2 s keeps the rods running, and they stop on a whole step.
- Hot standby, SA, normal speed: two quick clicks on Out give step 2; Out and then In returns to where it was.
- Pause, SA, click Out, select bank A, resume: SA moves one step.
- Cold shutdown, Latch on, SA, hold Out: the coolant cold alarm stands until the lever is let go.
- Pause, Latch on, SA, press Out twice, resume: nothing moves.

Good to know:

- Assumed (A): a tap is shorter than 0.3 s of plant time, three engine steps.
- A held lever waits while one of its rods still has a waiting tap.
- A tap out on a control bank is dropped if a shutdown bank starts in during the same engine step.
- No golden or edge run was recorded anew.
- CRAP above 6: `driveLever` 10; `driveGroup`, `advance`, `move` and `perform` 7.

### #66 Five-position switch for the injection amount

On the reactor page, the boron plate:

- Every position always shows both amounts: water in blue on the outer ring (100, 250, 1000, 5000 and 25000 L), boric acid in orange-brown on the inner ring (15, 30, 150, 750 and 3500 L). The Dilute and Borate buttons have a stripe in the same colour. Choosing one changes nothing on the switch.
- Start: Borate, Dilute and the switch lock until the injection is done or Stop is pressed. Leaving the page and coming back during an injection keeps the setting.
- The Injected LCD counts in whole litres and keeps its width.
- The look of the knob, and whether the marks are easy to click.

Good to know:

- The marks are clicked, not the knob itself. With a mark in focus the arrow keys turn the switch instead of changing the page.
- The amounts are a choice for the simulator, not plant data. The table is in `docs/plant/boron-dosing.md`; the card on the board is #63.
- The event log still shows tenths of a litre when an injection is stopped early.

## Not tested yet

- The board in daily use: it has component tests, and a short look in headless Chromium for #28 and #30.
