# Validation

What the owner still has to check or decide about finished work. The tickets themselves are listed under "Needs validation" in [ROADMAP.md](../ROADMAP.md).

- Answer a question under it, or in chat by its number (for example "Q25.1 yes"). The decision then moves to where it belongs (ADR, glossary, spec or a new ticket) and the question is removed.
- When a ticket is checked, take its `needs-validation` label off (`gh issue edit <n> --remove-label needs-validation`) and remove its section. Something wrong becomes a new ticket that links to the old one.
- Only the coordinator adds to this file, from the worker reports.

## Open questions

The questions from #18 to #34 are in [#35](https://github.com/NarubyRiverlione/pwr-simulator/issues/35), each with a suggestion. New ones are listed here.

## To check per ticket

Nothing at the moment.

## Not tested yet

- One continuous run from cold shutdown to full power: each scenario starts from its own preset.
- The board in daily use: it has component tests, and a short look in headless Chromium for #28 and #30.
