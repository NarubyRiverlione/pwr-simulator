# Plant guide

This guide is for a new player. It tells what the parts of the plant are and why they behave as they do. The steps to run the plant are in the **procedure**, which you open with the button "Procedure".

## 1. How a PWR works

A PWR is a **pressurised water reactor**. It is a nuclear plant that makes heat in its fuel and takes that heat away with water. The water is kept at a high pressure, so that it does not boil, even when it is very hot.

The fuel sits in the **core**, inside a strong steel vessel. In the core, atoms of uranium split. Each split gives heat. At full power the core of this plant gives 3411 **MW** of heat. MW means megawatt, a measure of how much heat is made each second.

The **primary loop** is the first loop. It is a closed circuit of pipes. Its water is called the **coolant**. Four **reactor coolant pumps** push the coolant through the core, where it warms up. Then it goes to the **steam generators**, where it gives its heat away, and back to the core. One large vessel on this loop, the **pressurizer**, sets the pressure. At working temperature that pressure is 155 **bar**. One bar is about the pressure of the air around you.

The **secondary side** is the second loop. In the steam generators, the hot coolant flows through many thin tubes. The water outside the tubes takes the heat and boils into **steam**. The steam leaves the steam generators. Later it is cooled and becomes water again. That water is pumped back to the steam generators, and it is then called **feedwater**.

The two loops are kept apart. Only heat goes through the walls of the tubes, not water. The coolant passes through the core and becomes radioactive. Because the loops do not mix, that stays in the primary loop, and the steam and the machines of the secondary side stay clean.

The steam drives a **turbine**, a shaft with blades that turns a **generator** to make electricity. Steam that the turbine does not take goes through the **bypass valve** to the **condenser**. The bypass valve is a **valve**, a tap that opens and shuts. The condenser is a large cooler that turns the steam back into water.

So the heat goes one way: from the fuel to the coolant, and from the coolant to the steam. The turbine and the generator make a part of it into electricity, about a third at full power. The rest goes to the sea water that cools the condenser. Your work is to keep that chain whole. The heat that the core makes must always have somewhere to go.

## 2. The reactor

The **fuel** is uranium. When a uranium atom splits, it gives heat and a few **neutrons**. A neutron is a very small particle. It can hit another uranium atom and split that one too. This is the **chain reaction**.

The reactor is **critical** when the chain reaction keeps itself going at a steady power. Each split then leads to one new split on average. It is **subcritical** when the chain reaction dies out, and **supercritical** when it grows.

**Reactivity** says how far the reactor is from critical. It is zero when critical, positive when power rises and negative when power falls. Its unit is the **pcm**, one hundred-thousandth. Small values matter: at about +40 pcm the power climbs slowly. The **reactor period** says how fast it climbs: it is the time in which power grows about 2.7 times. A short period is a fast rise.

You steer the chain reaction with two things that catch neutrons.

**Control rods** are long rods that slide into the core. Rods in the core mean less reactivity. They move in groups, and the groups form **banks**. The **shutdown banks** are pulled fully out before a start and then stay out. The **control banks** are what you move to steer. A **scram** drops all rods into the core at once and stops the chain reaction. The plant does this by itself when something is wrong, and you can do it with the SCRAM button.

**Boron** is a substance dissolved in the coolant. Its amount is the **boron concentration**, in **ppm**, parts per million. More boron means less reactivity. To **borate** is to add boron. To **dilute** is to add pure water, which lowers the boron. Boron acts slowly and on the whole core. Rods act fast.

When the reactor is shut down, a **neutron source** still gives a few neutrons, so the instruments have something to show. The **neutron level** is how many neutrons are in the core. At a low level you read it as a **count rate**, how many neutrons a detector counts each second. At a higher level you read it as **reactor power**, in percent of full power.

A scram does not stop all heat. The split atoms left in the fuel keep giving **decay heat**, a few percent of full power at first, then less and less. It must still be taken away.

## 3. The components

Here are the parts of the plant, what each one does, and what goes wrong without it. A valve or a pump in **automatic** is worked by the plant. In **manual** you work it yourself.

### Primary

#### Reactor coolant pumps

Four pumps push the coolant round the primary loop. Their heat, 3.5 MW each, also warms the cold plant during a **heat-up**. A pump does not start below 25 bar. With all pumps off, only a weak flow remains, about 4 percent. This flow is called **natural circulation**: warm water rises and cold water sinks. Above 10 percent power, a flow below 90 percent causes a scram.

#### Pressurizer

The pressurizer is a tall vessel with water below and a **steam bubble** above. **Pressure control** works it. Electric **heaters** boil water to raise the pressure. A **spray** of colder water lowers it. If the pressure still gets too high, the **pressurizer relief valve** opens, and after it the **pressurizer safety valve**. Without good pressure the coolant could boil in the core, or the pipes could be overloaded. Both are guarded by a scram.

#### Steam generators

There are four steam generators, shown as one. They move the heat from the coolant to the water of the secondary side. The **steam generator level** says how full they are, in percent. Too little water is dangerous. Below 11.5 percent the reactor scrams. If they boil nearly dry, the **session**, your run of the plant, ends. Too much water stops the feed of new water.

#### Residual heat removal

This system, **RHR** for short, cools a shut-down reactor at low pressure. It holds the coolant at 50 °C (degrees Celsius) and takes out up to 30 MW. You can switch it on only below 30 bar and 177 °C. Without it, decay heat warms a cold plant. With it on, the pumps cannot heat the plant up, so switch it off before a heat-up.

### Steam

#### Bypass valve

This valve lets steam go from the steam generators to the condenser, past the turbine. In automatic on **PRESSURE** it holds the steam pressure at its **setpoint**, the value it aims for: 76.3 bar. In automatic on **TEMPERATURE** it opens when the coolant is warmer than it should be for the turbine, so that it catches a turbine that suddenly takes less steam: pick it once the turbine takes more than 15 percent of its full load, and go back to PRESSURE before a cool down. It can take about 52 percent of full power. It shuts by itself when the coolant is below 289.4 °C, unless you use the **low temperature override**, or when the condenser is not ready. Its steam comes through the **main steam isolation valves**, the four valves in the steam lines, with one switch on the page Steam generation. In a cold plant they are shut. Without the bypass valve, steam escapes to the air.

#### Steam relief valves

These valves let steam out into the air, the **atmosphere**. They are used when the bypass valve cannot take the steam. In automatic they start to open at 78.6 bar. In manual you set the opening, for example to cool the plant down without the condenser. The water that leaves this way is lost. Without them, the pressure rises on to the safety valves.

#### Steam safety valves

These are spring valves, the last protection of the steam side against too much pressure. They open by themselves, in five steps, from 82.7 bar. They close only when the pressure is well below that again. You cannot control them or switch them off. Without them, too much pressure could break pipes. Their steam is lost, so an open safety valve also costs water.

### Turbine

#### Turbine

The **turbine valve** lets steam into the turbine. You do not work it: you press RESET on the page Turbine and pick a speed, and the **speed control** moves the valve. With the generator on the grid the **load control** moves it. Without the valve, the steam would have no way to the turbine.

The steam turns the **rotor**, the shaft with its blades, first in the high pressure and then in the low pressure part of the turbine, up to 3000 rpm (turns each minute). The used steam goes to the condenser. Without a load it needs little steam, about 20 kg/s. A protection **trips** it, shutting the valve at once, for example when it turns too fast. From 3000 rpm the rotor then needs about 80 minutes to come to rest. A trip also opens the generator breaker, and above 50 percent reactor power it scrams the reactor. That goes for TRIP by hand too.

#### Moisture separator

The steam that has passed the first, high pressure part of the turbine is wet. The moisture separator takes most of the water out of it and sends it to the deaerator. It works by itself.

#### Reheater

Behind the moisture separator the reheater heats the steam again, before it goes into the low pressure part of the turbine. It does so with main steam, straight from the steam generators, beside the steam of the turbine, so the reactor has to give more for the same turbine load. You switch **Reheater steam** on, on the page Turbine, and it rises to full in 10 minutes, to 263 °C. Its use is to keep the **exhaust moisture**, the part of water in the steam that leaves the turbine, low: water wears the blades. A warning comes on from 13 percent. Its water goes to the high pressure heater. Without turbine steam it takes none.

#### Generator

The **generator** sits on the shaft of the turbine and makes electricity. The **generator breaker** connects it to the **grid**, the network that takes the electricity. The grid then holds the shaft at 3000 rpm. Without the generator the plant makes heat and no electricity.

To **synchronise**, on the page Generator, you trim the speed to 3001 to 3003 rpm and press ARM. The **synchroscope** is a ring of lights that shows how far generator and grid are out of step. The **check relay**, a switch that guards the breaker, closes it when the light passes 12 o'clock, where the two are in step. You cannot close it out of step.

The **turbine load** is the steam the turbine takes, in percent of its steam at full load. You set it from 5 to 100 percent, and how fast it moves. At 60 percent the generator gives about 715 **MWe**, megawatts of electricity, and at 100 percent, with the reheater steam on, about 1216. More load cools the coolant, so keep it on the **reference temperature**, which rises with the load, with rods and boron. Above 10 percent load the breaker does not open by hand: unload first.

#### Lube oil pump

The rotor turns in **bearings**, the supports that carry it. The **lube oil pump** sends oil to them, and the turbine valve works on the same oil. From 2700 rpm the **shaft oil pump**, on the rotor itself, gives the oil. Then switch the lube oil pump to STANDBY: it starts by itself when the oil pressure falls, as it does after a trip. Without lube oil the turbine trips, and you cannot reset it.

#### Jacking oil pump

At low speed the **jacking oil pump** presses oil under the rotor, at 90 bar, and lifts it off its bearings. It needs lube oil: without it the pump does not start, and a running pump stops. Above 600 rpm it stops by itself, and when the rotor slows down it starts again, so leave its switch ON. Without jacking oil the turning gear cannot turn the rotor.

#### Turning gear

The **turning gear** is a motor that turns the rotor slowly, at 5 rpm, so that it does not sag while it is warm or waits for steam. It needs lube oil and jacking oil, and stops when it loses one of them. It lets go when steam turns the rotor faster and engages again when the rotor comes to rest, so leave its switch ON. Without it the rotor stands still, and you cannot reset the turbine.

#### Gland steam

The **glands** are the places where the rotor comes out of the turbine. **Gland steam**, main steam let in by a valve on the page Turbine, seals them. It needs open main steam isolation valves and 8 bar in the steam generators. The valve opens only with the rotor turning and a condensate pump running, and shuts by itself when the rotor stops. Without gland steam so much air leaks into the condenser that the bypass valve shuts and the turbine trips.

### Condenser

#### Condenser

In the condenser, steam from the turbine and the bypass valve flows over cold tubes and turns into water, called **condensate**. Sea water flows inside the tubes. The **condenser pressure** is far below the pressure of the air, so we call this a **vacuum**. It is measured in **mbar**, a thousandth of a bar. From 169 mbar the bypass valve shuts. Without the condenser, the steam and its water would be lost.

#### Cooling water pumps

Four pumps send sea water through the tubes of the condenser. The sea water takes the heat of the steam away. With fewer pumps running, the condenser gets warmer and its pressure rises. With no pump running, nothing turns back into water, and the bypass valve shuts. The steam relief valves must then take the steam. Start these pumps early in a heat-up.

#### Vacuum pumps

A little air always leaks into the condenser. Three electric pumps take it out. Without them the condenser fills with air, its pressure rises and the bypass valve shuts. With gland steam on the turbine and from a condenser full of air, they need about an hour to make a good vacuum. Open the gland steam first: without it they cannot make one. A pump switched to STANDBY waits, and starts by itself when the condenser pressure reaches 133 mbar.

#### Hotwell

The hotwell is the bottom of the condenser, where the condensate collects. The condensate pumps draw from it. Its level is kept by two valves. **Makeup** adds water from the storage tank when the level is low. **Reject** sends water back to the tank when it is high. If the hotwell runs empty, the condensate pumps get no water.

#### Condensate storage tank

This large tank holds clean, cold water for the secondary side. The board calls it "Storage tank". It fills up the hotwell through makeup and it supplies the start-up feed pump. Steam that escapes to the atmosphere is paid for from this tank. It is large, but not endless. Without its water, nothing replaces what is lost.

### Feedwater

#### Condensate pumps

Three pumps send water from the hotwell to the deaerator. One pump is enough at low power, two are needed at full load. The **load** is how much steam the plant takes, compared with full power. Without a running condensate pump, the deaerator gets no water. It slowly empties, the feed pumps stop, and the hotwell fills.

#### Low pressure heater

The low pressure heater is between the condensate pumps and the deaerator. It warms the condensate with extraction steam from the last part of the turbine, up to 144 °C at full load. It works by itself and has no switch.

#### Deaerator

The deaerator is a heated tank between the condensate pumps and the feed pumps. You switch its **heating** on, and it holds 105 °C at low load, with heat from outside the plant. From about 17 percent turbine load, steam from the turbine heats it by itself, to more than that: 165 °C at full load. The **deaerator valve** lets condensate in and keeps the level by itself. Below 10 percent level, the feed pumps stop to protect themselves. A real deaerator also removes air from the water.

#### High pressure heater

The high pressure heater is after the feed pumps, just before the steam generators. It warms the water with **extraction steam**, steam taken from the turbine part of the way through, and with the water from the reheater. At full load it brings the water up to 227 °C. The more steam the turbine takes, the warmer the water. It works by itself, a little behind, and has no switch. Without the turbine it adds nothing, and the feedwater is as warm as the deaerator.

#### Feed pumps

Two large pumps send water from the deaerator to the steam generators. One pump can give about two thirds of the full power flow. At power, without them the steam generator level falls and the reactor scrams; at high power that takes half a minute, on feedwater below steam flow. A **pump trip** is a stop by protection. The feed pumps trip when the steam generator level is too high or the deaerator level too low.

#### Start-up feed pump

This small electric pump feeds the steam generators from the storage tank, with at most 60 kg/s (kilograms of water each second). You use it at very low power. Its switch is OFF, STANDBY or ON. On STANDBY it starts by itself when the feedwater is lost. In cold shutdown the steam generators are low, and it fills them before the heat-up. Without it, the level falls during a heat-up. It is too small for high power.

#### Feedwater valve

This valve sets how much water from the feed pumps goes into the steam generators. In automatic, **level control** moves it: it looks at the steam flow and the level, and asks for the right amount of water. In manual, you must match the steam flow yourself. With too little water the level falls. With too much, it rises until the feed pumps trip.

## 4. What surprises a new operator

**Xenon.** The split atoms in the fuel make **xenon**, a gas that catches neutrons very well. So it takes reactivity away. You cannot add or remove it, and the board has no gauge for it. Most of it comes from **iodine**, which is also left by splitting and changes into xenon hours later. Some presets start with a different xenon each time.

After a scram, xenon first rises for some hours and then slowly goes away over a few days. A restart on the same day needs less boron or rods further out. Later the reactivity comes back by itself. A shut-down reactor that you diluted for xenon can then come close to critical.

**Temperature feedback.** Temperature changes reactivity. Hotter fuel always takes reactivity away. This is **Doppler**. The coolant temperature also counts, through the **moderator coefficient**. The moderator is the water that slows neutrons down, so that they split atoms better.

In a hot plant, warmer coolant takes reactivity away. This helps you: if you pull rods a little, the power rises, the plant warms, and the power settles again. If more steam is taken, the coolant cools and the power rises, with no rod moved. In a cold plant with much boron, it can be the opposite. This is why rods cannot be pulled out below 288 °C.

**The 1/M plot.** Near critical, the count rate takes longer to settle and climbs higher. The **1/M plot** uses this. 1/M is the first count rate divided by the count rate now. It starts at 1 and would be 0 at critical. The board draws a line through the last two points to zero. It shows where the core will be critical.

The first points are often far off. The core can go critical much sooner than they say. Wait until the count rate has settled before you take a point.

**Shrink and swell.** The steam generators hold water full of steam bubbles. When you take more steam, the pressure drops a little, the bubbles grow, and the level **rises**. This is **swell**. When you take less steam, or after a scram, the level **falls**. This is **shrink**.

After a swell, do not cut the water: more steam leaves, so more water must come in. Level control follows the steam flow, so it is not fooled. In manual, feed about as much water as the steam that leaves.
