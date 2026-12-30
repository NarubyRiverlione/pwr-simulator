# Start-up and synchronising at a real PWR

Background, 30 December 2026: how a real plant goes from cold to full power, and when it synchronises to the grid. Figures are for a typical Westinghouse PWR and vary by plant.

**Not checked against sources.** This is written from general knowledge. Check a figure against a primary source before using it in the spec or in an ADR. Our own design is in [ADR 0022](../adr/0022-generator-and-load.md) and [generator-and-load.md](generator-and-load.md).

## Short answer

A plant synchronises early, at about 10 to 20 % reactor power. Most of the power ramp comes after the generator is on the grid.

## Sequence

1. **Cold shutdown to hot standby.** The reactor coolant pumps and pressurizer heaters bring the primary to about 292 °C and 15.5 MPa. The reactor is still subcritical.
2. **Approach to criticality.** The operators withdraw rods, dilute boron, or both, and follow a 1/M plot.
3. **Low power, 1 to 5 %.** Steam goes to the condenser through the steam dumps. Feedwater moves from auxiliary to main.
4. **Turbine roll.** With vacuum established and the turbine warmed on turning gear, it is run up to 1500 rpm (1800 at 60 Hz), with holds to check vibration and temperatures.
5. **Raise reactor power to about 10 to 20 %.** The surplus steam still goes to the dumps.
6. **Synchronise.** The operator or an auto-synchroniser matches:
   - voltage
   - frequency, with the machine very slightly fast
   - phase angle, closing the breaker as the synchroscope creeps up to 12 o'clock
   - phase sequence, which the wiring fixes and which is verified after electrical work
7. **Take block load at once**, about 5 % of rated, so that the generator does not motor and trip on reverse power. The dumps close as the turbine takes over the steam.
8. **Ramp to 100 %.** Rod control goes to automatic at about 15 %. Boron dilution makes up for the power defect and the building xenon. There are holds, for example at 30, 50, 75 and 90 %, for flux maps, instrument calibration and secondary chemistry.

## Durations

| Phase | Duration |
|---|---|
| Cold to synchronising | 1 to 3 days |
| Hot standby to synchronising, for example after a trip | several hours |
| Synchronising to full power, fuel already conditioned | several hours to a day |
| Synchronising to full power, after refuelling | several days |

After refuelling, the ramp above an intermediate power level is often limited to about 3 % per hour. This protects the fuel cladding from the expanding pellets.
