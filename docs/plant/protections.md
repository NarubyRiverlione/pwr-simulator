# Scram and block limits

Every scram with its limit, the withdrawal blocks and the scram reset. ADR 0007 gives the reasons.

## Scrams

| Scram                         | Limit                    | Active           | Can be blocked                           |
| ----------------------------- | ------------------------ | ---------------- | ---------------------------------------- |
| Source range high             | 100 000 counts/s or more | until blocked    | above 1.0e-9 A, 1 × 10⁻⁴ % power (10 000 counts/s) |
| Intermediate range high       | 2.5e-4 A (25 % power) or more | until blocked    | above 10 % power                         |
| Power range high, low setting | 25 % power or more       | until blocked    | above 10 % power                         |
| Power range high              | 109 % power or more      | always           | no                                       |
| Short period                  | below 15 s               | always           | no                                       |
| Pressurizer pressure low      | below 129.6 bar          | above 10 % power | no                                       |
| Pressurizer pressure high     | above 165.5 bar          | always           | no                                       |
| Coolant flow low              | below 90 %               | above 10 % power | no                                       |
| Margin to boiling low         | below 8 K                | always           | no                                       |
| Overpower delta T             | above 36.8 K             | always           | no                                       |
| Steam generator level low     | below 11.5 %             | always           | no                                       |
| Feedwater below steam flow    | steam more than 756 kg/s above feedwater, level below 25.5 % | always | no |
| Turbine trip                  | above 50 % power         | at a trip        | no                                       |

A scram block comes off by itself when power falls back to its block point.

The scram "feedwater below steam flow" needs both: either one alone does not scram. Steam flow is all the steam that leaves the steam generators, relief and safety valves included; feedwater is that through the feedwater valve, without the start-up feed pump. It is the scram of a Westinghouse plant; no source shows whether Sizewell B has it.

The scram on a turbine trip acts at the moment of the trip, by hand or by a protection, not while the turbine stands tripped: a preset with a tripped turbine, or raising power past 50 % on the bypass, does not scram, and the scram reset is not refused for it. A scram trips the turbine; each keeps its own first cause.

## Warning before a startup scram

One warning, "Startup scram near", on while any of the three is at its point or past it and not blocked. Its points are assumed (A).

| Scram                         | Warning from                   | Clears at              |
| ----------------------------- | ------------------------------ | ---------------------- |
| Source range high             | 50 000 counts/s                | 45 000 counts/s        |
| Intermediate range high       | 2.0e-4 A (20 % power)          | 1.9e-4 A (19 % power)  |
| Power range high, low setting | 20 % power                     | 19 % power             |

On the gauge of each the block zone is blue, the warning zone yellow and the scram zone red, until the scram is blocked.

## Withdrawal blocks

Rods can still be inserted.

| Block                                    | Applies to    |
| ---------------------------------------- | ------------- |
| Reactor period below 30 s                | all rods      |
| Average coolant temperature below 288 °C | all rods      |
| Scram not reset                          | all rods      |
| Shutdown banks not fully out             | control banks |

## Scram reset

Only with all rods in and no active scram past its limit.

## In the simulator

- 36.8 K is 109 % of delta T at full power.
- The intermediate range reads detector current in amps: 100 % power is 1e-3 A, linear (A), and below 1e-10 A it reads 0 A. Its gauge is logarithmic. Reactor power, and the other limits on it, are in % of full power.

The figures come from the engine; a test compares the card with it.

On the board this is a reference card: the "?" button on the Protections subpanel of the reactor page opens it to the right of the subpanel, over the neutron readings and the core display.
