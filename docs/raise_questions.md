# Questions

What the owner still has to decide about finished work.

- Answer a question under it, or in chat by its number (for example "Q25.1 yes"). The decision then moves to where it belongs (ADR, glossary, spec or a new ticket) and the question is removed.
- Only the coordinator adds to this file, from the worker reports.

## Open questions

The questions from #18 to #34 were decided in [#35](https://github.com/NarubyRiverlione/pwr-simulator/issues/35), those of #76, #78 and #79 in ADR 0007 and ADR 0013, those of #86, #90, #91 and #93 in #97, #100, #99 and #98, those of #102 in ADR 0014, that of #104 in #111, that of #103 in [#112](https://github.com/NarubyRiverlione/pwr-simulator/issues/112), and those of #105 in ADR 0014, with one part left for M2.3 in ADR 0012. That of #149 is in ADR 0018, those of #170 in ADR 0021, those of #173 and Q181.2 in ADR 0022, Q174.1 to Q174.12 and Q199.1 in ADR 0023, Q192.1 and Q200.1 to Q200.3 in ADR 0007, and Q181.1 is [#188](https://github.com/NarubyRiverlione/pwr-simulator/issues/188). New ones are listed here.

- **Q58.1** At 1280 px with the Procedure panel open, the 1/M plot needs about 80 px of scrolling (the core display there needs about 400 px too). Good enough?
- **Q157.1** The ticket calls 1e-10 A the block point of the source range (P-6). In the engine it is 1 × 10⁻⁴ % power (A), which is 1.0e-9 A, and the board gives that. Keep it, or a ticket to move the block point?
- **Q157.2** The gauge of the intermediate range has no numbers on its scale, so it looks the same as before. Good enough, or marks in amps?
- **Q123.1** Both lines of residual heat removal go to the reactor. In a real plant it draws from the hot leg. Keep it simple, or draw it from the hot leg? Proposal: keep, as on the primary overview.
- **Q123.2** Reject is drawn from the hotwell straight to the storage tank, but in the engine it needs a running condensate pump. Draw it behind the condensate pumps? Proposal: keep, as on the secondary overview.
- **Q162.1** The warning tile reads "Lube oil low", short like "Hotwell low"; the tooltip and the event log say "Lube oil pressure low". Keep?
- **Q164.1** When the gland steam shuts by itself, "Gland seal lost" stands until the valve is opened again, as "Turning gear tripped" does, also when SHUT is pressed. Good? Proposal: yes.
- **Q164.2** The gland steam pressure reads 0 below 8 bar of steam and 100 mbar from there, with nothing in between. Good enough? Proposal: yes, it shows only whether the glands are sealed.
- **Q164.3** Since #169 the turning gear can start from 0.3 bar of lube oil, but the warning comes on below 0.8 bar while the rotor turns. So a quick start lights "Lube oil low" for a moment. Keep? Proposal: keep, the procedure waits for the full pressure.
- **Q165.1** "Pressurizer pressure low" comes on in every cool down, though the operator does nothing wrong. Avoiding it needs an engine change. Keep? Proposal: keep, the Watch list of chapter 8 says it is expected.
- **Q165.2** Step 1 of the cool down is about 20 setpoint changes by hand, a tenth every 10 minutes. Faster steps light "Bypass near its limit". Good enough? Proposal: yes.
- **Q165.3** After chapter 8 the cooling water pumps, a condensate pump, the deaerator heating and the start-up feed pump still run, while the preset "Cold shutdown" has them off. Add a step? Proposal: no, the End list says so.
- **Q179.1** With several causes, a refused RESET names one: first "rotor not on turning gear", then overspeed, condenser pressure, lube oil pressure, scram, no cooling water pump, isolation valves shut. Good? Proposal: yes, the next one shows once the first is solved.
- **Q179.2** The overspeed test is accepted within 5 rpm of 3000, also for a moment while the rotor coasts down through 3000 rpm after a RESET. Good? Proposal: yes.
- **Q181.3** A run-up without reactor power also raises "Pressurizer pressure low", as the coolant keeps cooling. ADR 0021 does not name it. Keep? Proposal: keep, the plant really cools down.
- **Q185.1** With the breaker open the reference temperature follows the formula too: about 291.9 °C at 3000 rpm, 291.7 °C at rest. Good? Proposal: yes.
- **Q185.2** For the warning the bypass counts as shut below 0.5 % opening, and as open again from 1 % (A), so that it does not flicker. Good? Proposal: yes.
- **Q187.1** After a trip at 20 % turbine load "Pressurizer pressure high" comes on, at 160.6 bar at most, while the bypass takes over the steam. No valve opens and there is no scram. Keep? Proposal: keep, it is true.
- **Q159.1** With the larger touch buttons three pages scroll on an iPad in landscape (745 px high): steam generation 834 px, primary loop 878 px and secondary loop 946 px. Good enough, or smaller buttons there? Proposal: keep the 44 px, scrolling is easy on touch.
- **Q159.2** Shutdown banks opened by hand are folded again after a page change. Keep, or remember it? Proposal: keep.
- **Q191.1** Trimmed 5 rpm in the direction of its offset, the turbine is up to 5.4 rpm off 3000, and the overspeed test is refused with "turbine not at 3000 rpm" (limit 5 rpm, A). Good? Proposal: yes, nobody needs that trim for the test.
- **Q205.1** The notice names no person or organisation behind the site, only the mail address. The GDPR asks for the identity of who is responsible. Add a name? Proposal: yes, the name you want to be public.
- **Q205.2** Several browsers no longer have "Do Not Track", so the notice also names a content blocker as a way to opt out. Good enough, or a switch "Do not count my visits" on the privacy page? Proposal: good enough for now.
- **Q168.1** The ticket did not describe these details, and they differ from the prototype. Which ones should follow it? In the header the title, version and welcome stand on one line at the left, not centred on two. The chapter titles of the guide are centred, not at the left. The bar beside the chapter in view is blue, not amber. At 1920 px the frames of the preset and the history are stretched, with their buttons in the middle. The text for a start of your own lacks "Choose an exercise to get one."
- **QE4.1** Epic 4, channels: keep it on the own domain (GitHub Pages) only, add itch.io, or add Steam too? Proposal: keep the domain as the home, add itch.io early, decide on Steam after feedback.
- **QE4.2** Epic 4, price and license: free or paid? The repo is public and has no license file. Which license, if any, says what others may do with the code?
- **QE4.3** Epic 4, version: does the release stay 0.4.x, or become 1.0? The latter changes ADR 0017.
- **QE4.4** Epic 4, faults: the "Faults" milestone before or after the release? Proposal: after, unless Steam without Early Access is wanted.
