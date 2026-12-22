# PWR Simulator

The reactor of a pressurised water plant, seen by its operator.

## Language

### Operation

**Scram**:
The automatic or manual insertion of all control rods.
_Avoid_: Trip (for the insertion itself)

### Boundary

**Engine**:
The simulation logic, which knows nothing about the screen.
_Avoid_: Server, backend

**Command**:
An operator action sent to the engine.

**Snapshot**:
The plant state the engine gives out for display.
