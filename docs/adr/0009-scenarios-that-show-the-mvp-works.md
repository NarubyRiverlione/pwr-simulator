# Headless scenarios and plant bands say when the MVP works

**Golden path**, run through commands and snapshots only, by a scripted operator who reacts to what it reads:

| Scenario | Shows |
|---|---|
| Hold each preset for 1 hour | nothing drifts, no alarm |
| Heat up, cold shutdown to hot standby | pumps, RHR, pressure programme |
| Approach to critical from hot standby | rod worths, source level, period |
| Raise power, critical to full power | startup blocks, temperature feedback |
| Scram from full power and restart | decay heat, reset |
| Start up, cold shutdown to full power in one session | the handovers between the stages above |

**Edge:** continuous rod withdrawal (block, then scram), a pump lost at power, pressure control switched off, withdrawal tried while cold, power raised on natural circulation until the delta T scram, all pumps tripped at full power. The session-ending limits get unit tests, because the protections should stop an operator from reaching them. "Steam generators dry" (#108) has no protection yet, so a scenario reaches it too: the hotwell and the storage tank run empty.

The bands are loose enough for a believable plant and tight enough to catch a broken model:

| Check | Target |
|---|---|
| Full power: coolant average | 309 ± 2 °C |
| Full power: hot leg / cold leg | 325 ± 4 / 290 ± 4 °C |
| Full power: steam pressure | 70 ± 1 bar |
| Full power: average fuel temperature | 850 ± 50 °C |
| Cold, all rods in | −3100 ± 200 pcm |
| Hot standby, all rods in | −4200 ± 200 pcm |
| Critical preset: bank C | step 70 ± 10 |
| Heat-up on pump heat | 14 ± 3 hours |
| 1 hour after a full-power scram: decay heat | 1.3 ± 0.3 % |

Since [#202](https://github.com/NarubyRiverlione/pwr-simulator/issues/202) the plant holds full power again: the hour at the 100 % preset checks the coolant, leg, steam and fuel targets above ([ADR 0023](0023-extraction-steam-and-full-power.md)).

**When a check fails:** only values marked as assumed may be tuned. Sourced values stay, nothing is added to speed a process up, and a band is widened only by the owner's decision.

**In every scenario:** no invalid numbers, pressure and temperatures within physical range, energy balance closing within 1 %, the same result at every playback speed in the named scenarios. Every scenario is stepped directly. Since [#219](https://github.com/NarubyRiverlione/pwr-simulator/issues/219) only a few are also replayed, with a speed that changes every second of plant time (1×, 10×, 60×, 300×, and round again), and the two are compared each second. Both runs call the same `engine.step()`, so the replay tests the clock and not the plant, and it nearly doubled the time of a scenario. The clock also has its own unit test, which holds each speed for ten minutes. The replayed ones are `approach-to-critical` (a long run with the rods), `scram-restart` (a scram, which drops the speed partway through a second), `pressure-control-off-short` (a refused command and a recovery; pressure control is switched on again after 20 minutes) and `preset-changes` (the only one that loads another preset during the run). The scram follows three hours at power, not the 48 it takes for the slowest decay heat to build up: the decay heat unit test checks the band after two days instead, and no scenario holds the plant at power that long. One extra test checks that the fastest rod withdrawal stays well short of prompt critical.

**Recorded runs:** each golden run's main values over time are committed and compared with a tolerance.

**Done:** every golden and edge scenario passes, and the owner has played through from cold shutdown to full power on the board.
