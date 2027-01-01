# Generator and load: synchronising, turbine load and the scram on a turbine trip

**Status: accepted, built in M3.3.** Built with [#183](https://github.com/NarubyRiverlione/pwr-simulator/issues/183): turbine load, the breaker, the electrical output, the bypass warning, and on the page "Generator" the plates "Generator breaker" and "Turbine load"; with [#184](https://github.com/NarubyRiverlione/pwr-simulator/issues/184) synchronising, and the plates "Synchroscope" and "Speed trim"; with [#185](https://github.com/NarubyRiverlione/pwr-simulator/issues/185) the reference temperature, its warning and on the page "Generator" the plate "Reference temperature"; with [#186](https://github.com/NarubyRiverlione/pwr-simulator/issues/186) the scram on a turbine trip; with [#187](https://github.com/NarubyRiverlione/pwr-simulator/issues/187) chapter 6 of the procedure, the generator on the secondary overview and the plant diagram, and the golden runs `load-up`, `trip-low-load` and `trip-high-load`. Decided by the owner on 30 December 2026, for M3.3 of [ADR 0012](0012-from-reactor-to-whole-plant-in-two-epics.md) ([#182](https://github.com/NarubyRiverlione/pwr-simulator/issues/182), [#183](https://github.com/NarubyRiverlione/pwr-simulator/issues/183), [#184](https://github.com/NarubyRiverlione/pwr-simulator/issues/184), [#185](https://github.com/NarubyRiverlione/pwr-simulator/issues/185), [#186](https://github.com/NarubyRiverlione/pwr-simulator/issues/186), [#187](https://github.com/NarubyRiverlione/pwr-simulator/issues/187)). Changes [ADR 0021](0021-turbine-run-up.md), where a turbine trip does not scram and the speeds can always be picked, [ADR 0013](0013-free-steam-pressure-bypass-and-steam-valves.md) on the bypass warning, and [ADR 0019](0019-operating-procedure-on-the-board.md) on the chapters. Values and sources are in [the research](../research/generator-and-load.md); (A) marks an assumed value.

M3.3 connects the turbine at 3000 rpm to the grid, moves the steam from the bypass to the turbine, and brings the load up and down by hand.

**Turbine load** is the steam flow of the turbine in percent of its flow at full load, 1743 kg/s to the high pressure turbine (1908 until M3.4). "Load" alone stays what it was: all the steam that leaves the steam generators.

## Synchronising

- **The operator** trims the speed by 1 rpm a press, 2995 to 3005 rpm (A), until the synchroscope turns slowly, and presses ARM, which arms the check relay. The button was called CLOSE until 30 December 2026, but it does not close the breaker itself.
- **A check relay** closes the breaker at the next 12 o'clock, if the speed reads 3001 to 3003 rpm (A) and the turbine is reset; otherwise ARM is refused with the reason. If that changes during the wait of at most 100 s, ARM is cancelled with the reason and has to be pressed again.
- **A speed offset** of 0.2 to 0.4 rpm (A), fast or slow, keeps the synchroscope creeping round at 3000 rpm, once in 2.5 to 5 minutes, and shows why the speed has to be trimmed ([#191](https://github.com/NarubyRiverlione/pwr-simulator/issues/191)). The speed control holds it at the setting of 3000 rpm only, with the trim on top; on the grid the speed is exactly 3000 rpm. The readouts round it away. The board draws it for every preset and passes it in with the preset, so the engine stays without randomness ([ADR 0001](0001-browser-only-behind-commands-and-snapshots.md)); without one it is 0, as in scenarios. "Restart" keeps it. The check relay takes a speed up to 0.45 rpm (A) outside the band, so that it goes by what reads there. After two presses of RAISE the light goes round in 25 to 38 s; after one, ARM can wait up to 100 s.
- **No damage from a bad closure**, as the relay does not allow one. The moment to hit would be a second or so, too short at any playback above 1×.
- **The synchroscope** follows up to 10 rpm of slip (A). Further off it rests at 6 o'clock (A), where it also starts with a preset. On the grid it stands at 12 o'clock with a slip of 0, and it starts from there after OPEN. Its face is white with a ring of 24 LEDs, one every 15°, of which only the nearest is lit: green at 12 o'clock, red elsewhere. The owner chose it on 31 December 2026 instead of a dial with a needle.
- **The speed trim** is taken only with the speed control set to 3000 rpm. OPEN gives up a waiting ARM.
- **No voltage, excitation, reactive power or generator cooling.** On a grid with a fixed voltage they give one match before ARM and nothing after it. They can come later as an extension.

## Turbine load

- **On closing the turbine load goes to 5 % at once**, without the rate: a generator without load would run as a motor within seconds.
- **Setpoint from 5 to 100 %** (5 to 60 % (A) until M3.4, [#202](https://github.com/NarubyRiverlione/pwr-simulator/issues/202)) in steps of 1 %, by a knob, at a rate of 1, 3 or 5 %/min (A), the same up and down. HOLD LOAD sets the setpoint to the present turbine load. A load control holds the steam flow whatever the steam pressure.
- **No limit from fuel or turbine metal.** The coolant temperature limits the operator: rods can follow 5 %/min, diluting alone not quite 1 %/min.
- **The stop at 60 % is a choice, not a limit of the plant.** The turbine could go to 100 %. M3.4 changes the flows and the output at high load, so all work above 60 % would be done twice, and the start-up feed pump after a scram from full power is checked there. At 60 % the reactor is at about 65 %, past the 50 % of the scram, and one feed pump is enough. M3.4 takes the stop away, which [#202](https://github.com/NarubyRiverlione/pwr-simulator/issues/202) did: the highest setpoint is now 100 %.
- **Electrical output** = (shaft power − 18 MW of rotor losses) × 0.988 (A). It is shown as computed: about 715 MWe at 60 % (57 at 5 %). It was 866 until M3.4 brought extraction steam ([ADR 0023](0023-extraction-steam-and-full-power.md)), as the stand-in heater heated the feedwater for free.
- **The second condensate pump** is started by the operator before about 50 %, without an interlock. Forgotten, the deaerator level falls, with its warnings and trips.

## Breaker

- **While it is closed** the grid holds 3000 rpm. The speeds, the speed trim and the overspeed test are refused with "generator on the grid".
- **OPEN by hand is refused above 10 % turbine load** (A), with "unload first". Losing the load at high power belongs to M3.4, with its bypass mode. TRIP works at any load.
- **After OPEN** the speed control takes over at 3000 rpm by itself. **A turbine trip** opens the breaker at once and the rotor coasts down. Both put the setpoint back to 5 % and the rate to 1 %/min.

## Reference temperature

- **291.7 °C + 17.3 K × turbine load** (A): 309 °C at full load. Without a lag. With the breaker open the turbine load is the steam that holds the rotor at speed, about 1 %, so it then reads about 291.9 °C, and 291.7 °C with the rotor at rest.
- **"Coolant off programme"**, yellow, on beyond 2.8 K either way and off below 2.0 K (A), only with the breaker closed and the bypass shut. While the bypass is open it holds the steam pressure, and the coolant is off the programme without a mistake of the operator. Shut is below 0.5 % opening, open again from 1 % (A).
- **No automatic rod control**, as ADR 0012 has it: following the reference with rods and boron is the work of the operator.

## Trips

- **A turbine trip above 50 % reactor power (A) scrams**, whatever its cause, by hand included. The scram has the cause "turbine trip".
- **It acts at the moment of the trip**, not as long as the turbine stands tripped. Every preset starts with the turbine tripped, so raising power on the bypass would otherwise scram at 50 %, and the 100 % preset at once.
- **Alarms:** a trip by a protection gives the scram and the red "Turbine trip"; a trip by hand only the scram, as ADR 0021 has it.
- **No other new turbine trips.** The level scram, the delta T warnings and the feed pump trips already tell the operator.
- **A trip can leave no bypass:** with the isolation valves shut or no cooling water pump running. From about 30 to 49 % reactor power the relief valves then open fully and one or two safety valves lift, without a scram, until the operator inserts rods. Accepted by the owner.

## Bypass

**"Bypass near its limit" and "Room left" subtract the heat that the turbine takes.** The marks on the scale of the heat to the steam generators move up by as much. With all the heat to the steam generators they would give a false warning all through the loading. "Room left" says what the bypass can still take now, not whether it could take over after a turbine trip.

## Board, presets and procedure

- **A new page "Generator"**, key 8: synchronising, turbine load and reference temperature. The page "Turbine" is full.
- **Layout: two rows of plates**, chosen by the owner on 30 December 2026 from four tried in [#182](https://github.com/NarubyRiverlione/pwr-simulator/issues/182). Above, in thirds: "Synchroscope" with the turbine speed and the slip; "Speed trim" with LOWER, RAISE and an LCD for the state of the synchronising and its refusals; "Generator breaker" with the lamp, ARM, OPEN and the electrical output. Below, two thirds for "Reference temperature": a diagram, and beside it the reference, the coolant average and the difference; one third for "Turbine load": setpoint, turbine load, knob, rate and HOLD LOAD, centred vertically. It fits at 1920 and 1280 px without scrolling.
- **The diagram** has the coolant average against turbine load: the programme as a line, the band of 2.8 K around it, the setpoint, the 288 °C below which rod withdrawal is blocked, and a dot where the plant is, yellow while the warning stands. Following the line is the main work while loading.
- **HOLD LOAD**, not HOLD: the knob has the word HOLD at its middle position.
- Not chosen: the plates of "Turbine load" and "Reference temperature" without a diagram, three columns, and the diagram with the synchronising in a narrow column beside it.
- **The reference temperature** is also beside the coolant average on "Reactor" and "Primary loop", where the rods and the boron are.
- **No new preset.** Each starts with the turbine tripped and the breaker open; the run-up is 10 minutes, one at 10×.
- **Procedure:** the chapter "To about 30 % on the bypass" goes, as a plant with a turbine is not run that way; its golden run stays. "Turbine run-up" becomes chapter 5, "Synchronising and load" is the new chapter 6, "Cool down" stays 7.
- **Chapter 6** starts at 3000 rpm. It takes over the blocks of the two startup scrams, without which the reactor scrams at 25 % power, goes to 60 % at 1 %/min with rods, and then borates to bring the rods out: diluting adds reactivity, so the rods would go in. It ends with the way down: unload to 5 %, OPEN, about 10 % reactor power.

## Considered options

- **CLOSE without matching, or matching without a relay and with damage:** the first leaves nothing to do, the second is a reflex game that works at 1× only.
- **No stop at 60 %:** rejected, see above.
- **A correction factor on the output:** no source, and the energy balance would have a gap.
- **A scram on a turbine trip at lower power when the bypass is not available:** rejected, an extra protection for what the operator can see and act on.
- **A preset at 3000 rpm:** rejected, it saves one minute at 10×.
