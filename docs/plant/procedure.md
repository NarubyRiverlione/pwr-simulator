# Procedure

The operating procedure of the plant, from cold shutdown to 100 % turbine load on the grid, from 60 % back to an open breaker, and from hot standby back to cold shutdown (ADR 0019). The board opens it with the button "Procedure" and shows the chapters below as they are written here, so a change of this file changes the board.

Each chapter has the four parts Start, Steps, Watch and End, and chapter 2 a table of xenon. A step reads: its number, the page, what to do, an arrow and the reading that shows it worked.

## 1. Heat-up

From Cold shutdown to Hot standby.

### Start

- Preset: Cold shutdown.
- All rods in, the reactor tripped on "Steam generator level low", the four coolant pumps off, residual heat removal (RHR) in service.
- Steam generator level 5 %, the storage tank full.

### Steps

1. **Primary loop:** Check that pressure control is on, and press "Pressure control on" if it is not. → Primary pressure 25 bar or more.
2. **Steam generation:** Switch the start-up feed pump ON and leave its flow in Automatic. It fills the steam generators from the storage tank at 60 kg/s. → Steam generator level reaches 33 % and holds there, in about 16 minutes.
3. **Reactor:** Turn the scram handle to RESET. The reactor stands tripped from the start, on the low steam generator level. → The "Scram" tile goes out.
4. **Primary loop:** Press "RHR off". → The residual heat removal is out of service.
5. **Primary loop:** Start the four coolant pumps. → Coolant flow rises to 100 % and the coolant average starts to rise.
6. **Secondary loop:** Switch the four cooling water pumps ON, then condensate pump 1 ON and the deaerator heating ON. → Deaerator temperature reaches 105 °C, in about 16 minutes.
7. **Turbine:** Switch the lube oil pump ON and, once its pressure is up, the jacking oil pump ON. → Lube oil pressure 1.1 bar and jacking oil pressure 90 bar, in a few seconds.
8. **Turbine:** Switch the turning gear ON. → Turbine speed reaches 5 rpm.
9. **Steam generation:** Press the isolation valves OPEN. → The lamp reads "Isolation valves open", after 5 seconds.
10. **Turbine:** Wait, at a high playback speed, until "Steam pressure" on the page Steam generation reads 8 bar, at a coolant average of about 170 °C, then press gland steam OPEN. → Gland steam pressure 100 mbar. About 7 hours of plant time from step 5.
11. **Secondary loop:** Switch the three vacuum pumps ON. → Condenser pressure falls below 150 mbar, in about an hour.
12. **Primary loop:** Wait, at a high playback speed. → Primary pressure stays at 26 bar up to a coolant average of 177 °C, then rises with it to 155 bar. About 15 hours of plant time from step 5.

### Watch

- "RHR on, no heat-up" comes on with the fourth pump running and RHR in service: RHR takes out up to 30 MW, the four pumps add only 14 MW. That is why RHR goes off in step 4, before the pumps.
- A coolant pump does not start below 25 bar: switch pressure control on and wait.
- Gland steam and the bypass get their steam through the main steam isolation valves: shut, there is no seal and no vacuum.
- Gland steam comes before the vacuum pumps: with open glands so much air leaks in that they only reach about 300 mbar.
- "Condenser pressure high": check that gland steam is OPEN and switch the vacuum pumps ON. Without vacuum or cooling water the bypass stays shut and the steam leaves through the steam relief valves.
- "Steam generator level low" stands at the start and goes out while step 2 fills. Later it means that the start-up feed pump is off, or its flow is in Manual.
- The status display says that withdrawal is blocked below 288 °C: that is as it should be until the end.
- A new alarm or warning brings the playback speed back to 1×.

### End

- Coolant average about 292 °C, primary pressure 155 bar.
- Steam pressure 76 bar, held by the bypass valve in automatic.
- Steam generator level 33 %, the start-up feed pump ON in Automatic.
- The main steam isolation valves open.
- The turbine on turning gear at 5 rpm, the gland steam open and the condenser under vacuum.
- All rods in.

## 2. Approach to critical

From Hot standby to Critical.

### Start

- Preset: Hot standby.
- Coolant average 288 °C or more, primary pressure 155 bar, the four coolant pumps running.
- All rods in and no scram to reset.
- "Power before scram" reads "—": there is no xenon, so skip steps 1 and 3.

### Steps

1. **Reactor:** Read "Power before scram" and "Hours since scram", add the plant time gone since the preset was loaded to the hours, and look up the xenon in the table below. → 825 ppm less that figure is about the boron to dilute to.
2. **Reactor:** Withdraw the shutdown banks, one group after the other: SA 1, SA 2, SB 1, SB 2, SC, SD, SE. Pick the bank and its group and hold OUT. → Core display at 100 % for each, then the next-group display says NEXT: A.
3. **Reactor:** Turn the boron switch to 25,000 L of water, press "Dilute" and "Start", and "Start" again each time it ends. The hours go on while you dilute: press "Stop" when "Boron concentration" reads 825 ppm less the figure for the hours as they are by then. Use a high playback speed: after a high peak it takes about 7 hours. → "Boron concentration" reads 825 ppm less that figure.
4. **Reactor:** Optional, to predict critical: press "Show plot", "New plot" and "Against rod steps", and "Take point". In step 5, let go after about every 100 steps, wait for the count rate to settle and press "Take point". Early points predict critical too late: the core can go critical far sooner. → "Predicted critical" reads a number of steps from the second point.
5. **Reactor:** Select "Rod sequence" and hold OUT until the reactivity reads +40 pcm, then let go. Above −300 pcm, let go also while the period shows under 100 s, and wait. → Source range climbs and the period is positive.
6. **Reactor:** When the lamp "Block available" of "Source range high" lights, at 10 000 counts/s, press its "Block". → The button lights and the source range reads OFF.
7. **Reactor:** When the intermediate range reads 1.0e-8 A, hold IN until the reactivity reads 0 pcm. → Reactivity within 10 pcm of 0; without xenon, bank C about 31 % withdrawn.

### Xenon after a scram

The xenon to expect, in ppm of boron, the unit of "Boron concentration", for the power before the scram and the hours since. 240 ppm of xenon holds the core down as much as 240 ppm more boron: dilute that much, from 825 to about 585 ppm. 1 ppm is worth about 12 pcm. Between the figures, read between them.

| Hours | 30 % | 50 % | 80 % | 100 % |
| ----- | ---- | ---- | ---- | ----- |
| 0     | 160  | 200  | 235  | 250   |
| 2     | 175  | 230  | 295  | 335   |
| 4     | 180  | 250  | 340  | 390   |
| 6     | 180  | 260  | 360  | 420   |
| 8     | 175  | 255  | 365  | 430   |
| 10    | 165  | 250  | 355  | 425   |
| 12    | 155  | 235  | 340  | 410   |
| 16    | 135  | 205  | 300  | 365   |
| 20    | 110  | 170  | 255  | 305   |
| 24    | 90   | 140  | 210  | 255   |
| 30    | 65   | 100  | 150  | 180   |
| 36    | 45   | 70   | 105  | 125   |
| 48    | 20   | 30   | 45   | 60    |
| 60    | 10   | 15   | 20   | 25    |
| 72    | 5    | 5    | 10   | 10    |

### Watch

- "Short period, withdrawal blocked", below 30 s: wait, or hold IN. Below 15 s the reactor scrams.
- "Source range high" scrams at 100 000 counts/s if it is not blocked in time. "Startup scram near" comes on at 50 000 counts/s.
- "Coolant cold, withdrawal blocked": the coolant is below 288 °C.
- After a scram: wait until all rods are in, turn the scram handle to RESET and begin again.
- "Shutdown margin low" ("Cold shutdown margin low") comes on below about 682 ppm: expected when diluting against xenon. The xenon is gone in two or three days, and the cold core could then go critical with all rods in. Before that, and if you give up the start-up, put all rods in and borate to 825 ppm; the warning clears at 689 ppm.
- Critical, the xenon goes on decaying: hold 0 pcm with IN, and borate when the control banks are far in.
- All control banks out and not critical: there is more xenon than you diluted for, dilute more.

### End

- Intermediate range about 1.0e-8 A, reactivity about 0 pcm.
- Source range blocked.
- Without xenon: bank A out, bank B about 87 %, bank C about 31 %, bank D in.
- With xenon the boron is lower, and the rods stand where the xenon left by then puts them.

## 3. To 1 % power

From Critical to 1 % power.

### Start

- Preset: Critical.
- Intermediate range about 1.0e-8 A, source range blocked, the start-up feed pump ON in Automatic.

### Steps

1. **Reactor:** Select "Rod sequence" and hold OUT until the reactivity reads +40 pcm, then let go. → Period about 200 s, reactor power climbs.
2. **Reactor:** Wait until the intermediate range reads 9.0e-6 A, then hold IN until the reactivity reads 0 pcm. → Reactor power stays near 1 %.
3. **Reactor:** Hold 1.0e-5 A on the intermediate range: below 9.0e-6 A pull OUT to +10 pcm, above 1.1e-5 A push IN to −10 pcm. → The intermediate range holds between 9.0e-6 A and 1.1e-5 A.
4. **Steam generation:** Watch the steam generators take the heat. → Steam flow about 17 kg/s, level at the programmed level.

### Watch

- "Short period, withdrawal blocked": let go of OUT earlier. Below 15 s the reactor scrams.
- "Steam generator level low": the start-up feed pump is off, or its flow is in Manual.
- Reactivity falls by itself as the fuel and the coolant warm: trim with the rods.
- Xenon from before the start decays, and the power climbs by itself: trim with the rods, and borate when they are far in.
- Less than about 8 hours after a scram the xenon still rises and the reactivity falls: pull OUT to +40 pcm again, also while waiting in step 2.
- After a recent scram decay heat adds to the steam flow: about 25 kg/s instead of 17 kg/s eight hours after 100 %.
- "Shutdown margin low" stays on after diluting against xenon: borate to 825 ppm before you shut down or the xenon is gone.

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
- At 25 % power, 2.5e-4 A on the intermediate range, the intermediate range and power range low setting scram: stay below. "Startup scram near" comes on at 20 %, 2.0e-4 A.
- Xenon from before the start goes on changing: hold the power with the rods, or with boron when they are far in or out.

### End

- Reactor power 10 %, coolant average about 294 °C.
- One feed pump running, the start-up feed pump on STANDBY.
- Steam generator level at its programmed level.

## 5. Turbine run-up

From 10 % power to the turbine at 3000 rpm.

### Start

- Preset: 10 % power.
- Reactor power about 10 %, the bypass valve in automatic, the main steam isolation valves open.
- One feed pump running and the cooling water pumps running.
- The turbine tripped, not reset yet: its lamp reads "Tripped" and "First cause" NOT RESET.

### Steps

1. **Turbine:** Check what the turbine needs: the lube oil pump ON, the jacking oil pump ON, the turning gear ON and gland steam OPEN. → Lube oil pressure 1.1 bar, jacking oil pressure 90 bar, turbine speed 5 rpm, gland steam pressure 100 mbar and condenser pressure about 23 mbar.
2. **Steam generation:** Read the bypass before the turbine takes steam. → Bypass opening about 20 %, steam pressure 76 bar.
3. **Turbine:** Press RESET. → The trip lamp reads "Reset" and "First cause" NONE.
4. **Turbine:** Press 500. → Turbine speed reads 500 rpm, in under 2 minutes, and the turning gear lamp reads "Disengaged".
5. **Turbine:** Check the oil, the condenser and the trip at 500 rpm. → Lube oil pressure 1.1 bar, jacking oil pressure 90 bar, condenser pressure about 23 mbar and "First cause" NONE.
6. **Turbine:** Press 1500. → Turbine speed reads 1500 rpm, in under 4 minutes.
7. **Turbine:** Check at 1500 rpm that the jacking oil pump has stopped by itself, above 600 rpm, and leave its switch ON. → Jacking oil pressure 0 bar, lube oil pressure 1.1 bar and turbine steam flow about 3 kg/s.
8. **Turbine:** Press 3000. → Turbine speed reads 3000 rpm, in 5 minutes.
9. **Turbine:** Check at 3000 rpm that the speed holds and the steam flow has settled. → Turbine valve opening about 1.0 %, turbine steam flow about 20 kg/s.
10. **Steam generation:** Read the bypass again: it has given up what the turbine takes. → Bypass opening about 18 %, steam pressure still 76 bar.
11. **Turbine:** Switch the lube oil pump to STANDBY. → Its lamp reads "Off" and lube oil pressure stays 1.1 bar, from the shaft oil pump.
12. **Turbine:** Optional, to see the overspeed trip: press OVERSPEED TEST. → In about a minute the turbine trips at 3300 rpm: the trip lamp reads "Tripped", "First cause" OVERSPEED, and the alarm "Turbine trip" comes on.
13. **Turbine:** Optional, after the test: press RESET, then 3000. → The trip lamp reads "Reset" and turbine speed comes back to 3000 rpm.

### Watch

- "Turbine trip" is a red alarm that names the first cause: overspeed, condenser pressure, lube oil pressure, reactor scram, no cooling water pump or isolation valves shut. The bypass takes the steam back and the reactor runs on. Find the cause, press RESET and pick a speed again, from any speed.
- RESET is refused while the cause of a trip stands, and below 5 rpm. The status display gives the reason.
- There is no turbine valve by hand: the speed control holds the speed.
- Keep reactor power about 10 %. With too little power the turbine draws on the heat in the plant: the coolant cools, the bypass shuts and rod withdrawal is blocked.
- OVERSPEED TEST is accepted only at 3000 rpm.
- Do not switch the lube oil pump OFF: below 2700 rpm the shaft oil pump no longer keeps the pressure up.
- A lube oil pump that started from STANDBY does not stop by itself: at 3000 rpm switch it ON, then STANDBY again.
- A new alarm or warning brings the playback speed back to 1×.

### End

- Turbine speed 3000 rpm, held, the trip lamp "Reset".
- Turbine steam flow about 20 kg/s, the rest of the steam through the bypass, its opening about 18 %.
- Reactor power 10 %, coolant average about 294 °C, steam pressure 76 bar.
- The lube oil pump on STANDBY, the jacking oil pump ON and stopped by the speed, the turning gear ON and disengaged.

## 6. Synchronising and load

From the turbine at 3000 rpm to 60 % turbine load, and back to an open breaker.

### Start

- Preset: 10 % power.
- The end of chapter 5: after loading the preset, follow chapter 5 first, without its optional steps.
- Turbine speed 3000 rpm, held, the trip lamp "Reset", the breaker lamp "Open".
- Reactor power 10 %, the bypass valve in automatic, one feed pump and condensate pump 1 running.

### Steps

1. **Reactor:** Select "Rod sequence" and hold OUT until the reactivity reads +40 pcm. → Reactor power passes 10 % and the two "Block available" lamps light.
2. **Reactor:** Press "Block" of "Intermediate range high" and of "Power range high, low setting". → Both buttons light.
3. **Reactor:** Hold OUT to +40 pcm again each time the reactivity has fallen below +30 pcm, until reactor power reads 14.5 %. Then hold IN until the reactivity reads 0 pcm. → Reactor power about 15 %.
4. **Steam generation:** Check that the bypass valve is in automatic. → Steam pressure 76 bar, bypass opening about 26 %.
5. **Generator:** Press RAISE twice. → Turbine speed climbs to 3002 rpm, and the synchroscope turns once in 25 to 38 s.
6. **Generator:** Press ARM and wait, at most a minute, for 12 o'clock. → The breaker lamp reads "Closed", turbine load 5 %, electrical output about 57 MWe.
7. **Generator:** Press the load rate 1 %/min and turn the load setpoint to 60 %. → Turbine load climbs, and the steam moves from the bypass to the turbine.
8. **Steam generation:** Wait, and do not move the rods, until the bypass is shut. → Bypass opening 0 %, at about 14 % turbine load and 15 % reactor power.
9. **Reactor:** From here keep the coolant average on the reference temperature beside it: more than 1 K below, hold OUT for a moment, more than 1 K above, hold IN. → At 40 % turbine load the coolant average reads within 2.8 K of the reference, about 298 °C.
10. **Secondary loop:** At about 40 % turbine load, switch condensate pump 2 ON. → Two condensate pumps run and the deaerator level stays 50 %.
11. **Reactor:** Keep following the reference temperature until the load is there. → Turbine load 60 %, electrical output about 715 MWe, reactor power about 59 %, coolant average about 301 °C.
12. **Reactor:** Turn the boron switch to 3500 L of boric acid, press "Borate" and "Start", and press "Stop" when "Injected" reads 1000 L. Keep the coolant average on the reference temperature with the rods meanwhile. → In about 15 minutes "Boron concentration" reads about 776 ppm, and the rods have come out: bank C about 95 %, bank D about 38 %.
13. **Generator:** To come down, turn the load setpoint to 5 %. → Turbine load falls at 1 %/min.
14. **Reactor:** Follow the reference temperature down with IN, and leave the rods once reactor power reads 12 %. → Turbine load 5 %, reactor power about 10 %, the bypass open again.
15. **Generator:** Press OPEN. → The breaker lamp reads "Open", electrical output 0 MWe and turbine speed 3000 rpm.

### Watch

- "Coolant off programme": the coolant is more than 2.8 K off the reference temperature, with the bypass shut. Move the rods, or press HOLD LOAD until the coolant is back.
- Move no rods in while the bypass is still open: reactor power falls below 10 %, the two blocks come off, and at 25 % power the reactor scrams.
- With the rods still the coolant cools as the load rises. Below 288 °C rod withdrawal is blocked: take less load or dilute.
- OPEN is refused above 10 % turbine load: "unload first".
- A turbine trip above 50 % reactor power scrams the reactor, also TRIP by hand. Below it the bypass takes the steam and the reactor runs on.
- ARM is refused if the speed is not 3001 to 3003 rpm: trim again.
- The turbine never matches the grid exactly: at 3000 rpm the synchroscope creeps round, once in a few minutes. After one RAISE ARM can wait up to 100 s.
- "Exhaust moisture high": expected from about 23 % turbine load, as long as the reheater is off.
- One condensate pump is still enough at 60 % turbine load, as part of the steam goes from the turbine to the deaerator.
- When the load is held for many hours, xenon builds up from about three hours on: the rods go further out, and then dilute.
- A new alarm or warning brings the playback speed back to 1×.

### End

- The breaker open, turbine speed 3000 rpm, held.
- Reactor power about 10 %, coolant average about 294 °C, steam pressure 76 bar, the bypass valve taking the steam.
- One feed pump and two condensate pumps running, the start-up feed pump on STANDBY.
- To go on to 100 % power instead of coming down, leave this chapter after step 12, without steps 13 to 15, and follow chapter 7.
- To stop here, press TRIP on the page Turbine and follow chapter 8.

## 7. To 100 %

From 60 % to 100 % turbine load.

### Start

- Preset: 10 % power.
- The end of the load part of chapter 6: after loading the preset, follow chapter 5 first, without its optional steps, and then chapter 6 up to step 12, without the way down.
- Turbine load 60 %, the breaker lamp "Closed", the bypass shut, reheater steam OFF.
- Coolant average about 301 °C, on the reference temperature, reactor power about 59 %, "Boron concentration" about 776 ppm, bank D about 38 %.
- One feed pump and two condensate pumps running.

### Steps

1. **Secondary loop:** Check that condensate pumps 1 and 2 run, and switch feed pump 2 ON, before 65 % turbine load: one feed pump cannot carry full load. → Two feed pumps and two condensate pumps run, feedwater flow about 1050 kg/s.
2. **Steam generation:** Press TEMPERATURE on the bypass valve, which stays in automatic. → Bypass opening stays 0 %, the difference within 2.8 K.
3. **Turbine:** Switch "Reheater steam" ON, and keep the coolant average on the reference temperature with the rods meanwhile and from here on. → In about 4 minutes "Exhaust moisture" reads below 12 %, and reactor power climbs from about 59 % towards 66 %.
4. **Reactor:** Make room for the rods: turn the boron switch to 5000 L of water, press "Dilute" and "Start", and press "Stop" when "Injected" reads 1500 L. Keep following the reference temperature meanwhile. → In about 5 minutes "Boron concentration" falls by about 6 ppm.
5. **Generator:** Press the load rate 3 %/min and turn the load setpoint to 100 %. → Turbine load climbs 3 % each minute.
6. **Reactor:** Keep following the reference temperature until the load is there: more than 1 K below, hold OUT for a moment, more than 1 K above, hold IN. → In about 14 minutes turbine load reads 99 to 100 %, electrical output about 1210 MWe, reactor power about 101 % and coolant average about 308 °C.
7. **Reactor:** Check the plant at full load. → Delta T about 34 K, below its warning, primary pressure about 155 bar, bank C 100 % and bank D about 77 % withdrawn.
8. **Reactor:** From here xenon builds up and the rods come out further. Keep following the reference temperature, and when bank D reads 90 % or more, turn the boron switch to 5000 L of water, press "Dilute" and "Start", and press "Stop" when "Injected" reads 2500 L. → "Boron concentration" reads about 10 ppm less, and bank D about 80 %.

### Watch

- "Coolant off programme": the coolant is more than 2.8 K off the reference temperature. Move the rods, or press HOLD LOAD until the coolant is back.
- Without the dilution of step 4 bank D can reach 100 % before the load does, and the coolant then cools.
- "Exhaust moisture high" ends a few minutes after "Reheater steam" is ON.
- Turbine load reads just under 100 % while the coolant is a little below its reference temperature: the turbine valve needs 70 bar of steam for full load, and at full load there is 70.4 bar. Hold OUT for a moment.
- "Cold shutdown margin low" is expected at high load, once you have diluted against xenon below about 682 ppm.
- After a large drop of the turbine load the bypass opens by itself on TEMPERATURE and takes the steam, and the reactor stays far above the load. Hold IN until the bypass is shut, then follow the reference temperature again.
- Both feed pumps lost: the reactor scrams within half a minute, on "Feedwater below steam flow". The start-up feed pump starts from STANDBY: leave it in Automatic and wait. The steam generator level reads 0 % for about 20 minutes, and no steam generator runs dry.
- One feed pump lost at full load: the other cannot carry it, and the reactor scrams on low steam generator level after about a minute and a half.
- A turbine trip above 50 % reactor power scrams the reactor. Below it, in TEMPERATURE mode, the bypass opens only half and the steam relief valve stays open: hold IN until it shuts.
- When the load is held for many hours the xenon goes on changing: hold the coolant on its reference with the rods, and dilute as in step 8.
- A new alarm or warning brings the playback speed back to 1×.

### End

- Turbine load 99 to 100 %, electrical output about 1210 MWe, the breaker closed.
- Reactor power about 100 %, coolant average about 309 °C, steam pressure about 70 bar.
- Two feed pumps and two condensate pumps running, "Reheater steam" ON, the bypass shut in automatic on TEMPERATURE.
- About 25 minutes of plant time from step 1 to full load.
- The way down from 100 % is not in the procedure yet. To go on with another chapter, load its preset: "Hot standby" for the cool down in chapter 8.

## 8. Cool down

From Hot standby to Cold shutdown.

### Start

- Preset: Hot standby.
- All rods in and "Boron concentration" 825 ppm: after diluting, borate first.
- The four coolant pumps running, pressure control on, the start-up feed pump ON in Automatic.
- The main steam isolation valves open.
- The cooling water pumps running, the turbine tripped and on turning gear with the gland steam open and the condenser under vacuum.
- After chapter 5 or 6: press TRIP on the page Turbine, with the breaker open. Then press SCRAM and, once all rods are in, turn the scram handle to RESET. Switch the start-up feed pump ON and the feed pumps OFF, and borate to 825 ppm.
- After a trip the turbine needs about 80 minutes to come to rest: wait until "Turbine speed" reads 5 rpm and the turning gear lamp "Engaged".

### Steps

1. **Steam generation:** Press "Low temperature override", then every 10 minutes lower the bypass setpoint by a tenth, from 76 bar to 69, 62, 56 and so on, down to 9 bar. → Coolant average falls below 177 °C and primary pressure below 30 bar, in about 3.5 hours.
2. **Primary loop:** Press "RHR on". → The residual heat removal is in service.
3. **Steam generation:** Press "Low temperature override" again, to switch it off. → The bypass shuts: the condenser is no longer needed.
4. **Secondary loop:** Switch the three vacuum pumps OFF. → All three lamps are off and the condenser pressure starts to rise.
5. **Turbine:** Press gland steam SHUT. → Gland steam pressure 0 mbar, and air comes in through the glands.
6. **Steam generation:** Press the isolation valves SHUT. → The lamp reads "Isolation valves shut", after 5 seconds.
7. **Turbine:** Switch the turning gear OFF. → Turbine speed falls to 0 rpm, in half a minute.
8. **Turbine:** Switch the jacking oil pump OFF, then the lube oil pump OFF. → Jacking oil pressure and lube oil pressure fall to 0 bar.
9. **Primary loop:** Stop three of the coolant pumps. → Less pump heat, so RHR cools faster.
10. **Primary loop:** Wait, at a high playback speed, until the coolant average reads 60 °C, then stop the last pump. → Coolant average settles at 50 °C. About 4 hours from step 2.

### Watch

- "Pressurizer pressure low" comes on as the pressure follows the coolant down: that is expected.
- "Bypass near its limit" or "Steam generator level low": you cool too fast for the decay heat, wait longer before the next setpoint.
- Do steps 3 to 5 right after step 2. RHR cools the steam generators too, and below 8 bar of steam, about 15 minutes later, the glands no longer seal: "Gland seal lost".
- The turning gear does not stop while the gland steam is open.
- Stop the oil pumps only when the rotor stands, or "Lube oil pressure low" comes on.
- After a recent scram the decay heat slows RHR: the last step can take half a day.
- A new alarm or warning brings the playback speed back to 1×.

### End

- Coolant average 50 °C, primary pressure about 26 bar.
- Residual heat removal in service, the four coolant pumps off.
- The turning gear and the oil pumps off, the gland steam and the isolation valves shut and no vacuum.
- All rods in. The rest of the secondary side may run on; the Cold shutdown preset has it off.

## In the simulator

The order and the figures come from the golden scenarios. The tests follow each chapter from its preset with only the actions it names (`sim/golden/procedure.test.ts`) and compare its figures with the engine (`src/board/Procedure.test.tsx`). The table of xenon is also the reference card "Xenon after a scram" on the reactor page.
