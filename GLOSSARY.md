# PWR Simulator

The reactor of a pressurised water plant, seen by its operator.

## Language

### Plant

**Core**:
The fuel in the reactor vessel, where the heat is produced.

**Primary loop**:
The closed circuit that carries heat from the core to the steam generator: coolant, reactor coolant pumps and pressurizer.
_Avoid_: Primary circuit

**Pressurizer**:
The vessel that sets the pressure of the primary loop.

**Reactor coolant pump**:
A pump that circulates the coolant through the primary loop.
_Avoid_: Main pump

**Steam bubble**:
The steam above the water in the pressurizer, which cushions and sets the pressure.

**Natural circulation**:
Coolant flow driven by temperature differences alone, with the pumps off.

**Steam generator**:
The heat exchanger where the primary loop boils the water of the secondary side.
_Avoid_: Boiler

**Residual heat removal**:
The system that cools a shut-down, depressurised reactor.
_Avoid_: Cooling

**Shutdown bank**:
A set of control rods that is fully withdrawn before startup and otherwise drops in to shut the reactor down.

**Control bank**:
A set of control rods moved to steer the reactor.

**Rod group**:
Part of a bank; its rods move together.

**Rod sequence**:
The fixed order and overlap in which the control banks are withdrawn and inserted.

**Secondary side**:
The water and steam side of the plant: condensate from the hotwell into the deaerator, feedwater from there through the feed pumps and the high pressure heater into the steam generator (the low pressure heater warms it before the deaerator), steam out of it through the main steam isolation valves and the bypass valve to the condenser, and through the steam relief and safety valves to the atmosphere when that is not enough.

**Steam generator level**:
How full the steam generators are, in percent of the narrow range.

**Programmed level**:
The level that belongs to the load: the steam flow against that of full load, a little behind it.

**Swell** and **shrink**:
The rise of the level when more steam is taken, and its fall when less is, before the water in the steam generators has changed.

**Feedwater temperature**:
How warm the water is that the feed pumps send into the steam generators: heated on extraction steam, so the more goes to the turbine, the warmer, and without turbine steam as warm as the water in the deaerator. The water of the start-up feed pump is as cold as the condensate storage tank.

**Outside heating**:
The heat from outside that the deaerator heating gives, in MW. Only without turbine steam and at low turbine load.

**Main steam isolation valves**:
The four valves in the steam lines, on one switch, OPEN or SHUT. The steam relief and safety valves are before them; the bypass valve, the turbine and the gland steam after them. The board reads them as "Isolation valves".
_Avoid_: MSIV

**Bypass valve**:
The valve that lets steam from the steam generators go to the condenser without passing a turbine. In automatic on PRESSURE it holds the steam pressure at its setpoint, and on TEMPERATURE it opens as far as the coolant average is above the reference temperature; in manual it holds the opening the operator asks for.
_Avoid_: Steam dump, dump valve

**Trip open**:
The bypass valve on TEMPERATURE going to half open, or fully open, at once from a difference in temperature.
_Avoid_: Trip alone, which is a turbine or pump trip

**Condenser**:
Where bypass steam turns back into water, under vacuum, by cooling with sea water.

**Condenser pressure**:
The absolute pressure in the condenser, in mbar. "Vacuum" names the state and is never a number.

**Cooling water pump**:
A pump that sends sea water through the condenser.
_Avoid_: Circulating water pump

**Vacuum pump**:
An electric pump that takes air out of the condenser.
_Avoid_: CAR, air extraction pump

**Hotwell**:
The bottom of the condenser, where the water collects and the condensate pumps draw from.

**Condensate pump**:
A pump that sends water from the hotwell to the deaerator. Reject gets what the deaerator leaves.

**Deaerator**:
The heated tank between the condensate pumps and the feed pumps. It also takes the drains of the high pressure heater and the moisture separator. Its heating is switched on or off: from outside up to 105 °C, and on extraction steam once the turbine gives more; the pressure above its water follows from its temperature.

**Feed pump**:
A pump that sends water from the deaerator to the steam generators.
_Avoid_: Main feedwater pump

**Start-up feed pump**:
The small pump that feeds the steam generators from the condensate storage tank. Its switch is OFF, STANDBY or ON; on standby it starts by itself when the feedwater is lost.
_Avoid_: Auxiliary feedwater pump, which names a safety system

**Feedwater valve**:
The valve that sets how much water of the feed pumps goes into the steam generators. In automatic level control moves it; in manual it holds the opening the operator asks for.

**Level control**:
What holds the steam generator level at its programmed level, by asking for a flow of feedwater from the steam flow and from how far the level is off. It works through the feedwater valve and the start-up feed pump, each in automatic.
_Avoid_: Feedwater control

**Pump trip**:
A pump stopped by its protection. The feed pumps trip on a high steam generator level and on a low deaerator level.
_Avoid_: Trip for a scram

**High pressure heater**:
What warms the feedwater after the feed pumps, on extraction steam of the turbine and a little behind it.

**Low pressure heater**:
What warms the condensate on its way to the deaerator, on extraction steam of the turbine. Its drain runs into the condenser.

**Extraction steam**:
Steam taken from the turbine before it has done all its work, to warm the feedwater.

**Moisture separator**:
What takes the water out of the exhaust of the high pressure turbine, by itself, and drains it into the deaerator.

**Reheater**:
What heats the steam between the moisture separator and the low pressure turbine to 263 °C, with main steam from behind the main steam isolation valves, taken beside the steam of the turbine. Its switch is "Reheater steam", OFF or ON, and it rises and falls over 10 minutes; without turbine steam it has none. Its drain goes to the high pressure heater.

**Exhaust moisture**:
The part of water, in percent, in the steam that leaves the low pressure turbine into the condenser. The warning "Exhaust moisture high" comes on from 13 %. Without turbine steam there is none.

**Deaerator valve**:
The valve that lets condensate into the deaerator.

**Condensate storage tank**:
The store of clean water for the secondary side. The board reads it as "Storage tank".

**Makeup**:
Water from the condensate storage tank into the hotwell, through the makeup valve.

**Reject**:
Water from the hotwell back into the condensate storage tank, through the reject valve.

**Condenser shut-off**:
The shutting of the bypass valve by itself for lack of vacuum or cooling water.
_Avoid_: Condenser interlock

**Low temperature shut-off**:
The shutting of the bypass valve by itself when the coolant gets too cold, so that an open valve cannot overcool the core.
_Avoid_: Interlock

**Low temperature override**:
The operator's permission for the bypass valve to open a quarter while the coolant is below the shut-off temperature, for a cooldown.
_Avoid_: Bypass of the bypass, interlock bypass

**Steam relief valve**:
A valve that lets steam from the steam generators out to the atmosphere. In automatic it opens as far as the steam pressure asks; in manual it holds the opening the operator asks for. No shut-off acts on it.
_Avoid_: Relief valve (without saying which), atmospheric dump valve

**Steam safety valve**:
A spring valve that lets steam from the steam generators out to the atmosphere when the steam relief valve is not enough. It opens at once and closes only well below the pressure that opened it.
_Avoid_: Safety valve (without saying which)

**Pressurizer relief valve**:
The valve that opens first when the pressure of the primary loop is too high.
_Avoid_: Relief valve (without saying which), PORV

**Pressurizer safety valve**:
The valve that opens when the pressurizer relief valve cannot hold the primary pressure.
_Avoid_: Safety valve (without saying which)

**Rotor**:
The shaft of the turbine with its blades, which turns in its bearings.

**Turbine valve**:
The one valve that lets steam into the turbine, after the main steam isolation valves. It stands for the stop, throttle and governor valves, and only the speed control moves it: to a turbine speed, or with the generator breaker closed to a turbine load.
_Avoid_: Throttle, governor valve

**Speed control**:
What moves the turbine valve to take the turbine to the speed the operator picks, and to hold it there.
_Avoid_: Governor

**Turbine trip**:
The shutting of the turbine valve at once, by hand or by a protection, which stays until RESET. It opens the generator breaker, and above 50 % reactor power it scrams the reactor.
_Avoid_: Scram, which is the reactor's

**Overspeed**:
The turbine turning faster than the 3000 rpm it is built to run at; at 3300 rpm a protection trips it. The overspeed test ramps it there on purpose, to see that the trip works.

**Turbine load**:
The steam flow to the high pressure turbine in percent of its flow at full load, 1743 kg/s. The load control holds it at its setpoint while the generator breaker is closed.
_Avoid_: Load, which is all the steam that leaves the steam generators

**Reference temperature**:
The coolant average that belongs to the turbine load: 291.7 °C at no load and 17.3 K more at full load. The operator follows it with rods and boron; on the grid with the bypass shut, the warning "Coolant off programme" tells when the coolant is off it.
_Avoid_: Programme temperature, Tref

**Generator breaker**:
The switch between the generator and the grid, with ARM and OPEN. ARM does not close it: the check relay does. Closed, the grid holds the turbine at 3000 rpm.
_Avoid_: Breaker alone where another could be meant, main breaker

**Synchronising**:
Bringing the turbine a little over the speed of the grid and closing the generator breaker when the two are in step.

**Synchroscope**:
The ring of LEDs that shows how far turbine and grid are out of step: the green one at 12 o'clock is in step, the others are red. The light goes round once a minute for each rpm between them, clockwise while the turbine is fast.

**Check relay**:
What closes the generator breaker after ARM: at the next 12 o'clock of the synchroscope, and only with the turbine reset and at a speed that reads 3001 to 3003 rpm. Otherwise it refuses or cancels ARM with the reason.

**Speed offset**:
The 0.2 to 0.4 rpm, fast or slow, that the speed control holds off its 3000 rpm, as no turbine matches the grid exactly. Drawn for each session.

**Speed trim**:
The operator's LOWER and RAISE of 1 rpm on top of the 3000 rpm of the speed control, for synchronising. At that setting the control also holds the speed offset.
_Avoid_: Speed, which is one the operator picks

**Electrical output**:
What the generator delivers to the grid, in MWe: the shaft power less the losses of the rotor and of the generator.

**Grid**:
The electricity network outside the plant, at a fixed frequency and voltage.

**Run-up**:
The turbine going from the turning gear to 3000 rpm on steam.

**Coast-down**:
The rotor slowing down to rest without steam.

**Lube oil pump**:
The motor pump that sends oil to the bearings of the turbine, switched off, standby or on: on standby it starts by itself when the pressure falls, and then runs until the operator switches it. The control and trip oil of the turbine valves comes with it. The lube oil pressure that it shares with the shaft oil pump is read in bar above the atmosphere.
_Avoid_: Oil pump (without saying which)

**Shaft oil pump**:
The pump on the rotor that gives the lube oil pressure at speed, without a control of its own.
_Avoid_: Main oil pump

**Turbine speed**:
How fast the rotor turns, in rpm.

**Turning gear**:
The motor that turns the rotor slowly, at 5 rpm, so that it does not sag while the turbine is warm or waits to roll. It lets go when steam turns the rotor faster and engages again when the rotor comes to rest. It needs lube oil and jacking oil, and a protection stops it without them.
_Avoid_: Barring gear

**Jacking oil pump**:
The pump whose oil at high pressure lifts the rotor off its bearings at low speed. It needs lube oil pressure, stops above 600 rpm with its switch left on and starts again below it.
_Avoid_: Lift pump, lift oil pump

**Gland steam**:
The main steam that seals the shaft ends of the turbine, let in by the gland steam valve. Its pressure, the gland steam pressure, is read in mbar above the atmosphere.
_Avoid_: Seal steam (for the system)

**Glands**:
The places where the shaft leaves the casings of the turbine. They are sealed with the gland steam valve open, the main steam isolation valves not shut and the steam generators at 8 bar or more, and else open, where air leaks into the condenser.
_Avoid_: Seals (without saying which)

**Room on the bypass**:
How much more heat the steam generators can get before the bypass valve, fully open, can no longer take their steam at this pressure.

**Bypass limit**:
The most heat the bypass valve can take from the steam generators at this steam pressure, as far open as it may be, in percent of full power; nothing unless the main steam isolation valves are open. The room left is the bypass limit less the heat to the steam generators, apart from what the turbine takes of it.

**Reactor power**:
The power of the core as read from the neutron level, in percent of full power. After a long run at one level it equals all the heat the core produces, decay heat included.

**Decay heat**:
The heat the fuel keeps producing after the chain reaction has stopped.

**Neutron level**:
How many neutrons are in the core, from shutdown to full power.

**Neutron source**:
What supplies neutrons so a subcritical core still has a level to measure.

### Operation

**Scram**:
The automatic or manual insertion of all control rods.
_Avoid_: Trip (for the insertion itself)

**Feedwater below steam flow**:
The scram on more steam leaving the steam generators than feedwater through the feedwater valve adds, together with a low steam generator level. It is the scram of a Westinghouse plant; no source shows whether Sizewell B has it.

**Scram block**:
The operator's switching off of one startup scram while raising power.

**Block point**:
The reactor power above which a startup scram can be blocked; below it the block drops out.

**Source range**:
The reading of the neutron level at shutdown and start-up, as a count rate. It is off while its scram is blocked, as the high voltage of its detectors is off then.

**Intermediate range**:
The reading of reactor power over its decades, between the source range and full power.

**Withdrawal block**:
A condition under which rods can be inserted but not withdrawn.

**Alarm**:
A red call on the annunciator, for a scram, a turbine trip or what is as serious, which the operator has to acknowledge. The engine and the event log call warnings alarms as well.

**Warning**:
A yellow call on the annunciator, less serious than an alarm, which the operator has to acknowledge.

**Clearing point**:
The value at which the condition of an alarm or warning on a measured value ends, a little back past the setpoint where it came on.
_Avoid_: Margin (that is the margin to boiling), hysteresis

**Acknowledge**:
The operator's sign that an alarm or warning has been seen; it silences the horn and changes nothing in the plant.

**Delta T**:
How much warmer the hot leg is than the cold leg: the heat the coolant takes from the core for the flow there is.

**Overpower delta T**:
The scram on a delta T that is too high, against too much power in the fuel, or too much power for the flow. A real plant's setpoint varies with coolant temperature; this one is fixed.

**Margin to boiling**:
How far the coolant leaving the core is below the temperature at which it would boil.

**Event log**:
The time-stamped record of what happened in a session.

**Session**:
One run of the plant, from a preset until the operator leaves or a physical limit is exceeded.

**Landing page**:
The page the simulator opens on, where a session is started with a preset and a history. It is not a page of the board.

**Exercise**:
A ready-made start on the landing page for the operator to try: a preset and a history, with what happened, the goal and the chapter of the procedure to open. Nothing checks the goal.
_Avoid_: Scenario, which is a scripted run without a screen; challenge, mission

**Critical**:
The chain reaction sustains itself at a steady power.

**Subcritical**:
The chain reaction dies out without a neutron source.

**Reactivity**:
How far the chain reaction is from critical: positive when power rises, negative when it falls.

**pcm**:
The unit of reactivity: one hundred-thousandth.

**Boron concentration**:
How much boron is dissolved in the coolant, in ppm. More boron means less reactivity.

**Borate**:
To raise the boron concentration by injecting boric acid into the primary loop.

**Dilute**:
To lower the boron concentration by injecting pure water into the primary loop.

**Injection**:
One borating or diluting run: a set amount of boric acid or pure water that goes into the primary loop while as much coolant leaves.

**Mixing lag**:
How far the boron concentration is behind an injection, as the coolant takes time to go round.

**Recovery**:
Turning the coolant displaced by injections back into pure water and boric acid.

**Extraction tank**:
The tank that holds the coolant displaced by injections until it is recovered.
_Avoid_: Holdup tank

**Evaporator**:
The vessel that boils extracted coolant to separate its water from its boron.

**Concentrate**:
What stays in the evaporator as the water boils off.

**Water tank**:
The supply of pure water for diluting.

**Boric acid tank**:
The supply of boric acid for borating.

**Moderator coefficient**:
The change in reactivity for each degree the coolant warms.

**Doppler**:
The loss of reactivity as the fuel gets hotter.
_Avoid_: Fuel coefficient

**Reactor period**:
The time in which reactor power changes by a factor of e.
_Avoid_: Startup rate

**Playback speed**:
How many seconds of plant time pass in one real second.

**Preset**:
A plant state a session can start from.

**Cold shutdown**:
The preset with a cold, subcritical reactor and the pumps off.

**Hot standby**:
The preset at working temperature and pressure with all rods in.

**Power preset**:
A preset that starts critical and steady at 1 %, 10 % or 100 % of full power, as after a long run there. The 1 % and 10 % presets run on the bypass; the 100 % preset runs on the turbine at full load, with the bypass shut.

**Xenon**:
Xenon-135, which fission leaves behind, mostly through iodine, and which takes reactivity. Neutrons burn it away and it decays. Measured in pcm of the reactivity it holds down.
_Avoid_: Poison (without saying which)

**Iodine**:
Iodine-135, the store that nearly all xenon comes from, hours later. It takes no reactivity itself, and is measured in pcm of the xenon it will become.

**Power history**:
The power the reactor ran at before a preset was loaded, and the time since its scram. Iodine, xenon and decay heat follow from it.
_Avoid_: xenon challenge

**Shutdown margin**:
How far subcritical the core is, or would be, with all rods in. The cold shutdown margin is for a cold core without xenon; the warning "Cold shutdown margin low" is on when boron leaves too little of it.

### Board

**Panel**:
One page of the operator board, with the instruments and controls of one part of the plant.

**Primary overview**:
The page with the diagram of the primary side, from which its panels open. It is the start page.
_Avoid_: Overview (without saying which)

**Secondary overview**:
The page with the diagram of the secondary side, from which its panels open. It shows where to act or look; the panels have the details.

**Trend**:
The line of a value over the last 10 plant minutes, with its change over that time.
_Avoid_: Graph, history

**Core display**:
The part of the reactor panel that shows how far each rod group is withdrawn.

**1/M plot**:
The operator's chart of an approach to critical, in place of the core display: 1/M, the first count rate divided by the count rate now, against the steps of the control banks or the boron concentration. A line through the last two points to zero says where the core will be critical.
_Avoid_: Inverse multiplication plot, estimated critical position

**Annunciator**:
The lamps for alarms and warnings on every page: a row of alarms in the header, and a panel of warnings, a row per system, that opens over the page.

**Knob**:
A control that sets a value by LOWER, HOLD and RAISE: the further it is turned, the faster the value changes, in real seconds, and it springs back to HOLD when let go.
_Avoid_: Dial, slider

**Plant diagram**:
The drawing of the complete plant without readings, on the landing page and in the plant guide. It shows at a high level how the parts fit together, and a part of it opens its text in the guide. It is not a page of the board and shows nothing of the state of the plant.
_Avoid_: Overview, which is a page with readings; mimic

**Plant guide**:
The text that explains the plant to a new player: how a PWR works, the reactor, each component and what surprises a new operator. The steps to run the plant are in the procedure.
_Avoid_: Manual, which is a mode of the valves

**Reference card**:
A table the operator can open beside the instruments or controls it is about.
_Avoid_: Cheatsheet, popup

**Procedure**:
The operating procedure of the plant, which the operator opens over the pages and follows step by step: a chapter for each preset the plant can be run on from, one for the run-up of the turbine, and one for the cool down from hot standby to cold shutdown.
_Avoid_: Manual, which is a mode of the valves

### Testing

**Scenario**:
A scripted run of the plant without a screen, with checks on what happens. What the operator can try on the board is an exercise.

**Golden path**:
The scenarios of normal operation, from cold shutdown to about 30 % of full power and back to a scram. It reaches full power again once the turbine is built.

### Boundary

**Engine**:
The simulation logic, which knows nothing about the screen.
_Avoid_: Server, backend

**Command**:
An operator action sent to the engine.

**Snapshot**:
The plant state the engine gives out for display.
