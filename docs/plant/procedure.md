# Procedure

The operating procedure of the plant, from cold shutdown to about 30 % of full power on the bypass (ADR 0019). The board opens it with the button "Procedure" and shows the chapters below as they are written here, so a change of this file changes the board.

Each chapter has the four parts Start, Steps, Watch and End. A step reads: its number, the page, what to do, an arrow and the reading that shows it worked.

## 1. Heat-up

From Cold shutdown to Hot standby.

### Start

- Preset: Cold shutdown.
- All rods in, the four coolant pumps off, residual heat removal (RHR) in service.

### Steps

1. **Primary loop:** Check that pressure control is on, and press "Pressure control on" if it is not. → Primary pressure 25 bar or more.
2. **Primary loop:** Press "RHR off". → The residual heat removal is out of service.
3. **Primary loop:** Start the four coolant pumps. → Coolant flow rises to 100 % and the coolant average starts to rise.
4. **Secondary loop:** Switch the four cooling water pumps ON, then the three vacuum pumps ON. → Condenser pressure falls below 150 mbar, in about an hour.
5. **Secondary loop:** Switch condensate pump 1 ON and the deaerator heating ON. → Deaerator temperature reaches 105 °C, in about 16 minutes.
6. **Steam generation:** Switch the start-up feed pump ON and leave its flow in Automatic. → Steam generator level holds at 33 %.
7. **Primary loop:** Wait, at a high playback speed. → Primary pressure stays at 26 bar up to a coolant average of 177 °C, then rises with it to 155 bar. About 15 hours of plant time from step 3.

### Watch

- "RHR on, no heat-up" comes on with the fourth pump running and RHR in service: RHR takes out up to 30 MW, the four pumps add only 14 MW. That is why RHR goes off in step 2, before the pumps.
- A coolant pump does not start below 25 bar: switch pressure control on and wait.
- "Condenser pressure high": switch the vacuum pumps ON. Without vacuum or cooling water the bypass stays shut and the steam leaves through the steam relief valves.
- "Steam generator level low": the start-up feed pump is off, or its flow is in Manual.
- The status display says that withdrawal is blocked below 288 °C: that is as it should be until the end.
- A new alarm or warning brings the playback speed back to 1×.

### End

- Coolant average about 292 °C, primary pressure 155 bar.
- Steam pressure 76 bar, held by the bypass valve in automatic.
- Steam generator level 33 %, the start-up feed pump ON in Automatic.
- All rods in.

## 2. Approach to critical

From Hot standby to Critical.

### Start

- Preset: Hot standby.
- Coolant average 288 °C or more, primary pressure 155 bar, the four coolant pumps running.
- All rods in and no scram to reset.

### Steps

1. **Reactor:** Withdraw the shutdown banks, one group after the other: SA 1, SA 2, SB 1, SB 2, SC, SD, SE. Pick the bank and its group and hold OUT. → Core display at 100 % for each, then the next-group display says NEXT: A.
2. **Reactor:** Select "Rod sequence" and hold OUT until the reactivity reads +40 pcm, then let go. Above −300 pcm, let go also while the period shows under 100 s, and wait. → Source range climbs and the period is positive.
3. **Reactor:** When the lamp "Block available" of "Source range high" lights, at 10 000 counts/s, press its "Block". → The button lights and the source range reads OFF.
4. **Reactor:** When the intermediate range reads 0.0010 %, hold IN until the reactivity reads 0 pcm. → Reactivity within 10 pcm of 0, bank C about 31 % withdrawn.

### Watch

- "Short period, withdrawal blocked", below 30 s: wait, or hold IN. Below 15 s the reactor scrams.
- "Source range high" scrams at 100 000 counts/s if it is not blocked in time.
- "Coolant cold, withdrawal blocked": the coolant is below 288 °C.
- After a scram: wait until all rods are in, turn the scram handle to RESET and begin again.

### End

- Intermediate range about 0.0010 %, reactivity about 0 pcm.
- Source range blocked.
- Bank A out, bank B about 87 %, bank C about 31 %, bank D in.

## 3. To 1 % power

From Critical to 1 % power.

### Start

- Preset: Critical.
- Intermediate range about 0.0010 %, source range blocked, the start-up feed pump ON in Automatic.

### Steps

1. **Reactor:** Select "Rod sequence" and hold OUT until the reactivity reads +40 pcm, then let go. → Period about 200 s, reactor power climbs.
2. **Reactor:** Wait until the intermediate range reads 0.90 %, then hold IN until the reactivity reads 0 pcm. → Reactor power stays near 1 %.
3. **Reactor:** Hold 1 % on the intermediate range: below 0.90 % pull OUT to +10 pcm, above 1.1 % push IN to −10 pcm. → The intermediate range holds between 0.90 % and 1.1 %.
4. **Steam generation:** Watch the steam generators take the heat. → Steam flow about 17 kg/s, level at the programmed level.

### Watch

- "Short period, withdrawal blocked": let go of OUT earlier. Below 15 s the reactor scrams.
- "Steam generator level low": the start-up feed pump is off, or its flow is in Manual.
- Reactivity falls by itself as the fuel and the coolant warm: trim with the rods.

### End

- Reactor power 1 %, coolant average about 292 °C.
- Steam flow about 17 kg/s, all of it fed by the start-up feed pump.

## 4. To 10 % power

From 1 % power to 10 % power.

### Start

- Preset: 1 % power.
- Source range blocked, the other startup blocks not available below 10 %.
- Condensate pump 1 running and the deaerator heating on, for the feed pump.

### Steps

1. **Reactor:** Select "Rod sequence" and hold OUT until the reactivity reads +40 pcm, and again each time it has fallen below +30 pcm. → Reactor power climbs.
2. **Secondary loop:** At 2.0 % power, switch feed pump 1 ON. → The feedwater valve opens and takes the flow over from the start-up feed pump.
3. **Reactor:** At 9.5 % power, hold IN until the reactivity reads 0 pcm. Then trim: below 9.5 % pull OUT to +10 pcm, above 10.5 % push IN to −10 pcm. → Reactor power holds at 10 %.
4. **Steam generation:** When the flow set of the start-up feed pump reads 0.0 kg/s, switch it to STANDBY. → Its lamp goes off; feedwater flow and steam flow about 150 kg/s.

### Watch

- "Steam generator level low" or "high": the level control has it, wait and do not move the rods.
- "Feed pumps tripped": on a high steam generator level or a low deaerator level. On STANDBY the start-up feed pump starts by itself.
- Above 10 % the scrams on low primary pressure and on low coolant flow come into force.
- At 25 % the intermediate range and power range low setting scram: stay below.

### End

- Reactor power 10 %, coolant average about 294 °C.
- One feed pump running, the start-up feed pump on STANDBY.
- Steam generator level at its programmed level.

## 5. To about 30 % on the bypass

From 10 % power to about 30 %, the most without a turbine.

### Start

- Preset: 10 % power.
- One feed pump running, the start-up feed pump on STANDBY, the cooling water pumps and the vacuum pumps running.

### Steps

1. **Reactor:** Select "Rod sequence" and hold OUT until the reactivity reads +40 pcm. → Reactor power passes 10 % and the two "Block available" lamps light.
2. **Reactor:** Press "Block" of "Intermediate range high" and of "Power range high, low setting". → Both buttons light.
3. **Reactor:** Hold OUT to +40 pcm again each time the reactivity has fallen below +30 pcm, until reactor power reads 29 %. → Coolant average and steam flow rise.
4. **Reactor:** At 29 % hold IN until the reactivity reads 0 pcm. Then trim: below 29 % pull OUT to +10 pcm, above 30 % push IN to −10 pcm. → Reactor power holds at about 30 %.
5. **Steam generation:** Read the room on the bypass. → Steam pressure 76 bar, bypass opening about 65 %, room left about 15 %.

### Watch

- Without the two blocks the reactor scrams at 25 %.
- A block comes off by itself when power falls back to 10 %.
- "Bypass near its limit" and "Bypass at its limit": lower the power. Past the limit, about 44 %, the steam relief valves open.
- "Steam generator level low" or "high": the level control has it, wait and do not move the rods.
- "Feed pumps tripped": lower the power, the start-up feed pump gives only 30 kg/s.

### End

- Reactor power about 30 %, coolant average about 298 °C.
- Steam flow about 490 kg/s on one feed pump.

## In the simulator

The order and the figures come from the golden scenarios. The tests follow each chapter from its preset with only the actions it names (`sim/golden/procedure.test.ts`) and compare its figures with the engine (`src/board/Procedure.test.tsx`).
