# Validation

What the owner still has to check or decide about finished work. The tickets themselves are listed under "Needs validation" in [ROADMAP.md](../ROADMAP.md).

- Answer a question under it, or in chat by its number (for example "Q25.1 yes"). The decision then moves to where it belongs (ADR, glossary, spec or a new ticket) and the question is removed.
- When a ticket is checked, take its `needs-validation` label off (`gh issue edit <n> --remove-label needs-validation`) and remove its section. Something wrong becomes a new ticket that links to the old one.
- Only the coordinator adds to this file, from the worker reports.

## Open questions

The questions from #18 to #34 were decided in [#35](https://github.com/NarubyRiverlione/pwr-simulator/issues/35). New ones are listed here.

- **Q60.1**: user story 31 of the spec (#15) says that the margin to boiling is on both panels and the overview. Since #60 it is no longer on the reactor panel. Change the story to "on the primary loop panel and the overview"?

## To check per ticket

### #54 Preset dropdown and power presets

- Check: the "Preset" button in the header: open, choose, close with Escape and a click outside.
- Check: load 1 %, 10 % and 100 % power. Do temperatures, rod positions and lamps look right for that power?
- Good to know: at 10 % only the source range is blocked; block the other two yourself once above 10 %.

### #60 Reactor panel layout on a laptop screen

- Check: the reactor panel on your own laptop. It was measured only in headless Chromium, with its fonts and no scrollbar.
- Good to know: the 2/3 to 1/3 split holds from 992 px up to 1600 px; below that the plates stack as before. The readings wrap below about 1320 px.
- Good to know: the CRAP tool found no method above 6, but could not attribute coverage in `NeutronReadings.tsx`.

## Not tested yet

- The board in daily use: it has component tests, and a short look in headless Chromium for #28 and #30.
