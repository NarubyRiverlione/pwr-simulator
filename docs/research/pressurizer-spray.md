# What drives the pressurizer spray

Research for [issue 45](https://github.com/NarubyRiverlione/pwr-simulator/issues/45), 24 December 2026.

## Verdict

**The reactor coolant pumps drive the normal spray.** The driving force is the pressure difference between the surge line connection in the hot leg and the spray line connections in the cold legs, plus the velocity head that a scoop in each spray inlet catches from the loop flow [R1] [R2].

**With no pump running, the plant uses auxiliary spray instead:** water from the charging system (CVCS), pumped by the charging pumps into the spray line downstream of the normal spray valves [R1] [R2] [R3]. The simulator has no CVCS and no auxiliary spray, so without a pump it has no spray.

**Only two loops feed the spray:** the cold legs of loops 2 and 3, with the surge line on the loop 2 hot leg [R1]. The simulator has one lumped loop and takes any running pump (owner's decision, issue 45).

## Findings

Tags are those of [reference-plant.md](reference-plant.md): SNP SNUPPS sister plant, W4 generic Westinghouse four-loop, DER derived.

| Finding | Tag | Source |
|---|---|---|
| Two spray valves take water from two loop cold legs | W4, SNP | [R1] p. 3.2-9; [R2] p. 5.4-40 |
| Those are loops 2 and 3; the surge line is on the loop 2 hot leg | W4 | [R1] p. 3.2-3 |
| Driving force: hot leg to cold leg pressure difference, and the velocity head through the inlet scoop | W4, SNP | [R1] pp. 3.2-4, 3.2-9; [R2] pp. 5.4-23, 5.4-42 |
| Spray still works with one pump stopped, because the valves and connections are redundant | W4, SNP | [R1] p. 3.2-9; [R2] p. 5.4-42 |
| Auxiliary spray from the CVCS is for cooldown when the reactor coolant pumps are not operating | W4, SNP | [R1] p. 3.2-9; [R2] p. 5.4-42; [R3] p. 4.1-16 |

## What the sources do not say

- That the normal spray flow is zero with all pumps off. It is read here from the above (DER): the driving force is made by the pumps, and another spray path is provided for when they do not run. Nothing read gives a spray flow under natural circulation.
- Whether pumps 1 or 4 alone would give any spray. "One pump not operating" [R1] [R2] covers the loss of one, not of both spray loops.
- Whether a pump that coasts down still gives spray. No source read gives a reason to count it, so only a pump that is switched on does.

A side note for `reference-plant.md`, which gives 840 gpm as the spray maximum (generic, [R1] p. 3.2-9): Callaway's table gives 900 gpm [R2] Table 5.1-1. The value was not changed.

## Sources

Opened and read. nrc.gov refused the scripted download, so both chapters and the manual sections were read from the Internet Archive's copies of the addresses below. Page numbers are those printed on the pages.

- **R1** NRC Westinghouse Technology Systems Manual §3.2, Reactor Coolant System, Rev 1203: <https://www.nrc.gov/docs/ML1122/ML11223A213.pdf>
- **R2** Callaway Final Safety Analysis Report, chapter 5, Reactor Coolant System and Connected Systems, pages of Rev. OL-24: <https://www.nrc.gov/docs/ML2119/ML21193A189.pdf>
- **R3** NRC Westinghouse Technology Systems Manual §4.1, Chemical and Volume Control System, Rev 1208: <https://www.nrc.gov/docs/ML1122/ML11223A214.pdf>
