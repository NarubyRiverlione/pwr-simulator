# PWR Simulator Review — Realism and Plan Assessment

_25 December 2026_

## Short answer

1. **Is it a realistic PWR simulation?** **Yes — unusually so for a browser/operator simulator.** The core physics, thermodynamics, and Westinghouse SNUPPS / Sizewell B numbers are grounded in real NRC training manuals, BEAVRS benchmark data, and IAPWS-IF97 water/steam tables, with strict mass and energy conservation. It is a **lumped, normal-operations single-player simulator** — not a full-scope accident/3D-core training simulator — and its simplifications are deliberate and well-documented.
2. **Is the epic/milestone plan sound?** **Yes, the sequence (Reactor → Secondary loop → Turbine & Generator → Xenon) is the right engineering and operational order.** However, there are a few **real physics/operations gaps** to watch for as Epic 2 and Epic 3 unfold (notably auxiliary/startup feedwater, feedwater temperature during cooldown, SG shrink-and-swell, condenser startup vacuum, and Epic 3's `T_ref` / auto-rod / MSR / P-9 logic).

---

## 1. Realism of the Current Simulation (Epic 1: M1.1 + M1.2)

### What is genuinely realistic

- **Neutronics & reactivity (`src/engine/core/`)**: 6-group delayed neutron point kinetics (β = 0.0076) solved implicitly at a fixed 0.1 s step (deterministic across 1×–300× playback), constant neutron source, 3-group power-history decay heat, S-curve integral rod worth, √T Doppler feedback (~−1200 pcm from 0→100%), and a boron-dependent moderator temperature coefficient (0–2000 ppm) that goes **positive when cold and borated**, just like a real PWR.
- **Thermodynamics (`src/engine/water/`)**: Real IAPWS-IF97 liquid, steam, and saturation properties rather than rough curve fits.
- **Primary loop & pressurizer (`src/engine/loop.ts`, `src/engine/pressurizer.ts`)**: 4-node loop transport lag (~10 s full transit), RCP coastdown + 4% natural circulation, flow-dependent film conductance (flow⁻⁰·⁸), and a **non-equilibrium two-region pressurizer** (water and saturated steam bubble can differ in temperature, with flashing, surface condensation, a stratified cold surge layer, proportional/backup heaters, pump-driven cold-leg spray, and PORV/safety valves).
- **Westinghouse operating feel (`src/engine/rods/`, `src/engine/protection/`, `src/engine/boron.ts`)**: 228-step rod travel, 100-step bank overlap, SA–SE shutdown banks out before A–D control banks, manual startup scram blocks (including cutting HV to the source range detectors so they read `OFF`), RHR pressure/temperature interlocks (<30 bar, <177 °C), RCP 25 bar minimum pressure, and feed-and-bleed boron with loop mixing lag.

### Deliberate shortcuts & simplifications (where it diverges from a real PWR)

- **Four loops collapsed into one**: All 4 RCPs, hot/cold legs, and steam generators are lumped. You cannot experience asymmetric loop transients (single-loop RCP trip with reverse flow, single SG dryout, or spray tied specifically to loops 2 & 3).
- **No primary boiling or accident physics**: Coolant boiling at core outlet immediately ends the session (`src/engine/sessionEnd.ts`), along with 1400 °C average fuel or 190 bar. No subcooled nucleate boiling / DNBR, no LOCA, no ECCS / safety injection, no containment.
- **Point core only**: No axial flux difference (axial offset), radial tilt, stuck/dropped rod asymmetry, or fuel burnup.
- **Simplified cold shutdown & heat-up**:
  - `cold-shutdown` starts at 26 bar with a **steam bubble already drawn** (skips water-solid operation and bubble drawing).
  - **Pressurizer level is held automatically** — CVCS charging/letdown is deferred to Nice to have (#56), so thermal expansion during heat-up disappears silently, there is no pressurizer high-level scram, and there is **no auxiliary spray** (so with all RCPs off, you cannot actively depressurize).
  - **One-switch ramping pressure programme** (26 → 155 bar between 177 °C and 291 °C) instead of manual pressure-temperature brittle-fracture curve management and the 56 K/h heat-up limit (#57).
  - **RHR is a single switch** (merges pump stop and valve isolation) and only blocks *turning on* ≥30 bar / ≥177 °C (`src/engine/primary.ts`); it has no auto-isolation at ~41 bar if left on.
- **Constant boron worth at 292 °C** (12 pcm/ppm across all concentrations; real worth softens at higher boron), and boron injections do not affect loop thermal energy or pressurizer surge.
- **No Xenon-135 yet**: Parked until after Epic 3.
- **Secondary side (pre-M2.1)**: Entirely automatic (fixed 76→70 bar ramp, instant steam/feedwater match, estimated MWe) — which is what Epics 2 & 3 replace.

---

## 2. Assessment of the Plan (Epics & Milestones)

### What the plan gets right (`ROADMAP.md`, `ADR 0012`, `ADR 0013`)

- **Secondary loop before turbine (Epic 2 → Epic 3)**: The right order. Closing the water/steam mass and energy balance on the bypass first matches real startup order (vacuum → bypass → feedwater → turbine roll) and lets reactor power respond to steam demand as early as M2.1.
- **40% bypass cap**: Realistic SNUPPS figure and prevents full power from being "cheated" before the turbine exists.
- **Stand-in feedwater heater in M2.3**: Clean seam. Pumping 30 °C condensate straight into the SGs would distort steam flow by ~⅓; swapping the stand-in heater for turbine extraction steam in Epic 3 is clean.
- **Research-before-ticketing per milestone** + **Auto/Manual on every new system**: Keeps numbers grounded and the single-player workload manageable.

### Gaps, shortcuts, and risks in the plan

#### 1. Missing Auxiliary / Startup Feedwater (Gap in M2.3–M2.5)

- M2.4's done criterion is *"a lost feedwater pump ends in a scram."* After a scram, decay heat is still ~6% (~200 MW) falling to ~1.3% (~45 MW) over an hour. Without **Auxiliary Feedwater (AFW)** (or a low-flow startup feed path), losing main feedwater leaves the SGs boiling dry after the scram with no way to recover, and low-load startup/cooldown (0–10% flow) is awkward on full-sized main feed pumps.
- **Suggestion**: Plan at least a simplified electric AFW pump (and/or startup bypass feed valve) into M2.3/M2.4.

#### 2. Feedwater temperature trap during low-pressure operation / cooldown (Risk in M2.1 & M2.3)

- Currently `src/engine/steamGenerator.ts` hardcodes `FEEDWATER_ENTHALPY` at **227 °C**.
- Once M2.1 makes steam pressure free and allows cooldown down to ~9 bar (~177 °C saturation, or 5 bar = 152 °C), injecting 227 °C feedwater would **add** heat and flash in the steam generator.
- **Suggestion**: Make sure the automatic feedwater in M2.1 (and the stand-in heater in M2.3) caps/schedules feedwater temperature realistically with load and below SG temperature (e.g., cold condensate at zero load/cooldown, ramping toward 227 °C at full load).

#### 3. Steam Generator Shrink & Swell (Open question #2 in ADR 0012)

- Leaving shrink-and-swell out of M2.3/M2.4 is simpler, **but** shrink-and-swell is what defines real PWR steam generator operation (especially manual level control at low power and level drops after a scram).
- If included, M2.4's automatic SG level controller will need **3-element control** (level + steam flow + feed flow) at power, not just proportional/PI on level. Deciding this before M2.3 research avoids rework.

#### 4. Condenser vacuum chicken-and-egg at cold start (Risk in M2.2)

- Real condensers need vacuum before the bypass can open (M2.2 interlock), and steam jet air ejectors (SJAEs) need steam to work.
- **Suggestion**: In M2.2, include either electric **mechanical vacuum / hogging pumps** or an **auxiliary steam supply** (as ADR 0011 already assumes for the boron evaporator) so cold-shutdown startup works without a deadlock.

#### 5. Cooldown path in M2.5 (from 30% back to Cold Shutdown)

- ADR 0013 already catches that bypass override at ~9 bar only carries ~42 MW (enough after 30%, tight after a long 100% run in Epic 3).
- Also check **primary depressurization** during cooldown: the automatic pressure setpoint drops from 155 → 26 bar via spray only while ≥1 RCP is running. If an operator shuts RCPs off early, there is no auxiliary spray (#56 is in Nice to have). Make sure M2.5's golden cooldown procedure accounts for keeping an RCP running until depressurized, or documents the limit.

#### 6. Unmapped items needed in Epic 3 (Turbine & Generator)

When Epic 3 is split into milestones, four real PWR pieces are not yet called out in ADR 0012:

- **Moisture Separator Reheaters (MSR)**: PWR steam is *saturated* (~70 bar, 286 °C), unlike gas-fired `steamboiler` (540 °C superheated). Expanding saturated steam straight through a turbine causes excessive wetness; modelling an HP → MSR → LP split (even lumped) is needed for realistic thermal efficiency (~33–35%, ~1150–1200 MWe) and extraction steam enthalpy.
- **Turbine trip → Reactor scram interlock (P-9)**: Above ~50% power, a turbine trip must scram the reactor because the 40% bypass cannot absorb full load. Below ~50%, the reactor stays up on bypass.
- **`T_ref` programme & Automatic Rod Control**: ADR 0012 mentions the bypass `T_avg` modes for Epic 3, which depend on `T_ref` (linear 291.7 °C → 309 °C vs. turbine load). In a real Westinghouse PWR, **automatic rod control** uses that same `T_avg`–`T_ref` error above ~15% power; without it, manual load-following from 15→100% is very busy for one player.
- **Plant house load** (~50–70 MWe): Good candidate for the Epic 3 electrical milestone — switching auxiliary buses from offsite power to unit auxiliary power after sync, and fast transfer on generator trip.

#### 7. Xenon & Abnormal Ops / Faults

- **Xenon after Epic 3**: Sensible for keeping golden tests stable during Epics 2–3, though full-power load-following and post-scram restarts in Epic 3 will not show the classic PWR "xenon pit" until it lands.
- **No faults / malfunctions milestone**: Valves never stick and pumps never trip on their own (ADR 0007). Once the whole plant works, an optional **Faults / Abnormal scenarios** milestone (RCP trip, MFWP trip, loss of vacuum, turbine trip, stuck bypass valve, LOOP) would give the operator real reasons to use all the protections, relief valves, and manual modes being built.
- **Minor reactor-side leftovers**:
  - **OTΔT / OPΔT scrams** are absent (stood in for by `marginLowScram` at 8 K) — worth checking in M2.1+ whether `marginLowScram` + `periodScram` adequately cover sudden steam-demand overcooling/overpower transients.
  - **Shutdown bank withdrawal blocked below 288 °C** (ADR 0007) was originally a no-boron safeguard; with boron now in place (M1.2), keeping it is still fine and conservative, just worth knowing it is stricter than a US Westinghouse startup procedure.

---

## 3. Summary of Highest-Value Plan Adjustments

1. **Before M2.1/M2.3**: Fix the hardcoded 227 °C feedwater enthalpy so low-pressure cooldown does not heat the SG with feedwater.
2. **In M2.2**: Include a mechanical vacuum pump (or auxiliary steam) so condenser vacuum can be established from cold shutdown.
3. **In M2.3–M2.4**: Add a simple **Auxiliary / Startup Feedwater** path (for startup, cooldown, and post-scram decay heat after a MFWP trip), and decide early on **shrink-and-swell**.
4. **When splitting Epic 3**: Explicitly include **HP/MSR/LP** moisture handling, the **P-9** turbine-trip reactor scram (~50%), and **`T_ref` / auto rod control**.
