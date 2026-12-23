# Protections follow a Westinghouse plant, and a session ends where the model stops being true

Scrams, their setpoints and the hand-operated startup blocks follow a Westinghouse four-loop plant (`docs/research/reference-plant.md`; the full list is in issue #8). Level scrams are left out because the pressurizer and steam generator levels are automatic. Three things are deliberately different:

- A short reactor period blocks rod withdrawal at 30 s and scrams at 15 s. A real plant trips on how fast flux changes; period is what the operator reads here.
- Rod withdrawal is blocked below 288 °C average coolant temperature, shutdown banks included, because without boron control the moderator coefficient of a cold core is positive. A scram during heat-up therefore inserts nothing.
- No control bank can be withdrawn until all shutdown banks are fully out. It is a hard rule with no alarm: a status LCD on the board says why.
- One scram reset, possible once all rods are in, with no separate relatching.

Relief and safety valves act on their own and never stick.

The withdrawal block on a short period comes and goes about once a second while the lever is held against it, as the period lengthens when the rods stop. The block follows the period, but the status LCD and the alarm hold it until the lever is let go, so that it is one alarm and not a hundred. The coolant cold alarm likewise stands from the try until the lever is let go.

A session ends when the coolant outlet reaches boiling, the average fuel temperature reaches 1400 °C (assumed, standing for the hottest spot melting) or primary pressure reaches 190 bar (general knowledge, not in the research). Boiling ends it at once, not by way of fuel temperature: the model keeps the coolant liquid (ADR 0006) and cannot show what happens next.
