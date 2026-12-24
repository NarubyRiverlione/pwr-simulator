# Validation

What the owner still has to check or decide about finished work. The tickets themselves are listed under "Needs validation" in [ROADMAP.md](../ROADMAP.md).

- Answer a question under it, or in chat by its number (for example "Q25.1 yes"). The decision then moves to where it belongs (ADR, glossary, spec or a new ticket) and the question is removed.
- When a ticket is checked, take its `needs-validation` label off (`gh issue edit <n> --remove-label needs-validation`) and remove its section. Something wrong becomes a new ticket that links to the old one.
- Only the coordinator adds to this file, from the worker reports.

## Open questions

The questions from #18 to #34 were decided in [#35](https://github.com/NarubyRiverlione/pwr-simulator/issues/35). New ones are listed here; there are none now.

## To check per ticket

### #61 Boron research

- Check: the moderator table in [boron.md](research/boron.md) against NRC Fig. 2.1-8. The coordinator compared the hot and 300 °F points with the figure by eye and they agree; the 315 °C row is extrapolated.
- Check: the Sizewell B emergency boration data rests on a 2008 journal paper and an IAEA report, not a safety report.
- Good to know: the core is critical hot with all rods in near 475 ppm, about six hours of dilution from 825 ppm at 80 gpm.
- Good to know: cold, a ppm is worth about 15 pcm; 825 ppm is low for a fresh core, which affects no decision.
- Good to know: some NRC files were read from Internet Archive copies, and the Callaway ones are cut off at 1 MiB.

## Not tested yet

- The board in daily use: it has component tests, and a short look in headless Chromium for #28 and #30.
