# Bypass limit

Why "Bypass limit" and "Room left" move while nothing is done on the bypass. The bypass limit is the most heat the bypass valve can take when fully open, in percent of full power. It follows the steam pressure: at a lower pressure less steam passes through the same opening (ADR 0013).

| Steam pressure | Steam flow, fully open | Feedwater | Bypass limit |
| -------------- | ---------------------- | --------- | ------------ |
| 76.3 bar       | 760 kg/s               | 182 °C    | 44.3 %       |
| 60 bar         | 598 kg/s               | 172 °C    | 36.0 %       |
| 40 bar         | 398 kg/s               | 156 °C    | 25.0 %       |
| 20 bar         | 199 kg/s               | 131 °C    | 13.1 %       |
| 10 bar         | 100 kg/s               | 109 °C    | 6.8 %        |

## Formula

- Steam flow (kg/s) = opening × 760 × steam pressure / 76.3, with the opening from 0 to 1.
- Bypass limit (%) = steam flow × (enthalpy of the steam − enthalpy of the feedwater) / 3411 MW × 100. The steam is saturated at the steam pressure.
- The feedwater is that of the flow through the valve as far open as it may be, not of the present flow.
- Room left = bypass limit − (heat to the steam generators − heat that the turbine takes). The turbine takes its steam flow times the heat that the steam generators put into each kg. Where it takes more than arrives, as while the load rises, the room is the whole limit.

The figures come from the engine with its water data; a test compares the card with it.

## Per bar

The limit is not one fixed figure per bar, as the feedwater is colder at a lower flow: from 0.58 % of full power per bar at 76.3 bar to 0.68 at 10 bar.

## In the simulator

- Below a coolant average of 289.4 °C the low temperature shut-off shuts the bypass: the limit is nothing. Room left is then below zero while heat arrives. In automatic the valve opens again from 290.4 °C.
- With the low temperature override the valve opens a quarter below 289.4 °C. That takes a little more than a quarter of the heat, as the feedwater is colder: 6.8 % at 40 bar instead of 25.0 %, and 12.3 % at 76.3 bar instead of 44.3 %.

On the board this is a reference card: the "?" button on the Room on the bypass subpanel of the steam generation page opens it in the last column, below the steam relief valve, so that its controls stay free.
