# A condenser with vacuum, a hotwell, and a bypass that needs both

**Status: accepted, built in M2.2: the condenser and its temperature and pressure, the four cooling water pumps, the air and the three vacuum pumps, the condenser shut-off on lost cooling water and on condenser pressure, the warning on that pressure, the steam relief valves by hand, the page "Condenser" with a placeholder for the condensate pumps of M2.3, the hotwell and condensate storage tank with makeup and reject and their warnings, the session limit "Steam generators dry", and the feedwater heating with the energy balance of the secondary side.** Changed by [ADR 0020](0020-turbine-support-systems.md), built in M3.1: open turbine glands leak air, so the vacuum can no longer be pulled from cold: the glands are sealed first, at 8 bar of steam, and shutting the gland steam breaks the vacuum on the way down. Changes the bypass and the steam relief valves of [ADR 0013](0013-free-steam-pressure-bypass-and-steam-valves.md), and adds a session limit to [ADR 0007](0007-protections-alarms-and-session-limits.md). Values and sources are in [the research](../research/condenser-and-hotwell.md); (A) marks an assumed value.

Until now the bypass steam left the model and matching feedwater appeared. That automatic feedwater stayed in M2.2, drawing on the hotwell; [ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md) replaced it by the feedwater valve, set by hand (M2.3) or by level control (M2.4, [ADR 0016](0016-level-control-low-level-scram-and-feed-pump-trips.md)). In M2.2 the steam condenses, the water collects in the hotwell and the feedwater draws from it. The bypass works only while the condenser does, and the operator has to pull the vacuum before using it.

## Condenser

- **One condenser with one pressure**: conductance 239 MW/K at full cooling water flow, with the square root of the flow below that. The three shells of the sister plants only serve the turbine's efficiency.
- **Condenser pressure is steam pressure plus air pressure.** The steam pressure follows at once from the heat that arrives and the cooling water flow. It is never below the vapour pressure of the warmer of the sea and the hotwell water.
- **The bypass valve drops the steam to the condenser pressure without taking heat out of it**, so the condenser gets the full enthalpy of the steam. The flow through the valve does not depend on the condenser pressure.
- **The sea is always 12 °C**, the mean over the year at Sizewell.
- **Four cooling water pumps**, each a quarter of 51.5 m³/s (A), started and stopped by hand.
- **Three electric vacuum pumps**, each off, on standby or on. They remove a volume of air, so the pull-down slows by itself: with three pumps about 50 minutes from the atmosphere to 169 mbar. A pump on standby starts at 133 mbar and then runs until the operator switches it. The switch of a pump that started from standby stays on STANDBY while it runs; pressing STANDBY again changes nothing, and going from ON to STANDBY stops the pump until the pressure reaches 133 mbar. None pulls below the vapour pressure of its seal water, which is at 17 °C (A), 5 °C above the sea: about 19 mbar. The heating of that water is left out.
- **Air is a mass** that leaks in at a small fixed rate (A). The turbine glands counted as sealed until M3.1; open glands now leak far more ([ADR 0020](0020-turbine-support-systems.md)). There is no vacuum breaker of its own, for the operator or on a pump trip.

## Condenser shut-off

- The bypass shuts when the condenser pressure reaches **169 mbar**, and may open again below 150 mbar (A). It also shuts **at once when no cooling water pump runs**, whatever the pressure.
- It comes back as after the low temperature shut-off: by itself in automatic; in manual the opening stays at 0 until the operator opens it.
- The low temperature override does not lift it. When both shut-offs apply, the status LCD names the condenser, as the operator can act on that one.
- The steam pressure then rises to the steam relief valves. Nothing scrams: without a turbine there is nothing to trip.

## Steam relief valves by hand

One control for the four. **Automatic** works as in ADR 0013, at a fixed 78.6 bar. **Manual** holds the opening set with a knob like that of the bypass. The knob is always there; in automatic the engine refuses it ([#138](https://github.com/NarubyRiverlione/pwr-simulator/issues/138)). No shut-off acts on them: without a condenser they are the only way to cool down. The alarm "Steam relief valve open" also comes on when they are opened by hand, as it follows the valve.

## Hotwell and condensate storage tank

- The **hotwell** holds 602 m³ (100 %), with its normal level at 50 %. That the published figure is the full volume is assumed (A).
- **Makeup** starts at 44 % and is fully open at 17 %. **Reject** starts at 58 % and is fully open at 83 %. These are the levels of the Westinghouse manual, on a scale of 48 inches (A). Each passes 300 kg/s fully open (A), as much as the steam relief valves together.
- Each has a switch: **AUTO, OPEN, SHUT**. The level is too slow to need a knob.
- Reject works without a condensate pump until M2.3 brings them; from then on it needs one ([ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md)).
- Makeup passes nothing into a full hotwell, and reject nothing into a full tank, also with the switch on OPEN (A): the hotwell cannot hold what is in the tank.
- A full hotwell still takes the condensate, as with reject on SHUT the water has nowhere else to go, and then reads above 100 %. The warning at 70 % comes long before. A flooded hotwell has no further consequence ([ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md)).
- The **condensate storage tank** holds 1700 m³. It starts at 85 %, 1445 m³ (A), and full at cold shutdown (see Presets). Steam let out to the atmosphere is lost, so a long cooldown without a condenser uses it up: in about 95 minutes at full relief flow, in about 36 hours at 1 % decay heat.
- The feedwater draws from the hotwell and stops when that is empty.
- The water has one density, 1000 kg/m³ (A). The hotwell water has one temperature, mixed from the condensate and the makeup, so that the heat balance closes; the tank is at 12 °C (A), as the sea. Real condensers reheat the condensate to saturation, which is left out.

## Feedwater heating

The feedwater still arrives at the temperature of ADR 0013, but now starts as cold condensate. The heat for that, about 70 MW at 10 % power, 300 MW at 30 % and up to 510 MW with the bypass fully open, has a readout and counts in the energy balance. In M2.3 it becomes the heat of the deaerator and the high pressure heater together ([ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md)).

It is the feedwater flow times the enthalpy of the feedwater, from the water tables at the rated steam pressure, less that of the hotwell water, 4.19 kJ/(kg·K) times its temperature, as the condenser and the hotwell count water. So one enthalpy is used on each side of the heater and the balance closes; the few kJ/kg by which the tables lie above 4.19 × T at 76.3 bar are in the heating.

The balance of the secondary side: heat from the primary loop, feedwater heating and makeup in; cooling water, reject and steam to the atmosphere out; the rest stored in the steam generators and the hotwell. The condensate storage tank lies outside it: it stays at 12 °C, so the heat of rejected water is gone there.

A simplification of the model: while the bypass is still shutting after the last cooling water pump stops, steam arrives and nothing takes its heat, about 202 MJ from 10 % power and 2015 MJ from 30 %. The balance names it as heat not taken, in the snapshot only.

Another one: hotwell water warmer than the steam alone would make the condenser holds it at the temperature of that water. The cooling water would then take more than the steam gives off, up to about 2000 MW just after all pumps trip at full power, 1300 MW after a scram and 90 MW in a cooldown, and so cool the condenser faster. The balance counts what the steam gives off, so it closes, but the condenser stays too warm for a while.

## Session limit

A session ends with **"Steam generators dry"** when they hold less than a quarter (A) of their water at no load. The heat transfer of the model does not know that tubes are uncovered. The low level scram comes well before this ([ADR 0016](0016-level-control-low-level-scram-and-feed-pump-trips.md)).

## Warnings

All yellow, in a new row "Condenser" of the warnings panel. All values are (A):

| Warning | Comes on | Clears |
| --- | --- | --- |
| Condenser pressure high | above 135 mbar | at 125 mbar |
| Hotwell level low | below 30 % | at 32 % |
| Hotwell level high | above 70 % | at 68 % |
| Storage tank low | below 53 % | at 55 % |

- "Condenser pressure high" is watched only while the bypass could otherwise open: the coolant above the low temperature shut-off, or the override on. It would be lit all through cold shutdown otherwise. At the end of a heat-up it tells the operator who forgot the vacuum.
- 53 % of the storage tank is what the Westinghouse manual reserves for the auxiliary feedwater.

## Presets

- **Cold shutdown:** the condenser is full of air, and all cooling water and vacuum pumps are off. Pulling the vacuum becomes a step of the start-up and of the heat-up card, now chapter 1 of the procedure ([ADR 0019](0019-operating-procedure-on-the-board.md)).
- **All others:** four cooling water pumps on, two vacuum pumps on and one on standby, the vacuum steady.
- All start with the hotwell at its normal level. The tank starts at 85 %, 1445 m³ (A), and full at cold shutdown.

**Decided on 1 January 2027; the tank content is built, the level of the steam generators at cold shutdown not yet** ([#126](https://github.com/NarubyRiverlione/pwr-simulator/issues/126), [#217](https://github.com/NarubyRiverlione/pwr-simulator/issues/217), [#218](https://github.com/NarubyRiverlione/pwr-simulator/issues/218)). On the way to full power about 40 t of water moves from the steam generators to the hotwell, which rises to about 56 %. That is below the 58 % of automatic reject, and reject by hand passed nothing into the full tank. So:

- **Built** ([#217](https://github.com/NarubyRiverlione/pwr-simulator/issues/217)): **all presets but cold shutdown** start with the tank at 85 %, 1445 m³ (A).
- **Cold shutdown** keeps the full tank (built), and **is to start** (not built, [#218](https://github.com/NarubyRiverlione/pwr-simulator/issues/218)) with the steam generators at 5 % level (A) ([ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md)). Filling them takes about 56 t out of the tank, which makes the room.
- Reject keeps going back to the tank. A drain on the tank was not chosen: no water enters the secondary side from outside, so it would have almost nothing to do.
- The normal level of the tank in a real plant, and what happens to reject when it is full, were not found.

## Board

Chosen by the owner from a throwaway prototype at 1920 and 1280 px (local branch `prototype/condenser-page`).

- **The page "Condenser" has a wall and a desk**, like the primary loop panel, until M2.3 gives it three columns ([ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md)). This replaces the three columns of [ADR 0012](0012-from-reactor-to-whole-plant-in-two-epics.md). In M2.4 it took the name "Secondary loop", and the page of that name below became "Steam generation".
  - **Wall**, five small plates in one row, each with one reading: condenser pressure, condenser temperature, hotwell level, storage tank and feedwater heating. The two levels and the pressure have a gauge scale; that of the pressure is logarithmic.
  - **Desk**, three plates: the cooling water pumps with their flow; the vacuum pumps with the lamp of the condenser shut-off; the hotwell valves, makeup and reject, with their flows. The last one has a placeholder for the condensate pumps.
- **The page "Secondary loop" keeps its three columns.** The hand control of the steam relief valves is a plate of its own, "Steam relief valve", at the top of the third column beside the bypass valve: the opening with its scale, Automatic and Manual, and the knob, which works in manual. The turbine placeholders move down.
- **The overview shows the condenser and the hotwell**, not the storage tank, makeup and reject: the page "Condenser" has them. ([ADR 0015](0015-condensate-deaerator-and-feedwater-by-hand.md) splits the overview in two and puts them on the secondary one.) The warning "Storage tank low" lights the lamp of the hotwell.

## Names

They go into the glossary with the tickets that build them, as ADR 0012 says.

- **Condenser**: where bypass steam turns back into water, under vacuum, by cooling with sea water.
- **Condenser pressure**: the absolute pressure in the condenser, in mbar. "Vacuum" names the state and is never a number.
- **Cooling water pump**: a pump that sends sea water through the condenser. _Avoid_: circulating water pump
- **Vacuum pump**: an electric pump that takes air out of the condenser. _Avoid_: CAR, air extraction pump
- **Condenser shut-off**: the shutting of the bypass valve by itself for lack of vacuum or cooling water. _Avoid_: condenser interlock
- **Hotwell**: the bottom of the condenser, where the water collects.
- **Makeup** and **reject**: water from the condensate storage tank into the hotwell, and back.
- **Condensate storage tank**: the store of clean water for the secondary side.
- **Feedwater heating**: the heat that brings the feedwater from the hotwell to its temperature.

## Proof

- Golden: pull the vacuum from cold, also as a step of `heat-up` and `start-up`.
- Golden: cool down on the steam relief valves by hand, without a condenser.
- Edge: the cooling water pumps lost one by one at 30 % power, until the bypass shuts and the steam relief valves take over.
- Edge: hotwell and tank run empty.
- In every scenario the water balances: steam generators, hotwell, tank, and steam lost to the atmosphere.

Recorded runs that change are recorded anew only with the owner's approval.

## Considered options

- **Steam ejectors**, alone or after a pump as in steamboiler: rejected. The sister plants have electric pumps only, and ejectors would make the vacuum depend on steam.
- **The heat held by the water in the condenser tubes:** left out. It delays the pressure by up to a few minutes after the cooling water stops, but the bypass has then already shut on the pump signal.
- **Steam relief valves with an adjustable setpoint:** left out. Opening by hand is enough for a cooldown.
- **An endless storage tank:** rejected. Steam to the atmosphere would cost nothing.
- **Other layouts of the page "Condenser"**: tried in the prototype and rejected. Three columns in the order the water flows, a flow diagram with the controls at their equipment, and readouts in the left third with the controls on the right.
- **The relief valve control inside the "Steam" plate, or one set of controls shared with the bypass valve:** rejected in the same prototype.
- **Red alarms, or a scram on loss of vacuum:** left out until there is a turbine to trip.

## Consequences

- A heat-up without a vacuum ends on the steam relief valves instead of the bypass.
- One cooling water pump carries about 30 % power, so the condenser rarely limits. What the operator does is pull the vacuum, and react when the cooling water goes.
- The safety valve capacities found in the research are a separate ticket, as they correct M2.1.
