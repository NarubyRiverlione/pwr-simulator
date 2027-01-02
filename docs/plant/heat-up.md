# Heat-up

From cold shutdown to working temperature and pressure. Residual heat removal (RHR) must be off before the plant heats up.

The steps are chapter 1 of the [procedure](procedure.md), which the board shows (ADR 0019). What lies behind them is below.

## In the simulator

- RHR takes out up to 30 MW and the four pumps add only 14 MW, so with RHR on the plant does not heat up.
- A pump does not start below 25 bar.
- Cooling water and vacuum pumps are on the page Secondary loop. The vacuum takes about an hour on the three vacuum pumps, once the turbine glands are sealed.
- The turbine comes first: lube oil and jacking oil pump, then the turning gear, on the page Turbine. Gland steam seals the shaft from 8 bar of steam, at a coolant average of about 170 °C. With open glands the vacuum pumps only reach about 300 mbar (ADR 0020).
- The cooling water pumps of the condenser are off in cold shutdown. Without one running the bypass stays shut, and the steam then leaves through the steam relief valves.
- A condensate pump is on the page Secondary loop too. Without one the deaerator gets no water, and once it is empty the feed pumps have nothing to give.
- Cold shutdown starts with the steam generators at 5 % and the storage tank full. The start-up feed pump fills them to 33 % before the coolant pumps start, about 56 t in 16 minutes, and so makes room in the tank for what the hotwell rejects later (ADR 0014, ADR 0015).
- The start-up feed pump is on the page Steam generation. Nothing feeds the steam generators until a feed pump or the start-up feed pump runs (ADR 0015). As they warm, steam takes the place of water in them and the level falls: without feedwater it comes to the warning at 25 %. The start-up feed pump draws from the storage tank and needs no other pump. Its flow starts in automatic, where level control holds 33 % (ADR 0016).
- At hot standby the pump heat boils off about 5 kg/s, and level control has the start-up feed pump give as much. Raising power, the operator starts a feed pump at about 2 % power: the flow then changes over to the feedwater valve by itself (ADR 0016).
- The deaerator heating is on the page Secondary loop too. It warms the half-full tank from cold to 105 °C in about 16 minutes (ADR 0015).
- Cold shutdown also starts with the condenser full of air. The bypass is shut off from a condenser pressure of 169 mbar and may open again below 150 mbar, so without the vacuum pumps the heat-up ends on the steam relief valves. The warning "Condenser pressure high" comes on once the coolant is warm enough for the bypass (ADR 0014).
- The pressure setpoint is 26 bar up to a coolant average of 177 °C, then rises in a straight line to 155 bar at 291 °C (ADR 0006).
- When the fourth pump starts with RHR on, the warning "RHR on, no heat-up" comes on. RHR taken into service with four pumps already running, as in a cooldown, raises nothing (ADR 0007).
- The Cold shutdown preset starts with pressure control on at 26 bar.

A real start-up has more steps (`docs/research/heat-up-sequence.md`).
