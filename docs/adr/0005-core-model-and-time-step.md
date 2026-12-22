# Point kinetics on a fixed time step, solved implicitly

The core is a point model with six delayed neutron groups and a constant neutron source, so one neutron level runs from shutdown to full power. It has one fuel temperature and one average coolant temperature. The engine advances in fixed steps of 0.1 s of plant time at every playback speed and solves the neutron equations implicitly: faster playback runs more steps, so a session gives the same result at any speed. An explicit method would need far smaller steps to stay stable.

Doppler reactivity is proportional to the square root of the fuel temperature in kelvin, about −124 pcm per √K. A constant coefficient cannot give both figures in the research, about −1200 pcm up to full power and +750 pcm on cooling to cold; the square-root law gives about −1200 and +720.

## Consequences

- Implicit stepping loses accuracy only near prompt critical; a headless test checks how near manual rods can get.
- The cold, all-rods-in core of ADR 0004 stays subcritical by about 3100 pcm.
- What the fuel-to-coolant conductance does with the pumps off is decided with the primary loop (#7).
