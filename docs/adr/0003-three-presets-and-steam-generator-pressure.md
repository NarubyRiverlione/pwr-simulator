# The start presets, and the steam generator pressure during heat-up

**The steam generator part is replaced by [ADR 0013](0013-free-steam-pressure-bypass-and-steam-valves.md) once M2.1 is built.**

A session starts from one of six presets. The temperatures and pressures are typical PWR figures until a reference plant is chosen.

- **Cold shutdown**: rods fully in, coolant about 50 °C, 26 bar with a steam bubble in the pressurizer, reactor coolant pumps off, residual heat removal running, pressure control on. Pressure stays under 30 bar until residual heat removal is off; cooling down with it is a later milestone.
- **Hot standby**: rods fully in, coolant about 290 °C at 155 bar, pumps running, subcritical.
- **Critical**: as hot standby with the rods partly withdrawn, just critical at near-zero power.
- **1 %, 10 % and 100 % power** (#54, for quick validation): critical and steady as after a long run at that power, with the decay heat, temperatures and pressurizer level that go with it. The engine solves the control banks along the sequence. The source range scram is blocked; at 100 % the other two startup scrams are blocked too, which below 10 % they cannot be.

The steam generator pressure rises with its temperature during heat-up, with no steam leaving, and once it reaches working pressure it is held by removing steam: 76 bar at no load, falling in a straight line to 70 bar at full power (ADR 0006). A secondary side that is always at working pressure would heat a cold primary loop by itself; one that removes exactly the core power would leave the coolant temperature with nothing to settle against. The heat for heating up comes from the reactor coolant pumps.

Boron is not in the MVP. It is the first milestone after it, so until then reactivity comes from the rods, coolant and fuel temperature feedback, and a fixed core value that boron later replaces.

The app opens in cold shutdown.
