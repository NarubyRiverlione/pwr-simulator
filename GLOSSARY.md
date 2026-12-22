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

**Steam generator**:
The heat exchanger where the primary loop boils the water of the secondary side.
_Avoid_: Boiler

**Secondary side**:
The water and steam side of the steam generator: feedwater in, steam out.

**Reactor power**:
The heat the core produces.

### Operation

**Scram**:
The automatic or manual insertion of all control rods.
_Avoid_: Trip (for the insertion itself)

**Critical**:
The chain reaction sustains itself at a steady power.

**Subcritical**:
The chain reaction dies out without a neutron source.

**Preset**:
A plant state a session can start from.

**Cold shutdown**:
The preset with a cold, subcritical reactor and the pumps off.

**Hot standby**:
The preset at working temperature and pressure with all rods in.

### Boundary

**Engine**:
The simulation logic, which knows nothing about the screen.
_Avoid_: Server, backend

**Command**:
An operator action sent to the engine.

**Snapshot**:
The plant state the engine gives out for display.
