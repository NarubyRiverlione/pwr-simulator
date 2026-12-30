# Turbine and support systems

Overall research for epic 3 of [ADR 0012](../adr/0012-from-reactor-to-whole-plant-in-two-epics.md), 29 December 2026. It settles what spans several milestones. Control values, trip setpoints, synchronising and the board stay with the research of each milestone.

Tags are those of [reference-plant.md](reference-plant.md): SZB, SNP, W4, DER, ASM. Two are new: **GEN** is a generic four-loop Westinghouse plant of about 1228 MWe [H1], **CANDU** is a training course for a heavy water plant with an 1800 rpm wet steam turbine [C1]. CANDU is used for how things are built and in which order they start, not for values. Conversions are DER.

## Verdict

- **Machine:** Sizewell B has two 3000 rpm turbine generators of about 630 MW. One machine of twice the size is proposed (A).
- **Heat balance:** a complete public one at full power exists for GEN [H1]. It gives the pressures, the reheat and the extraction points. Its final feedwater is 227 °C, as ours.
- **Model:** add entropy to the water module and give each turbine section an efficiency. Pressures between the stages are in proportion to the flow.
- **Support systems for M3.1:** lube oil, turning gear and gland steam. Control oil is taken together with the lube oil. Drains, warming and generator cooling are left out.

## 1. The machine

| Quantity | Value | Tag | Source |
|---|---|---|---|
| Turbine generators | 2, full speed, 622.5 MW gross each | SZB | [T1], search extract, not opened |
| Later rating | 630 MW each, 3000 rpm, moisture separation and steam reheating | SZB | [T2], abstract in a search extract, paper not read |

Not found for Sizewell B: the number of cylinders, separators and feedwater heaters, the condenser pressure, any support system value and any trip setpoint.

**One or two?** Two sets would double the board and make the operator do every turbine step twice, without a new decision. One set is proposed, with the speed of Sizewell B.

## 2. Heat balance at full power

GEN at 3651.5 MWt [H1], pages A12 and G. One high pressure turbine, two-stage reheat, three double flow low pressure turbines, seven heater stages, turbine driven feed pumps.

| Point | Pressure | Temperature or moisture | Flow |
|---|---|---|---|
| Steam generator outlet | 61.9 bar | 278 °C, dry | 2021 kg/s |
| High pressure first stage | 44.9 bar | | |
| High pressure exhaust | 13.3 bar | about 11 % moisture | |
| After the separator | 12.7 bar | 0.5 % moisture, 95 % removed | |
| After the first reheater | 12.5 bar | 217 °C | |
| Low pressure inlet, after the second | 12.1 to 12.3 bar | 263 °C | 1389 kg/s |
| Exhaust, three condenser shells | 85, 95, 113 mbar | about 10 % moisture | |
| Final feedwater | | 227 °C | 2021 kg/s |

| Extraction | Pressure | Feeds |
|---|---|---|
| High pressure turbine | 31.1 bar | heater 7, first reheater |
| High pressure turbine | 20.4 bar | heater 6 |
| High pressure exhaust | 13.1 bar | heater 5 |
| Low pressure turbines | 6.4, 2.9, 1.1, 0.39 bar | heaters 4 to 1 |

- The second reheater is heated by main steam.
- Shaft power: 398 MW high pressure, 850 MW low pressure, so 32 % and 68 %. Losses 6 MW mechanical and 15 MW electrical. Gross 1228 MWe, 33.6 % of the heat.
- Scaled to 3411 MWt that is about 1147 MWe (DER). Sizewell B gives about 1245 MWe [T1]. A colder sea is one cause: GEN cools with water at 28.5 °C. Our steam is also at 70 bar at full load, not 62.

For our model (A):

- **Heaters:** one low pressure and one high pressure heater group instead of seven stages. The deaerator of M2.3 takes its steam at its own extraction.
- **Reheat:** one stage, heated by main steam, unless M3.4 finds that two give the operator something.
- **Feed pumps** stay electric ([condensate-and-feedwater.md](condensate-and-feedwater.md)).
- **Target output:** M3.4 chooses it from the model with our condenser, not from GEN. Researched since in [extraction-steam-and-full-power.md](extraction-steam-and-full-power.md).

## 3. Engine model

The water module has density, enthalpy and heat capacity, no entropy. IAPWS-IF97 gives entropy from the same equations of regions 1 and 2 ([water-properties.md](water-properties.md)), so it is a small addition.

| Option | How | For | Against |
|---|---|---|---|
| **Efficiency per section (proposed)** | expand at constant entropy, apply an efficiency, split off moisture | steam pressure and condenser pressure change the output by themselves | needs entropy and tuning against the balance above |
| Enthalpy table | fixed drops from the balance, scaled by flow | no new water properties | the vacuum does not matter for the output, which takes away a reason to watch it |

- **Pressures between the stages** are about proportional to turbine load, except at very small loads [C1, module 1]. So flow gives the pressures, and the turbine valve gives the flow.
- **Moisture** costs efficiency, erodes blades and adds to overspeed, as water flashes to steam after a trip [C1, module 1].
- To check the model: GEN values in, GEN power out, within a few percent.

## 4. Support systems

The start-up order of [C1, modules 9 to 12]:

1. Condensate running.
2. Lube oil pump, then jacking oil. The turning gear motor is interlocked on their pressure.
3. Turning gear. It straightens the rotor and lets it warm evenly, for up to 24 hours after a long stop.
4. Gland steam, never on a stopped rotor, as it bends it. Its condenser needs condensate and cooling water.
5. Condenser vacuum. Some plants seal before pulling vacuum, others after part of it.
6. Control oil for the valves. Some plants use the lube oil.
7. Run up. The turning gear lets go by itself as the speed rises. The gear motor, jacking oil and auxiliary oil pump stop at their speeds, as the pump on the shaft takes over.

After a trip the order turns round: the oil pumps start again as the speed falls, the turning gear takes the rotor at standstill, and it stays on until the metal is below 100 to 150 °C, up to two days. Gland steam goes off only after the vacuum is broken, and before the turning gear stops [C1, module 12]. The Westinghouse manual agrees: a tripped turbine still gets gland steam, as the vacuum is there [N1].

| System | In M3.1? | The operator's step | What happens without it |
|---|---|---|---|
| Lube oil, with jacking oil | **yes** | start the pump | no turning gear; turbine trip in M3.2 |
| Turning gear | **yes** | engage before sealing | rotor bends, no run-up |
| Gland steam | **yes** | open after the turning gear | air leaks in, vacuum falls |
| Control and trip oil | with lube oil (A) | none of its own | valves shut |
| Steam drains and warming | no | | mostly waiting; water in the turbine is a fault |
| Generator hydrogen, seal oil, stator water | no | | no new decision for the operator |
| Shaft eccentricity and vibration | in M3.2 as readings | | gives the turning gear its visible effect |

- **Gland steam changes [ADR 0014](../adr/0014-condenser-vacuum-and-hotwell.md)**, which counts the glands as sealed until epic 3. Open glands become a larger air leak (A).
- **Waiting:** the turning gear can run while the plant heats up, which takes hours already. So it need not add waiting, and no time has to be shortened.
- **Presets:** hot standby and the power presets need the turbine on turning gear and sealed, or the vacuum of a running plant is lost at the start.
- **No auxiliary boiler** is in our plant. A real one seals the glands with it from cold, and with main steam once the plant is hot [N1]. Without it, sealing waits for steam from the steam generators. M3.1 research has to fit that to the vacuum from cold of ADR 0014.
- **Control oil** is in a real Westinghouse plant a fluid of its own for the valves, with a separate trip oil fed from the lube oil system [N1]. Folding both into the lube oil is a simplification.

### Values of the Westinghouse plant

All W4, from [N1], pressures as gauge unless marked. It runs at 1800 rpm, so the speeds are to be scaled or marked (A).

| Quantity | Value |
|---|---|
| Bearing oil from the motor pump | 14 to 18 psig (1.0 to 1.2 bar) |
| Motor pump starts by itself at | 11 to 12 psig (0.76 to 0.83 bar) |
| Emergency DC pump starts at | 10 to 11 psig (0.69 to 0.76 bar) |
| Pump on the shaft takes over | above 90 % of rated speed |
| Lift (jacking) oil | 1200 to 1500 psig (83 to 103 bar), off above about 600 rpm |
| Turning gear needs | bearing oil 3 to 5 psig (0.2 to 0.34 bar), lift oil 850 psig (59 bar) |
| Turning gear speed | about 1.5 rpm |
| Turning gear starts | by itself below 1.5 rpm; refused above 100 rpm |
| Seal steam header | 140 psig (9.7 bar), from at least 185 psig (12.8 bar) of steam |
| Seal steam at the glands | 16 psia (1.1 bar absolute) |
| Gland condenser | 14.6 psia, held by fans |
| High pressure glands seal themselves | above about 40 % load |

Trips by the trip oil: low lube oil pressure, low vacuum, thrust bearing wear, overspeed and a solenoid. This section gives no setpoints.

## 5. Found for M3.2

Researched since in [turbine-run-up.md](turbine-run-up.md), and the generator and load of M3.3 in [generator-and-load.md](generator-and-load.md).

- **Overspeed trip** at about 110 to 112 % of rated speed [C1, module 7].
- **Vacuum while running up** (CANDU, 1800 rpm): start below 500 mbar, below 150 mbar at about half speed, below 80 mbar near full speed [C1, module 11].
- **Low vacuum trip** at 250 to 500 mbar in [C1, module 5]. Our bypass shuts at 169 mbar (ADR 0014). With the CANDU value the turbine would run on while the bypass is blocked. The 254 mbar of Wolf Creek ([condenser-and-hotwell.md](condenser-and-hotwell.md)) lies close above the block and can serve M3.2.
- **Run-up rate** depends on the metal temperature: cold slow, hot fast. A hot turbine run up slowly is cooled by the steam [C1, module 11]. No rate was given. A cold run-up at a real rate can take an hour or more, which M3.2 has to weigh.

## Decided

By the owner on 29 December 2026:

1. **One turbine generator.**
2. **Turbine model:** an efficiency per section, with entropy in the water module.
3. **Support systems of M3.1:** lube oil, turning gear and gland steam, with control oil folded into the lube oil.

## Open for M3.1

- **Sealing from cold:** our plant has no auxiliary boiler. Either the vacuum waits for steam from the steam generators, or a simple auxiliary steam supply is added. This touches [ADR 0014](../adr/0014-condenser-vacuum-and-hotwell.md). Researched in [turbine-support-systems.md](turbine-support-systems.md), with the values, interlocks, board and presets of M3.1.

## Sources

- **H1** Sargent & Lundy for Idaho National Laboratory, *Heat Balance Model Analysis and Equipment Assessment for 30% Thermal Extraction from a Nuclear Power Plant*, SL-017758, 2023. Only its baseline case is used here: <https://lwrs.inl.gov/content/uploads/11/2024/08/HeatBalanceModelAnalysis.pdf>
- **C1** CANTEACH, course 234, *Turbine and Auxiliaries*, modules 1, 5, 7 and 9 to 12: <https://canteach.candu.org/Content%20Library/20042401.pdf> (module *n* is `200424nn.pdf`)
- **T1** *Sizewell B reference design*, record at OSTI: <https://www.osti.gov/etdeweb/biblio/6196826>
- **T2** J. A. Hesketh and J. Muscroft, *Steam turbine generators for Sizewell 'B' nuclear power station*, 1990: <https://journals.sagepub.com/doi/abs/10.1243/PIME_PROC_1990_204_025_02>
- **N1** NRC, Westinghouse Technology Systems Manual §7.3, *Westinghouse Turbine and Auxiliaries*, rev 0703, downloaded by the owner: <https://www.nrc.gov/docs/ML1122/ML11223A247.pdf>
