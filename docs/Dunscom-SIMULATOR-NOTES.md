# Dunscom PWR simulator: how it works

**Inspiration only, not a source for values:** many of its constants are hand-tuned. The main part to replicate is the core bank display and controls.

Reference notes for building a React simulator inspired by the Dunscom Roblox tech demo.

**Sources.** The `.txt` exports in `roblox-archive-main/ServerScriptService/`, plus scripts, default values and gauge ranges extracted from `Dunscom_Tech_Demo.rbxl`. The exports match the live scripts in the place file. `MathRelated` and `PowerDemand` exist only in the place file.

**How sure is this?** Equations and constants are read directly from the code. Items marked *(calculated)* come from a small numeric check of those equations. The game itself was not run, and the startup procedure in section 7 is inferred.

File references are relative to `ServerScriptService/Sim/`.

---

## 1. The big picture

```
 rods, boron, xenon, water density
              │
              ▼
   CORE (52 cells) ──heat──► PRIMARY LOOP ──► STEAM GENERATORS ──steam──► TURBINE ──► GENERATOR ──► grid demand
              ▲                 │      ▲              ▲                      │ bypass
              │                 │      │              │                      ▼
              └─ water density ─┘  PRESSURIZER        └──── feedwater ── CONDENSER / HOTWELL
```

All state lives in one global tree, `workspace.SimValues`:

- **Switches** write inputs (setpoints, valve states).
- **Physics modules** read and write `SimValues`.
- **Gauges, lamps and alarms** only read it.

The physics is simplified and hand-tuned. There are no real masses or energy balances. Quantities such as "steam level" are abstract, and constants were chosen so the gauges behave plausibly.

### Confusing names

| Name in code | What it really is |
|---|---|
| `CoreWaterTempL/R` | Hot leg temperature (Th1, Th2) |
| `RCP.FeedwaterTempL/R` | **Cold leg** temperature (Tc1, Tc2) |
| Switches `FWP1`–`FWP4` | The four **reactor coolant pumps** |
| Switches `SG1SPump`, `SG2SPump` | Main feedwater pumps (MFWP) |
| `SFWP1/2` | Steam-driven feedwater pumps |
| Loop L / R | L = RCP 1 + 3, R = RCP 2 + 4 |
| Rod groups `S1`–`S4`, `C1`–`C4` | Shutdown banks S/A–S/D, control banks A–D |

---

## 2. Three clocks

| Rate | What runs | Source |
|---|---|---|
| 1 Hz | Core, IPR, xenon, power monitors, primary, RHR, pressurizer, secondary, condenser, CVCS, auto-trip, heater/spray, demand (in that order) | `central.txt:19` |
| 5 Hz | Coolant and feedwater pump inertia, turbine speed, generator | `central.txt:70` |
| Every frame | Rod motion, setpoint knobs, pump start timers, trip logic, alarms | individual scripts |

Per-frame code adds a fixed step per frame and mostly ignores `dt`, so its speed depends on frame rate. Approximate rates at 60 fps:

| Action | Per frame | Per second |
|---|---|---|
| Rods fine / normal / coarse | 1/15, 2/15, 3/15 % | 4, 8, 12 % |
| Rods in shutdown mode | 3/15 % | 12 % |
| Rods during a trip | 20/15 % | 80 % (about 1.3 s for full travel) |
| RCP and condenser pump setpoints, turbine inlet | 0.05 % | 3 % |
| Feedwater setpoints, bypass valve | 0.15 % | 9 % |
| Precision turbine inlet | 0.01 % | 0.6 % |

---

## 3. Reactor core

`modules/ReactorCentral.txt`

### Layout

An 8×8 grid with the corners cut off, giving 52 cells. Rows have 4, 6, 8, 8, 8, 8, 6, 4 cells. Each cell has its own power, previous power, rod position, fuel, xenon and iodine. Columns 1–4 are the left half and feed loop L. Columns 5–8 feed loop R.

### Power step (1 Hz)

For each cell:

```
neighbours = Σ over 4 sides of:
               neighbour power × 0.95 / 4        if there is a neighbour
               own previous power × 0.60 / 4     at the core edge (reflector)

spread     = neighbours × 0.25 × 0.95
power_new  = (power × 0.05 + spread) × M + 0.00001
```

The `0.00001` acts as a neutron source, so power never sits at zero.

The multiplier `M` holds all the reactivity effects:

```
M = (rod% / 10 + 0.8)            rods: 0 % = in, 100 % = out
  × (100 − xenon) / 110
  × fuel / 100
  × sqrt((150 − boron) / 100)
  × waterDensity / 1000          left or right loop density
```

The core is critical when M ≈ **3.76** averaged across a uniform core *(calculated)*. Above that, power grows exponentially. Below it, power decays.

Water density is what makes the reactor self-stabilising: hotter water is less dense, which lowers M. There is no fuel-temperature (Doppler) feedback.

```
density(T) = −4.467711e-6·T³ − 5.60288485e-4·T² − 0.429148844451·T + 1010.0354
```

That gives about 997 at 30 °C and 710 at 300 °C.

### Where it goes critical *(calculated, all rods at the same height)*

| Xenon | Fuel | Boron | Water | Critical rod height |
|---|---|---|---|---|
| 25 | 85 | 70 | 30 °C | 65 % |
| 25 | 85 | 70 | 290 °C | 91 % |
| 25 | 85 | 20 | 290 °C | 70 % |
| 0 | 100 | 0 | 290 °C | 38 % |
| 50 | 70 | 0 | 290 °C | not possible (needs 124 %) |

The last row matters: fuel and xenon are randomised at start, so an unlucky start cannot reach criticality hot until the xenon decays.

### Xenon and iodine

Per cell, with `f = 0.025` and `p = power / 2400`:

```
iodine += p·f
decay   = iodine × (2/3)/100 × f
iodine −= decay
xenon  += decay
xenon  −= xenon × (2/3)/100 × f           natural decay
xenon  −= xenon × p × (2/75) × f          burn-off by power
both clamped to 0–100
```

At steady full power this settles near iodine 100 and xenon 20. After a shutdown from there, xenon climbs to about 45 after roughly 80 minutes *(calculated)*, so the classic post-trip "xenon pit" is reproduced.

### Instruments

- **APRM** (average power, MWt): mean of 12 detectors, each averaging a 2×2 block of cells. Reads 0 below 50.
- **SUR** (startup rate, decades per minute): `26 × ln(power / previous power)`.
- **IPR** (intermediate range): `100 × P/240 × 10^((10 − step)/2)`, step 0–10. Each step changes the range by √10 ≈ 3.16×. The code comment says 5×, which is wrong.

---

## 4. Plant systems

### 4.1 Primary loop: `modules/PrimaryCircuit.txt`

Per loop, once per second:

1. Heat up: `Th += 0.01 × (power% + decay heat)`. Full power adds 1 °C/s.
2. Decay heat is `iodine/3`, used only for the part that exceeds current fission power.
3. Startup heater S adds `100 × 1000/2400 × 0.01` ≈ 0.42 °C/s, left loop only.
4. Mix with cold leg: `a = flow/100 × 0.1`, then `Th = (Th + a·Tc) / (1 + a)`. Loop flow runs 0–200.
5. Left and right cores mix: each moves 1 % of the difference per second.
6. Cap at 345 °C, then recompute water density.

RCP inertia (5 Hz): `speed += (setpoint − speed)/20`, `flow += (speed − flow)/10`. Those are time constants of about 4 s and 2 s. Starting a pump takes 5 s before it accepts a setpoint.

### 4.2 Pressurizer: `modules/Pressurizer.txt`

- Water temperature = left hot leg + up to **25 °C** from heaters A–D (6.25 °C each).
- Anything above boiling point becomes steam: `steam += surplus × 0.01`, and water level drops by the same amount.
- Spray condenses steam and cools the water by 2.5 °C.
- Each open relief valve removes 2.5 % of the steam per second.

```
P [Pa] = steam × 5,000,000 × (T + 273)/300 × (0.5 + level/50)
level  = waterLevel + 50 × 1000/density − 50       water swells as it heats
```

The alarms bracket normal operation at 11.5–16 MPa. If the left loop is isolated, the pressurizer heats independently.

### 4.3 Steam generators: `modules/SecondaryCircuit.txt`

Two generators share **one** steam header, so there is a single pressure.

```
flow'  = loop flow × 2/3                    (max ≈ 133)
Tsg   += (Th − Tsg) × flow' × 0.001
Tc     = Th − 0.77 × (Th − Tsg)
```

`Tc` does not depend on flow. Flow only sets how quickly heat moves into the steam generator.

Boiling, steam and pressure:

```
surplus = Tsg − boilingPoint(P)             if positive
steam  += surplus × 0.02,  level −= the same
P [MPa] = steam level
```

Below level −1.5 boiling fades, and it stops at −2.5. Below −2 there is no heat transfer at all, so a dry steam generator loses its cooling.

Steam leaving per second:

- Turbine: `steam × inlet% × 0.005/100`
- Bypass: `steam × bypass% × 0.00167/100`, a third of the turbine's capacity
- Relief valves: 0.3 % each, five of them

Feedwater adds up to 0.01 level per second per pump. Its temperature is 30 °C plus ¼ of Tsg for each low-pressure preheater and ⅓ for the high-pressure one, capped at Tsg.

The steam-driven pumps scale with steam pressure (`P / 7 MPa`), so they do nothing during a cold start. They trip above 95 % speed.

### 4.4 Boiling point: `modules/ReactorMath.txt`

An 8th-order polynomial used by the pressurizer, steam generators and evaporator. Its input is pressure in **Pa × 10**, not Pa. It gives 100 °C at 0, 286 °C at 7 MPa and 348 °C at 15.5 MPa. Only the pressurizer clamps the input (at 17 MPa). It is a curve fit, so clamp it everywhere.

### 4.5 Turbine and generator: `modules/Turbine.txt`

```
eff(P)  = 0.2817·P − 0.0198·P²                 P in MPa
goal    = 3600 × steamFlow × 200 × eff(P) − 20
rpm    += (goal − rpm)/1000                    at 5 Hz, time constant ≈ 200 s
```

At 7 MPa, about **14 % inlet** holds 3600 rpm *(calculated)*.

**Synchronising** requires all of these: turbine latched, 3595–3605 rpm, speed changing by ≤ 0.15 rpm per tick, and phase within ±30°. Phase advances by `12 × (rpm − 3600)` tenths of a degree per tick.

Once synced, rpm locks at 3600 and:

```
MWe = (steamFlow × 200 × eff(P) − 1) × 135.5
```

At 100 % inlet that is about 815 MWe at 7 MPa and 483 MWe at 5 MPa *(calculated)*. It goes negative (reverse power) with too little steam.

**The turbine trips** when condenser pressure is outside 3500–7500 Pa or speed exceeds 3800 rpm. A trip desyncs, closes the inlet and opens the bypass to 3× the previous inlet, up to 100 %.

### 4.6 Condenser: `modules/Condenser.txt`

Pressure starts at atmospheric (101,300 Pa). Each second:

| Effect | Change |
|---|---|
| Air leaking in | `+ (101300 − P)/1000` |
| Air removal pumps (CAR ×2) | `− (P − 65000)/200` each, only useful above 65 kPa |
| Steam ejectors (SJAE ×4) | pull towards 1000 Pa, but **only when steam is flowing** |
| Incoming steam | raises P in proportion to steam flow |
| Circulating water | removes up to about 24 % of `(P − 1000)` at full flow, while steam flows |

Too *much* vacuum is also a fault: the turbine trips below 3500 Pa and the reactor below 3000 Pa. At low load you have to throttle the cooling. This is a nice balancing task for the player.

### 4.7 Boron and chemistry (CVCS): `modules/CVCS.txt`

Boron runs 0–100 internally and starts at 70. The game's panel shows it as ppm (0–2000).

- **Borate:** `B += 0.5 × (1 − B/100)` per second, drawn from the concentrate tank.
- **Dilute:** `B −= 0.5 × B/100` per second, drawn from the water tank.
- Precision injection runs at a tenth of that.
- **Any trip borates automatically** back up to 70.

Removed coolant goes to an extraction tank, then an evaporator heated by the steam generators. That separates it into water and concentrate, which can be returned to the main tanks. It is a self-contained side loop, so it is easy to leave out of a first version.

### 4.8 Residual heat removal: `modules/RHR.txt`

Each running train cools its loop by a flat 1 °C/s, down to 30 °C. A transfer switch lets either train serve both loops. **RHR is on at game start.**

### 4.9 Grid demand

Every 100–300 seconds a new target is picked from 100–800 MW. Demand is "met" within ±20 MW. This is the game's only objective loop.

---

## 5. Rods, modes and trips

### Rod banks: `rod_movement.txt:155`

| Bank | Cells (column×row) |
|---|---|
| S/A | 3×1 6×1 1×3 1×6 8×3 8×6 3×8 6×8 |
| S/B | 4×2 5×2 2×4 2×5 7×4 7×5 4×7 5×7 |
| S/C | 2×2 7×2 2×7 7×7 |
| S/D | 3×3 6×3 3×6 6×6 |
| A | 4×1 5×1 1×4 1×5 8×4 8×5 4×8 5×8 |
| B | 3×2 6×2 2×3 2×6 7×3 7×6 3×7 6×7 |
| C | 4×3 5×3 3×4 3×5 6×4 6×5 4×6 5×6 |
| D | 4×4 5×4 4×5 5×5 |

Control rods move per group (part of a bank) or per whole bank. Shutdown rods move only per bank.

Position −1 means **unlatched**. A trip leaves every rod at −1. To relatch: turn latching voltage on, select rods, insert, turn latching off.

### Withdrawal is blocked when

- any shutdown rod is below 100 % (applies to control banks only)
- SUR is above 1.3
- the mode is RUN but APRM reads 0
- the rod is unlatched, or latching voltage is on

### Reactor modes

| Mode | Meaning | Entry condition |
|---|---|---|
| 1 Shutdown | All rods drive in | not tripped |
| 2 IPR | Low-power startup | not tripped, APRM < 150 |
| 3 RUN | Power operation | APRM > 50 |

### Automatic trips: `modules/ReactorCentral.txt:238`

Active from 10 seconds after start.

| Trip | Condition |
|---|---|
| High power | APRM > 3000 |
| High startup rate | SUR > 1.5, ignored while APRM is 50–100 |
| IPR out of range | mode 2 and (IPR > 80, or IPR < 20 with step > 0) |
| High hot leg temperature | Th > 340 °C |
| High primary pressure | > 18 MPa |
| High steam pressure | > 10 MPa |
| Condenser pressure low | < 3000 Pa |

A trip opens two trip breakers. **Reset** works only once all rods have reached −1; the reset switch then closes the breakers and clears the trip.

---

## 6. Alarms

This is the best-engineered part of the code, and it ports almost directly to a reducer.
Source: `../AnnunciatorSystem/AnnuciatorSystem-Controllert.txt`

| State | Lamp | Condition clears | Operator acknowledges |
|---|---|---|---|
| Off | dark | – | – |
| Fast | flashes every 0.2 s, horn on | → Slow | → On |
| On | steady | → Off | – |
| Slow | flashes every 0.8 s | – | → Off |

- A new alarm goes Off → Fast. If the condition returns while Slow, it goes back to Fast.
- Purely informational alarms start "pre-acknowledged" and go straight to On.
- The horn is per panel. Extra alarms while it sounds play a chime, at most every 2 s.
- Each panel has its own acknowledge button.

Main thresholds:

| Alarm | Low-low | Low | High | High-high |
|---|---|---|---|---|
| Thermal power (MWt) | 100 | 250 | 2600 | 2800 |
| SG level (raw; gauge shows 2×) | −2 | −1.5 | 1.5 | 2 |
| SG pressure (bar) | – | – | 80 | 90 |
| Condenser pressure (Pa) | 2500 | 3500 | 7500 | 8500 |
| Hotwell level | −20 | −15 | 15 | 20 |
| Pressurizer pressure (MPa) | – | 11.5 | 16 | – |
| Pressurizer level | 1 | 2 | 8 | 9 |

Also: SUR ≥ 1.3, xenon ≥ 70, Th > 320 °C, Tc < 100 °C, turbine ≥ 3700 rpm, load > 800 MW.

The code labels condenser *pressure* low as "vacuum high", and the reverse.

---

## 7. Cold start to full power (inferred, not run)

The in-game manual was downloaded from a GitHub repo that now returns 404, so this is reconstructed from the interlocks.

**Starting state:** 30 °C everywhere, rods unlatched, boron 70, RHR running, all coolant pumps off, their valves closed, shutdown mode. Fuel is random at 70–100, iodine and xenon at 0–50.

1. **Stop RHR.** It cools faster than the startup heater heats.
2. **Start the coolant pumps:** open inlet and outlet valves, start, raise flow.
3. **Heat up** with heater S. Left-loop heating to 290 °C takes at least 20 minutes on the heater alone *(calculated)*, and longer once steam generators absorb heat. Reactor heat can take over.
4. **Raise primary pressure** with heaters A–D.
5. **Latch the rods:** switch to IPR mode, then follow the relatch steps in section 5.
6. **Withdraw** all shutdown banks to 100 %, then control banks slowly. Keep SUR under 1.3.
7. **Step the IPR range up** to keep the reading between 20 and 80.
8. **Switch to RUN** once APRM is above 50. The IPR trip hits at 192 MW on the top range.
9. **Pull condenser vacuum:** air removal pumps, then bypass steam with circulating water and ejectors. Aim for 3500–7500 Pa.
10. **Reset the turbine**, open the inlet to about 14 %, let speed settle at 3600, then sync.
11. **Raise load:** open the inlet, raise reactor power, dilute boron, match feedwater to steam flow, follow demand.

At 2400 MWt with 100 % inlet, a simplified balance settles near Th 285 °C, Tc 280 °C, 6.3 MPa and 700 MWe *(calculated)*. Main feedwater alone cannot keep up there; the steam-driven pumps are needed too.

---

## 8. What is not really simulated

**Panels with no simulation behind them**

- Electrical distribution: breakers and buses do not affect anything
- Component cooling water, safety injection, containment spray, emergency diesels
- All automatic control (the PID displays read INOP)
- Turbine oil and hydraulic pumps, steam isolation valves

**Lamps only.** These switches light up but do not affect the physics:

- Main feedwater pump inlet and outlet valves
- Condenser pump inlet and outlet valves
- CVCS transfer pumps and the evaporator inlet pump

**Trip lamps that nothing triggers:** low pressurizer pressure, isolation valve closed, low Tc, SG dry, RHR active, high LPRM, loop, load rejection.

**Dead code:** RCP cavitation trips are written but never called. Fuel never depletes.

These are gaps you could fill to make your version distinct.

---

## 9. Quirks not to copy

1. **Frame-rate-dependent controls.** Scale by elapsed time instead.
2. **Loop pairing is inconsistent.** Heat transfer uses pumps 1+3 / 2+4, but isolation zeroes flow on 1+2 / 3+4 (`modules/FastUpdates.txt:75`).
3. **A pressurizer check never runs.** It compares the `LeftIsolated` object to `false` instead of its value, so core water can exceed the pressurizer temperature (`modules/Pressurizer.txt:139`).
4. **"Group trip" appears to become a full trip.** The trip signal opens the breakers, and open breakers force a full trip, unless a bypass breaker is closed.
5. **Demand can crash.** The random index starts at 0 but Lua lists start at 1, so about 1 in 15 picks fails.
6. **Infinite startup rate on the first ticks**, from dividing by zero power. The 10-second trip delay hides it.
7. **Steam-driven feedwater pumps use the wrong capacity.** `MaxSFlow` is defined but `MaxFlow` is used.
8. **Some trip/reset switch labels are reversed** relative to the code, for example on the condenser pumps.

---

## 10. Carrying this over to React

- **Keep the simulation out of React.** One plain state object and a pure `step(state, inputs, dt)` function, with one function per system, called in the section 2 order.
- **Use a fixed timestep** with an accumulator. The constants here are tuned for 1 Hz physics and 5 Hz pumps and turbine. Changing the rate means converting them.
- **Interpolate gauges.** The original animates needles over 0.2 s, so slow physics still looks smooth.
- **Let components subscribe to single values** through an external store, so 100+ gauges do not all re-render each tick.
- **Model switches as data:** positions, plus an optional spring-return position. The original does exactly this for every switch.
- **Treat alarms as a table** of name, panel, condition and pre-acknowledged flag, driven by the section 6 state machine.
- **A pure step function is easy to test:** criticality, xenon peak, trip limits and sync conditions all make good Vitest cases.

A sensible first slice is core → primary → steam generator → turbine, with rods and one trip. Pressurizer, condenser and CVCS can each be added separately.

---

## 11. Licence

The project is Apache 2.0. Ideas and behaviour are free to use. If you port code or copy assets, keep the `LICENSE` and `NOTICE` attribution and state your changes.
