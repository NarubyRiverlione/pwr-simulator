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

Nothing at the moment.

## Not tested yet

- One continuous run from cold shutdown to full power: each scenario starts from its own preset.
- The board in daily use: it has component tests, and a short look in headless Chromium for #28 and #30.
