# Bypass limit

Why "Bypass limit" and "Room left" move while nothing is done on the bypass. The bypass limit is the most heat the bypass valve can take when fully open, in percent of full power. It follows the steam pressure: at a lower pressure less steam passes through the same opening (ADR 0013).

| Steam pressure | Steam flow, fully open | Feedwater | Bypass limit |
| -------------- | ---------------------- | --------- | ------------ |
| 76.3 bar       | 760 kg/s               | 105 °C    | 51.7 %       |
| 60 bar         | 598 kg/s               | 105 °C    | 41.0 %       |
| 40 bar         | 398 kg/s               | 105 °C    | 27.5 %       |
| 20 bar         | 199 kg/s               | 105 °C    | 13.7 %       |
| 10 bar         | 100 kg/s               | 105 °C    | 6.8 %        |

The table is without the turbine, with the deaerator at 105 °C. With the turbine on load the feedwater is warmer and the limit lower.

## Formula

- Steam flow (kg/s) = opening × 760 × steam pressure / 76.3, with the opening from 0 to 1.
- Bypass limit (%) = steam flow × (enthalpy of the steam − enthalpy of the feedwater) / 3411 MW × 100. The steam is saturated at the steam pressure.
- The feedwater is that of now: as warm as the deaerator without the turbine, warmer with it, as the heaters take turbine steam (ADR 0023).
- Room left = bypass limit − (heat to the steam generators − heat that the turbine takes). The turbine takes its steam flow times the heat that the steam generators put into each kg. Where it takes more than arrives, as while the load rises, the room is the whole limit.

The figures come from the engine with its water data; a test compares the card with it.

## Warnings

- "Bypass near its limit": the heat to the steam generators, less what the turbine takes, is at 80 % of the bypass limit (A).
- "Bypass at its limit": the valve is fully open and that is not enough. In manual and on PRESSURE: with the steam pressure above the setpoint. In automatic on TEMPERATURE, where the valve has no use for that setpoint: as soon as it is fully open.
- With the turbine at full load neither stands, as the turbine takes the heat and the bypass is shut.
- On the board the scale "Heat to steam generators" runs to 150 %: it is yellow from the near point and red from the limit, both moved up by what the turbine takes.

## Per bar

Without the turbine the limit is about 0.68 % of full power per bar, as the feedwater is then as warm at every flow.

## In the simulator

- Below a coolant average of 289.4 °C the low temperature shut-off shuts the bypass: the limit is nothing. Room left is then below zero while heat arrives. In automatic the valve opens again from 290.4 °C.
- With the low temperature override the valve opens a quarter below 289.4 °C. That takes a quarter of the heat: 6.9 % at 40 bar instead of 27.5 %, and 12.9 % at 76.3 bar instead of 51.7 %.

On the board this is a reference card: the "?" button on the Room on the bypass subpanel of the steam generation page opens it in the last column, below the steam relief valve, so that its controls stay free.
