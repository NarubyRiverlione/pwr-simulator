# Validation

What the owner still has to check or decide about finished work. The tickets themselves are listed under "Needs validation" in [ROADMAP.md](../ROADMAP.md).

- Answer a question under it, or in chat by its number (for example "Q25.1 yes"). The decision then moves to where it belongs (ADR, glossary, spec or a new ticket) and the question is removed.
- When a ticket is checked, take its `needs-validation` label off (`gh issue edit <n> --remove-label needs-validation`) and remove its section. Something wrong becomes a new ticket that links to the old one.
- Only the coordinator adds to this file, from the worker reports.

## Open questions

- [ ] **Q18.1** The event log also records pause and playback speed changes. Keep them?
- [ ] **Q20.1** The status LCD shows a withdrawal block all the time it applies, so it is never blank in cold shutdown. Keep it, or show it only when a withdrawal is tried?
- [ ] **Q20.2** With uneven groups in a bank, the group that lags behind decides when the next bank joins the sequence. Right?
- [ ] **Q20.3** Selecting rods is logged too, not only moving them. Keep it?
- [ ] **Q22.1** While the lever is held against the 30 s period block, the rods stop and start about once a second. Acceptable?
- [ ] **Q22.2** A scram reset is accepted while the cause still stands, and the reactor then scrams again at once. Or refuse the reset?
- [ ] **Q24.1** Spray works with all pumps off, because the spec does not tie it to them. Should it need a running pump?
- [ ] **Q25.1** The hot standby and critical presets sit at 291.5 °C, not the 292 °C of the spec: that is where the steam generator passes on the pump heat at 76 bar. Accept it and correct the spec?
- [ ] **Q27.1** The glossary now defines reactor power by the neutron level, so the power scrams ignore decay heat. It was "the heat the core produces". Is the wording right?
- [ ] **Q27.2** The scram and restart scenario runs 48 hours at full power, at every playback speed. It took the golden suite from about half a minute to two to three minutes. Make a ticket to speed it up?
- [ ] **Q28.1** A gauge band shows only while its protection is active, for example no low flow band below 10 % power. Right?
- [ ] **Q28.2** Only gauges with a setpoint have a scale with bands: not period, hot leg, cold leg, fuel temperature or level. Enough?
- [ ] **Q29.1** How the session-ended message looks. This holds up #29. Proposal: a panel across the middle of the board that can be folded away; the title names the limit, the plant time and the value reached; below it the last ten or so log entries, oldest first; buttons to restart from the same preset or choose another.
- [ ] **Q34.1** Should the scenario graphs (#34) come before the owner playthrough (#31)?

## To check per ticket

### #18 Clock, presets and page shell

- **Check:** pause and each playback speed; plant time stands still while the tab is hidden; loading a preset keeps the page and starts at 1×, as does opening the simulator; arrow keys, Page Up, Page Down and Esc; reloading keeps the page.

### #19 Water and steam properties

- **Check:** nothing on the board. Tests compare it with the published IAPWS values.
- **Good to know:** region 1 stops at 350 °C.

### #20 Move the rods

- **Check:** the spring-back lever, also when the pointer leaves it or the window loses focus; the sequence with its overlap; the next-group LCD; the core display.
- **Good to know:** groups within one step of each other count as level. A refusal stays on the status LCD until the next accepted command.

### #21 Subcritical core and critical preset

- **Check:** count rate, reactivity and period while approaching critical from hot standby; a steady reactor shows an infinite period.
- **Good to know:** new (A) values are the source strength, the detector factor and showing periods over an hour as infinite. The critical preset reads about 10⁵ counts/s, at the source range scram, which starts blocked there.

### #22 Scram and alarms

- **Check:** the SCRAM button on every page, reset, horn, acknowledge, the slow flash of a cleared alarm, the folded annunciator, and playback dropping to 1×.
- **Good to know:** the 15 s period scram cannot be reached with the rods, because the 30 s block holds the period at about 21 s or longer; it is tested below the engine boundary. Reactivity peaks at 159.5 of 760 pcm at the fastest withdrawal.

### #23 Pumps, coolant loop and residual heat removal

- **Check:** starting and stopping pumps, their lamps and the flow; residual heat removal on and off, and its refusal when hot.
- **Good to know:** new (A) values are the split of the loop volume, the time in which the metal follows the coolant, and how heat transfer falls with flow.

### #24 Pressurizer

- **Check:** pressure control on and off, and the slow sag when off; pressure and level during a heat-up; the valve lamps.
- **Good to know:** the cold setpoint is 26 bar, as decided. New (A) values: heat loss 228 kW, level from 25 % up to 60 %, valves closing at 161 and 170.4 bar, and surge water mixing in over an hour.

### #25 Steam generator and heat-up

- **Check:** a heat-up from cold shutdown at 300×, about 13.7 plant hours; steam pressure and steam flow on the overview.
- **Good to know:** the pressure programme now tops out at 291 °C instead of 292 °C (A), so that hot standby holds 155 bar. Other new (A) values: 55 t of water per steam generator at no load and feedwater at 227 °C.

### #26 Raise power to full power

- **Check:** from critical to full power, blocking the two 25 % startup scrams above 10 %; the blocks come back when power falls.
- **Good to know:** full power meets every target without tuning: coolant 308.6 °C, hot leg 325.3 °C, cold leg 291.5 °C, steam 70.01 bar, fuel 849.5 °C. These were measured before decay heat (#27); the bands still hold with it.

### #27 Decay heat

- **Check:** the decay heat reading after a scram from power, and the restart to critical.
- **Good to know:** one hour after the scram it reads 1.08 % after 48 hours at power, near the lower edge of 1.3 ± 0.3 %; after 60 days at power it reads 1.3 %. The low pressure alarm comes on after a scram from full power, because the coolant shrinks. The three groups are (A).

### #28 Remaining protections and alarms

- **Check:** margin to boiling on all three pages; the gauge bands; stopping a pump at full power gives the flow alarm, then a scram.
- **Good to know:** the low pressure alarm becomes active once pressure has reached 154 bar (A).

### #30 Overview diagram

- **Check:** each part opens its panel and shows a lamp when it has an alarm; the steam generator opens nothing.

## Not tested yet

- One continuous run from cold shutdown to full power: each scenario starts from its own preset.
- The board in daily use: it has component tests, and a short look in headless Chromium for #28 and #30.
