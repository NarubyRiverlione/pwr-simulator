# Turbine support systems

Research for M3.1 of [ADR 0012](../adr/0012-from-reactor-to-whole-plant-in-two-epics.md) ([#160](https://github.com/NarubyRiverlione/pwr-simulator/issues/160)), 29 December 2026. It follows [turbine-and-support-systems.md](turbine-and-support-systems.md), where one turbine generator and the three systems were decided: lube oil with jacking oil, turning gear and gland steam, with the control oil folded into the lube oil.

## Verdict

- **Seal from main steam, without an auxiliary steam supply.** The bypass is shut below a coolant average of 289.4 °C anyway, and with seals working from 8 bar (A) the operator has about 7 hours of the heat-up to pull a vacuum that takes 1 hour.
- **Lube oil pump, jacking oil pump, turning gear, gland steam:** four controls, each by hand. Protections stop the turning gear without oil and shut the gland steam on a stopped rotor.
- **Speeds and pressures hardly scale** from 1800 to 3000 rpm. Turning gear speed, lift oil and oil pressures belong to the bearings, not to the rated speed.
- **Open glands: 1.5 kg/s of air (A)** instead of 0.02 kg/s. The condenser then cannot get below about 300 mbar, so the bypass stays shut.
- **Board:** a new page "Turbine" in three columns.
- **No new waiting:** no time on turning gear before anything is allowed.

Tags are those of [reference-plant.md](reference-plant.md): SZB, SNP, W4, DER, ASM. **CANDU** is the course of [C1]. **IND** is a general guide for large steam turbines [E1, E2, E3]. **SMR** is the design description of a 3000 rpm boiling water reactor turbine [G1], used for how things are built, not for values. **(A)** marks a value that we choose.

## 1. Sealing from cold

A shaft leaving the casing needs steam in its glands, or air leaks in. With the seal system missing, a condenser vacuum cannot be reached [E1]; without seal steam the in-leakage can be hundreds of cubic feet per minute higher [E2]. Large turbines supply it from main steam at start-up, and from an auxiliary supply where main steam cannot do it [E1]. From some load up the high pressure glands feed the others: about 40 % [E1 introduction; [N1] through the starting research], or below 25 % [E1 §3].

No description of the auxiliary steam of Sizewell B was found.

| | A. Main steam only (recommended) | B. Simple auxiliary steam supply |
|---|---|---|
| What it is | gland steam valve, fed from the steam generators | a second source: an auxiliary boiler as one switch, and a choice of source |
| Vacuum from cold | unsealed pumps cannot reach it; seal first, at 8 bar (A), about 170 °C | at any time, as now |
| New steps | open gland steam during the heat-up | start the boiler, open gland steam, change over to main steam |
| Deadlock | none: the steam generators warm on reactor coolant pump heat, the steam relief valves hold them | none |
| Waiting | none added (DER below) | none added |
| Cost | one valve | a system that gives one extra step per start-up and nothing after |

**Timing (DER).** The heat-up from 50 to 291 °C takes about 15 hours ([procedure.md](../plant/procedure.md)), some 16 K/h. The steam generators reach 8 bar at 170 °C, and the bypass may first open at 289.4 °C: about 7 hours later. The pull-down to 169 mbar takes about 53 minutes with three pumps.

**Cooling down (DER).** Residual heat removal can take over below 177 °C, where the steam generators are at about 9.4 bar. A seal limit of 8 bar lies below that, so the glands stay sealed until the condenser is no longer needed. The 12.8 bar that the Westinghouse seal header needs [N1] would lose the seals at about 193 °C, 16 K before residual heat removal can start.

### What changes in ADR 0014

| Part of [ADR 0014](../adr/0014-condenser-vacuum-and-hotwell.md) | A | B |
|---|---|---|
| "The turbine glands count as sealed" | air leaks at 0.02 kg/s when sealed, 1.5 kg/s (A) when open | the same |
| Vacuum pumps "need no steam" (also answer 5 of ADR 0012) | the pumps still need none; reaching the vacuum needs 8 bar in the steam generators | stays, with the auxiliary boiler running |
| Cold shutdown: pulling the vacuum is a step | moves from the start of the heat-up to after gland steam, at about 170 °C | stays, after the auxiliary boiler and gland steam |
| Other presets | gland steam open | the same, source main steam |
| Proof: "pull the vacuum from cold" in `heat-up` and `start-up` | the scripted operator seals first; recorded runs change | the same, with the boiler first |
| "No vacuum breaker" | stays: shutting the gland steam lets the air in | stays |

## 2. The three systems

Common rules, as for the pumps and valves built so far: a start that is not allowed is refused with the reason on the status LCD, and a protection puts the switch back to OFF or SHUT, where it stays until the operator acts.

### Lube oil, with jacking oil

A motor pump supplies the bearings while the shaft pump cannot, and positive displacement lift pumps raise the rotor at low speed [N1], [C1 module 10], [G1]. A DC pump backs them up [N1], [G1].

| | Lube oil pump | Jacking oil pump |
|---|---|---|
| Operator | OFF, ON | OFF, ON |
| By itself (M3.1) | nothing | nothing |
| By itself (M3.2) | STANDBY position: starts when the oil pressure falls; shaft pump takes over at 2700 rpm (A) | stops above 600 rpm and starts again below it on the way down |
| Refused | | without the lube oil pump (A) |
| Stopped by | | the lube oil pump stopping (A) |

- The control and trip oil of the valves comes with the lube oil: nothing to do in M3.1, and the turbine valve of M3.2 stays shut without it.
- No emergency DC pump (A): it matters when electricity or a pump fails, which is M3.5 and the faults.

### Turning gear

| | |
|---|---|
| Operator | OFF, ON |
| By itself | M3.2: lets go as the rotor speeds up and engages again when it stops, with the switch left on ON. A real gear does both by itself [C1 module 9], [N1], [G1] |
| Refused | without lube oil and jacking oil pressure [C1 module 11], [N1], [G1]; above 100 rpm [N1] |
| Stopped by | loss of either oil pressure; the switch goes to OFF |
| Refused to stop | while gland steam is open (A) |
| Effect | the rotor turns at 5 rpm (A): the speed reading leaves 0 |

A real rotor straightens for up to 24 hours before a run-up [C1 module 9]. Proposed: no waiting and no bow in M3.1 (A), see question 6.

### Gland steam

| | |
|---|---|
| Operator | valve SHUT, OPEN |
| By itself | the header holds its own pressure; a fan takes the leak-off to the gland condenser [E1], [G1], not shown |
| Refused | on a stopped rotor [C1 module 11]; without a condensate pump, which cools the gland condenser [C1 module 11], [G1] |
| Stopped by | the rotor stopping (A), an idea of steamboiler |
| Sealed | valve open and the steam generators at 8 bar (A) or more. Below that the valve stays open, the header pressure reads low and the glands are open |

[C1 module 11] also wants a cooling water pump running first, as leaking seal steam heats an uncooled condenser. Left out as an interlock (A): the model has no harm from it.

With these rules no order of switching leaves hot seal steam on a stopped rotor: stopping the lube oil stops the jacking oil, that stops the turning gear, and the stopped rotor shuts the gland steam. So the model needs no rotor bow.

### Warnings

Yellow, in a new row "Turbine" of the warnings panel. All (A).

| Warning | Comes on | Watched |
|---|---|---|
| Lube oil pressure low | below 0.8 bar, clears at 0.9 bar | while the rotor turns |
| Turning gear tripped | a protection stopped it | until it is switched on again |
| Gland seal lost | gland steam shut by itself, or open with too little steam | while the condenser is below 500 mbar |

"Condenser pressure high" of ADR 0014 follows on its own when the seals are lost.

### Order

From cold shutdown:

1. Cooling water pumps and a condensate pump.
2. Lube oil pump, jacking oil pump.
3. Turning gear.
4. Heat up. At about 170 °C (8 bar): gland steam.
5. Vacuum pumps. They may run earlier and then only reach about 300 mbar.
6. At 289.4 °C the bypass is available. The turbine is ready to roll.

A real plant runs condensate, oil, turning gear, gland steam, vacuum in this order; some pull part of the vacuum before sealing [C1 module 11].

On the way down:

1. Cool down on the bypass, sealed and with vacuum. At residual heat removal the condenser is no longer needed.
2. Vacuum pumps off, then gland steam shut. The air comes in through the glands. A real plant opens a vacuum breaker first and then stops the seal steam [C1 module 12].
3. Turning gear off. A real one stays on until the metal is below 100 to 150 °C, up to two days [C1 modules 9 and 12]. Metal temperature is left to M3.2.
4. Jacking oil pump and lube oil pump off.

After a turbine trip (M3.2) the order turns round: oil pumps again as the speed falls, turning gear at standstill, and gland steam as long as there is vacuum [C1 module 12], [N1].

## 3. Values, from 1800 to 3000 rpm

| Quantity | Westinghouse, 1800 rpm [N1] | Ours, 3000 rpm | Why |
|---|---|---|---|
| Bearing oil pressure | 14 to 18 psig (1.0 to 1.2 bar) | 1.1 bar (A), gauge | a bearing supply pressure, not a speed |
| Motor pump starts by itself (M3.2) | 11 to 12 psig (0.76 to 0.83 bar) | 0.8 bar (A) | same |
| Lift oil | 1200 to 1500 psig (83 to 103 bar) | 90 bar (A) | same; a 3000 rpm manual gives 74 to 118 bar [S1] |
| Turning gear needs | bearing oil 0.2 to 0.34 bar, lift oil 59 bar | bearing oil 0.3 bar, lift oil 60 bar (A) | same |
| Turning gear speed | about 1.5 rpm | 5 rpm (A) | chosen by the maker, mostly 2 to 10 rpm (IND [E3]); Siemens hydraulic gears 20 to 150 rpm [E3] |
| Turning gear refused above | 100 rpm | 100 rpm (A) | |
| Lift oil off above | about 600 rpm | 600 rpm (A) | set by the oil film; [E3] gives 600 rpm as its example |
| Shaft pump takes over | above 90 % of rated speed | 2700 rpm (DER) | the only one that scales |
| Seal steam header | 140 psig (9.7 bar), from 185 psig (12.8 bar) or more | works from 8 bar absolute (A) | see section 1 |
| Seal steam at the glands | 16 psia (1.1 bar absolute) | 1.1 bar absolute (A) | [E1] gives 2 to 5 psi (0.14 to 0.34 bar) above the atmosphere |
| Gland condenser | 14.6 psia | not modelled | |

In the model the oil pressures run up and down with their pumps in a fixed time (A; ADR 0020): they are readings that show the permissive, not a calculation. No source for these times was looked for.

## 4. Air with open glands

The model of ADR 0014 leaks 0.02 kg/s, about 35 scfm, close to the design leak of 30 scfm in an example of [E2]. A vacuum pump removes a volume, so the air pressure settles at leak × gas constant × temperature / pumped volume (DER, constants of `src/engine/vacuum.ts`). Steady condenser pressure with 3 / 2 / 1 pumps, running plant (steam at 20 °C):

| Leak | about scfm | 3 pumps | 2 pumps | 1 pump |
|---|---|---|---|---|
| 0.02 kg/s (sealed) | 35 | 27 mbar | 29 mbar | 35 mbar |
| 0.17 kg/s | 300 | 57 | 74 | 126 |
| 0.5 kg/s | 870 | 124 | 174 | 326 |
| 1.0 kg/s | 1700 | 225 | 326 | 629 |
| **1.5 kg/s** | 2600 | **326** | 477 | 932 |

- [E2] says "hundreds of cubic feet per minute". Taken as 300 scfm (0.17 kg/s) the condenser would still reach 57 mbar with these pumps, and gland steam would do nothing. That contradicts [E1], so the value is chosen for its effect.
- **1.5 kg/s (A):** above the 169 mbar block with all pumps, and above the 254 mbar turbine trip of Wolf Creek ([condenser-and-hotwell.md](condenser-and-hotwell.md)), so lost seals will also trip the turbine in M3.2.
- **Losing the seals while running** (two pumps on, one on standby, from 30 mbar): the warning after about 11 minutes, the standby pump with it, the bypass shut after about 17 minutes (DER).
- **With no pumps and open glands** the atmosphere is reached in about an hour and a half; sealed it takes days. So shutting the gland steam is our vacuum breaker.
- The leak stays constant up to the atmosphere, as now (A).
- **Seal steam as water and heat:** left out (A). It is a few kg/s at most and drains back to the condenser.

## 5. Board

**A new page "Turbine"**, opened from the secondary overview, in three columns at 1920 and at 1280 px, one plate per system:

| Oil | Shaft | Seals |
|---|---|---|
| Lube oil pump: lamp, OFF, ON; pressure LCD with scale | Turbine speed: rpm LCD | Gland steam: lamp, SHUT, OPEN; header pressure LCD with scale |
| Jacking oil pump: lamp, OFF, ON; pressure LCD with scale | Turning gear: lamp, OFF, ON | Condenser pressure, as a reading |
| | M3.2: run-up controls, turbine valve, trip | |

- The plates "Turbine speed" and "Turbine valve", placeholders on "Steam generation" since ADR 0013, move to this page. The fourth column there keeps the steam relief valve.
- Why a page: M3.1 adds four controls and M3.2 and M3.3 add the run-up and the generator. "Steam generation" has four columns and "Secondary loop" three full rows, and both are close to 720 px high.
- It takes the next free digit, 7, so that no shortcut moves.
- **Secondary overview:** the turbine shapes lose "Not installed yet" and open the page; they get the turning gear speed, a lamp for the Turbine warnings, the oil pumps and the gland steam valve on its line from the steam line. The turbine valve, generator and grid stay greyed.
- **Procedure:** the steps of section 2 join chapter 1, and gland steam moves the vacuum step down.
- Not tried in the browser. As for the earlier pages, a throwaway prototype at 1920 and 1280 px before the tickets.

## 6. Presets

| Preset | Lube oil | Jacking oil | Turning gear | Gland steam | Rotor | Vacuum |
|---|---|---|---|---|---|---|
| Cold shutdown | OFF | OFF | OFF | SHUT | stopped | none, as now |
| Hot standby, critical, 1 %, 10 %, 100 % (hidden) | ON | ON | ON | OPEN | turning, 5 rpm | as now |

The presets with a chosen or random history start as their preset does. From M3.3 the power presets above the bypass need the turbine loaded instead.

## 7. Found for M3.2 and later

- **Trip setpoints** were not found. The Westinghouse trips are low lube oil pressure, low vacuum, thrust bearing wear, overspeed and a solenoid [N1]. **The owner could download by hand** sections 5.8 and 11.3 of the Westinghouse Technology Systems Manual from nrc.gov.
- **Low vacuum trip:** 254 mbar at Wolf Creek is already in [condenser-and-hotwell.md](condenser-and-hotwell.md). It lies above our bypass block of 169 mbar, so it can serve M3.2.
- **Vacuum while running up** (CANDU, 1800 rpm): below 500 mbar to start, below 150 mbar at 800 to 1000 rpm, below 80 mbar near full speed [C1 module 11].
- **Overspeed trip** at about 110 to 112 % [C1 module 7, as in the starting research]: 3300 to 3360 rpm (DER).
- **Turning gear** lets go by itself when steam rolls the rotor; no one disengages it [C1 module 9].
- **Metal temperature** sets the run-up rate and how long the turning gear stays on [C1 modules 11 and 12].
- **Main steam isolation valves:** the gland steam has to branch off before them.
- **Synchronising:** nothing looked for.

## Choices for the owner

All ten decided as recommended on 29 December 2026: [ADR 0020](../adr/0020-turbine-support-systems.md).

1. **Sealing from cold?** Recommended: main steam only, without an auxiliary supply. It moves the vacuum step of ADR 0014 and re-records the runs with a heat-up.
2. **From which steam pressure do the seals work?** Recommended: 8 bar (A), below residual heat removal. The Westinghouse header needs 12.8 bar, which leaves a gap on the way down.
3. **Air leak with open glands?** Recommended: 1.5 kg/s (A). With 1.0 kg/s the bypass is still shut, but lost seals would not trip the turbine in M3.2.
4. **Jacking oil: a switch of its own, or with the lube oil pump?** Recommended: its own switch. It is a step of a real start-up, and it stops by itself from M3.2.
5. **Standby and emergency oil pumps?** Recommended: OFF and ON in M3.1, a standby position in M3.2 when there is a coast-down, no DC pump.
6. **Rotor bow and time on turning gear?** Recommended: neither. The interlocks prevent the bow, and the heat-up takes hours in which the gear already turns. A bow with a penalty can come with the faults.
7. **Interlocks as protections, or only as procedure?** Recommended: protections, as in section 2, though a real plant leaves some of them to the procedure.
8. **Where on the board?** Recommended: a new page "Turbine", with the turbine placeholders moved to it. The alternative, a fourth and fifth plate on "Steam generation", does not fit M3.2.
9. **Start state of the hot presets?** Recommended: as in section 6, ready to roll.
10. **Gland steam in the water and heat balance?** Recommended: no.

## Gaps

1. Sizewell B: nothing on auxiliary steam, gland steam, oil or turning gear.
2. No complete set of values of one 3000 rpm nuclear turbine.
3. Trip setpoints, section 7.
4. A measured in-leakage of open glands in kg/s.

## How the sources were read

On 29 December 2026. [C1] modules 9 and 12 were read, of modules 10 and 11 the parts on oil pressure, start-up order, gland steam and vacuum. Modules 1, 5 and 7 were not read again. [E1], [E2], [E3] and [G1] were turned into text and searched; the passages cited were read, not the drawn pages or figures. [S1] was seen only as a web search extract. [N1] was not opened again: its values come from the starting research, as nrc.gov refuses automated downloads. Steamboiler was searched for gland steam and turning gear and its tests and glossary entries read, for ideas only.

## Sources

- **C1** CANTEACH, course 234, *Turbine and Auxiliaries*, modules 9 to 12: <https://canteach.candu.org/Content%20Library/20042409.pdf> (module *n* is `200424nn.pdf`)
- **E1** EPRI 1013462, *Turbine Steam Seal System Maintenance Guide*: <https://restservice.epri.com/publicdownload/000000000001013462/0/Product>
- **E2** EPRI TR-112819, *Condenser In-Leakage Guideline*: <https://restservice.epri.com/publicdownload/TR-112819/0/Product>
- **E3** EPRI 1019645, *Turning Gear Maintenance Guide*, 2010: <https://restservice.epri.com/publicdownload/000000000001019645/0/Product>
- **G1** GE-Hitachi NEDO-34173 revision B, BWRX-300 UK design, chapter on the turbine, 2025: <https://www.gevernova.com/content/dam/gevernova-nuclear/global/en_us/documents/uk-smr/en/21.pdf>
- **S1** *Steam Turbine Maintenance Manual*, uploaded by a user, search extract only: <https://www.scribd.com/document/508498444/Steam-Turbine-Maintenance-Manual-1>
- **N1** as in [turbine-and-support-systems.md](turbine-and-support-systems.md#sources)
