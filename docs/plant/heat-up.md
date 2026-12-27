# Heat-up

The steps from cold shutdown to working temperature and pressure. Residual heat removal (RHR) must be off before the plant heats up.

| Step  | Do                                  | Check                                                                         |
| ----- | ----------------------------------- | ----------------------------------------------------------------------------- |
| 1     | Pressure control on                 | Pressure at 25 bar or more                                                    |
| 2     | Start the four coolant pumps        | Coolant flow rises to 100 %                                                   |
| 3     | Start the cooling water pumps       | Cooling water flow 51.5 m³/s                                                  |
| 4     | Start the vacuum pumps              | Condenser below 150 mbar                                                      |
| 5     | Start a condensate pump             | Feedwater can follow the steam                                                |
| 6     | Switch the deaerator heating on     | Deaerator at 105 °C                                                           |
| **7** | **RHR off**                         | **Coolant average starts to rise**                                            |
| 8     | Wait                                | Pressure stays at 26 bar up to 177 °C, then rises with the coolant to 155 bar |

With RHR on, the plant does not heat up: RHR takes out up to 30 MW, the four pumps add only 14 MW.

## In the simulator

- A pump does not start below 25 bar.
- Steps 3 and 4 are on the page Condenser. The vacuum takes about an hour on the three vacuum pumps.
- The cooling water pumps of the condenser are off in cold shutdown. Without one running the bypass stays shut, and the steam then leaves through the steam relief valves.
- A condensate pump is on the page Condenser too. Without one the deaerator gets no water, and once it is empty the steam generators get no feedwater.
- The deaerator heating is on the page Condenser too. It warms the half-full tank from cold to 105 °C in about 16 minutes (ADR 0015).
- Cold shutdown also starts with the condenser full of air. The bypass is shut off from a condenser pressure of 169 mbar and may open again below 150 mbar, so without the vacuum pumps the heat-up ends on the steam relief valves. The warning "Condenser pressure high" comes on once the coolant is warm enough for the bypass (ADR 0014).
- The pressure setpoint is 26 bar up to a coolant average of 177 °C, then rises in a straight line to 155 bar at 291 °C (ADR 0006).
- With RHR on and four pumps running, the warning "RHR on, no heat-up" comes on (ADR 0007).
- The Cold shutdown preset starts with pressure control on at 26 bar, so step 1 is already done there.

The figures come from the engine; a test compares the card with it. A real start-up has more steps (`docs/research/heat-up-sequence.md`).

On the board this is a reference card. The "?" button on the Pressure subpanel of the primary loop page opens it over the empty part of the desk, below the lamps of the Pressurizer subpanel. The "?" button on the Vacuum pumps subpanel of the page Condenser opens it over the third column, so that the pumps of the other two stay free. An open card is shown on these two pages only: other pages hide it, and it is back on either of the two. It closes when the operator closes it or opens another card.
