# wReview: ADRs vs. Westinghouse Technology Systems Manual

Comparison of `docs/adr/0001`–`0022` against the NRC *Westinghouse Technology Systems Manual* (course R-304P, `docs/research/westinghouse/`, Sections 1.0–19.0).

Software, process, and UI-only ADRs (`0001`, `0002` [superseded], `0009`, `0017`, `0019`) have no plant-system counterpart in the manual and are omitted.

Each difference is tagged:

- **Reference-plant** — stems from modelling a 50 Hz UK plant (Sizewell B) rather than the 60 Hz US 4-loop Westinghouse plant in the manual.
- **Deliberate** — explicitly chosen or deferred in the ADR for single-operator gameplay or milestone staging.
- **Unnoted** — differs from the Westinghouse manual without being explicitly called out in the ADRs (worth reviewing).

---

## 1. Core, Rod Control, Boron & Xenon (`ADR 0004`, `0005`, `0008`, `0010`, `0011`, `0018`)

| Topic | ADRs | Westinghouse Manual | Tag |
| --- | --- | --- | --- |
| **Shutdown banks** | 5 shutdown banks (`SA`–`SE`); `SC`, `SD`, `SE` have 1 group each (`ADR 0004`, `0008`). | 4 shutdown banks (`SA`–`SD`) (`§8.1.8`). | Reference-plant |
| **Single-group rod selection** | Operator can select and move a single rod group (`ADR 0008`). | Bank selector has `AUTO`, `MAN`, and individual banks only; no single-group position (`§8.1.4.1`). | Deliberate |
| **Automatic rod control** | None; operator moves rods manually against `T_ref` (`ADR 0012`, `0022`). | Automatic rod control active between 15 % and 100 % turbine power (permissive `C-5`), driven by power mismatch and `T_avg − T_ref` (`§8.1.1`, `§8.1.4`). | Deliberate |
| **CVCS, charging/letdown & boron recovery** | Direct boration/dilution between 3 tanks with batch evaporator recovery; pressurizer level water stays outside the inventory; no VCT, charging/letdown, or RCP seal injection (`ADR 0010`, `0011`). | Continuous CVCS charging and letdown through the Volume Control Tank (VCT), boric acid blender, RCP seal injection (8 gpm/pump), and VCT level divert to recycle holdup tanks before batch evaporator processing (`§4.1.2`–`4.1.3`). *(Note: 4 wt% ≈ 7000 ppm boric acid bottoms matches `ADR 0011`.)* | Deliberate |
| **Samarium & axial xenon oscillations** | Omitted; point-kinetics xenon/iodine only (`ADR 0018`). | Includes Samarium-149 and spatial/axial xenon oscillations monitored via Axial Flux Difference (`ΔI`) (`§2.1.7.1`, `§2.2`). | Deliberate |

---

## 2. Primary Loop, Pressurizer, RCPs & RHR (`ADR 0003`, `0006`)

| Topic | ADRs | Westinghouse Manual | Tag |
| --- | --- | --- | --- |
| **Four loops lumped into one** | Single lumped primary loop; any running RCP drives pressurizer spray (`ADR 0006`). | Four distinct loops: pressurizer surge line on loop 2 hot leg, normal spray from **loops 2 and 3 cold legs only**, RHR suction on loop 4 hot leg, CVCS letdown on loop 3 (`§3.2.3.1`, `§10.2.2`). | Deliberate |
| **Auxiliary pressurizer spray** | None; with all RCPs off, only PORVs and safety valves limit high pressure (`ADR 0006`, `ADR 0012` Q7). | CVCS provides auxiliary spray to the pressurizer vapor space to depressurize when RCPs are off (`§3.2.3.2`). | Deliberate |
| **Cold shutdown initial state** | Starts with a **steam bubble** in the pressurizer at 26 bar and SGs at 33 % narrow range (`ADR 0003`, `0006`, `0015`). | Mode 5 (cold shutdown) normally starts **water-solid** (no bubble, or nitrogen bubble) at 320–400 psig with SGs in **wet layup (100 % level)**; heat-up includes drawing a steam bubble (`§5.1.4.2`, `§19.2.1`–`19.2.2`). | Deliberate |
| **Pressurizer pressure & level control** | Automatic pressure programme (26 bar up to 177 °C, ramping to 155 bar); pressurizer level held automatically (`ADR 0006`). | Operator-selectable master pressure controller (1700–2500 psig, nominal 2235 psig) driving proportional/backup heaters, spray, and 2 PORVs (2335 psig); pressurizer level controlled via CVCS charging against a `T_avg`-programmed level (`§10.2.1`–`10.2.2`, `§10.3`). | Deliberate |
| **Heat-up / cooldown rate limits** | No vessel thermal stress or P–T limit curves enforced. | Pressure–temperature limit curves for brittle fracture protection and a maximum **100 °F/hr (~55 K/hr)** RCS and pressurizer heat-up/cooldown rate (`§3.2.6.2`, `§19.2.2`). | Unnoted |
| **RHR auto-isolation & ECCS role** | RHR can be switched on below 30 bar and 177 °C; no auto-isolation on rising pressure and no ECCS function (`ADR 0006`). | Suction valves (8701/8702) interlocked to prevent opening above 425 psig (~30.3 bar abs) and **automatically close** on high RCS pressure; RHR also serves as low-head ECCS (`§5.1.3`–`5.1.4`). | Unnoted |

---

## 3. Reactor Protection System, Scrams & Rod Blocks (`ADR 0007`, `0016`, `0022`)

| Topic | ADRs | Westinghouse Manual | Tag |
| --- | --- | --- | --- |
| **Period rod block & scram vs. Flux Rate trips** | Rod withdrawal blocked at **30 s period**, scram at **15 s period** (`ADR 0007`). | No reactor period block or trip. Instead has Power Range **Positive (+5 % / 2 s)** and **Negative (−5 % / 2 s)** Neutron Flux Rate trips, which seal in per NI channel (`§12.2.3.5`–`12.2.3.6`). | Deliberate |
| **Rod withdrawal stops (`C-1`–`C-4`) & turbine runback** | No rod withdrawal stops at IR > 20 %, PR > 103 %, or `ΔT` high (only alarms at 103 % power / 103 % `ΔT`); no turbine runback (`ADR 0007`). | Manual and automatic rod withdrawal stops on **`C-1`** (IR > 20 %), **`C-2`** (PR > 103 %), **`C-3`** (`OTΔT` within 3 % of trip, plus turbine runback), and **`C-4`** (`OPΔT` within 3 % of trip, plus turbine runback) (`§8.1.7.3`, `§12.2.4.1`). | Unnoted |
| **Cold rod-withdrawal block (< 288 °C)** | Hardware withdrawal block on **all rods** (including shutdown banks) below 288 °C `T_avg` (`ADR 0007`). | No hardware rod block on low `T_avg`; 551 °F (288.3 °C) is a Technical Specification administrative minimum temperature for criticality (`§19.3`). | Deliberate |
| **Shutdown-bank-out interlock** | Hard plant interlock blocking control bank withdrawal until all shutdown banks are fully out (`ADR 0007`). | Administrative procedure requirement to withdraw shutdown banks before criticality; no hardware interlock (`§8.1`, `§19.3`). | Deliberate |
| **`OTΔT` omitted; `OPΔT` fixed** | Only a **fixed `OPΔT`** scram at 109 % of full-power `ΔT` (warning at 103 %). No `OTΔT` trip (`ADR 0007`). | **Both** variable-setpoint **Overtemperature `ΔT` (`OTΔT`)** (function of `T_avg`, pressure, and `ΔI`) and variable-setpoint **Overpower `ΔT` (`OPΔT`)** (function of `T_avg` and `dT_avg/dt`) (`§12.2.3.7`–`12.2.3.8`). | Partly deliberate (`OPΔT` fixed noted; `OTΔT` omission unnoted) |
| **Pressurizer High Water Level trip** | Omitted (`ADR 0007`, `0016`). | Reactor trip at **> 92 %** pressurizer level (2/3), active above `P-7` (10 %) (`§12.2.3.11`). | Deliberate |
| **Single-loop low flow (`P-8`) & RCP electrical trips** | Single lumped-loop low flow trip above 10 % power; no per-loop `P-8` or RCP breaker/UV/UF trips (`ADR 0006`, `0007`). | Low RCS flow (< 90 %) trips on 2/4 loops above `P-7` (10 %) and **1/4 loop above `P-8` (39 %)**, plus RCP breaker open, undervoltage (68.6 %), and underfrequency trips (`§12.2.3.12`, Table 12.2-1). | Deliberate |
| **Low Feedwater Flow / Steam–Feed Mismatch trip** | Omitted in M2.4; deferred to M3.4 (`ADR 0012`, `0016`). | Reactor trip on SG level < 25.5 % NR coincident with steam flow > feedwater flow by 1.5 × 10⁶ lbm/hr (`§12.2.3.13`, `§11.1.3.1`). | Deliberate |
| **Safety Injection (SI) reactor trip** | Omitted (no ECCS/ESFAS). | Any SI actuation initiates a reactor trip (`§12.2.3.15`). | Deliberate |
| **Scram reset** | Single scram reset once rods are in and no armed trip condition stands (`ADR 0007`). | Separate trip reset and re-closing of two series Reactor Trip Breakers (RTB A & B), plus NI drawer reset for sealed-in rate trips (`§12.2.2`, `§12.2.3.5`). | Deliberate |

---

## 4. Main Steam, Bypass (Steam Dump), Relief/Safety Valves & MSIVs (`ADR 0013`, `0014`, `0021`)

| Topic | ADRs | Westinghouse Manual | Tag |
| --- | --- | --- | --- |
| **Steam dump (bypass) modes** | Only **Steam Pressure mode** (76.3 bar) and manual opening; `T_avg` modes deferred to M3.4 (`ADR 0012`, `0013`). | **Steam Pressure mode** (1092 psig ≈ 76.3 bar) plus **`T_avg` mode** (Load Rejection controller armed by `C-7`, and Plant Trip controller) (`§11.2.2`). | Deliberate |
| **Steam dump valve groups** | One continuous 0–100 % valve (40 % flow), capped at 25 % under low-`T_avg` override (`ADR 0013`). | 12 air-operated valves in 4 sequential groups of 3 (Group 1 = 3 cooldown valves = 25 %) (`§11.2.2`). | Deliberate |
| **Condenser Available Interlock (`C-9`)** | Bypass shuts at **169 mbar** (re-opens below 150 mbar) or when 0/4 CW pumps run (`ADR 0014`). | `C-9` arms below 5 in. Hg (~169 mbar) and **drops out at 7.6 in. Hg (~257 mbar)**, requiring 1/2 CW pump breakers closed (`§12.2.4.1`). | Unnoted |
| **Steam PORVs (Atmospheric Relief Valves)** | 4 as one, **~16 %** of full-load flow total, fixed 78.6–80.6 bar auto range, manual knob (`ADR 0013`, `0014`). | 4 individual PORVs, each ~10 % of one SG (**10 % total**, 2.5 % of total per valve), nominal 1125 psig (78.6 bar), adjustable setpoint, backup nitrogen (`§7.1.3.3`). | Unnoted (capacity) / Deliberate (fixed setpoint) |
| **Main Steam Safety Valves (MSSVs)** | 5 staggered steps at **1185, 1197, 1210, 1222, 1234 psig** (82.7–86.1 bar), ~2144 kg/s total (`ADR 0013`). | 5 staggered steps per SG (20 total) at **1170, 1200, 1210, 1220, 1230 psig**, 109 % full-power flow (`§7.1.3.4`). | Reference-plant |
| **MSIVs** | One switch for all 4 valves; no bypass/warming valves, no check valves, no automatic isolation (`ADR 0021`). | 4 individual MSIVs, 3-inch MSIV bypass/warming valves, main steam check valves, and automatic ESFAS closure on high steam flow + low `T_avg`/pressure, high-high containment pressure, or high negative steam pressure rate (`§7.1.3.7`–`7.1.3.9`, `§12.3`). | Deliberate |

---

## 5. Condenser, Air Removal, Hotwell & CST (`ADR 0014`)

| Topic | ADRs | Westinghouse Manual | Tag |
| --- | --- | --- | --- |
| **Condenser shells** | One condenser with one pressure (`ADR 0014`). | Three-shell, single-pass, multipressure deaerating condenser (3.30 / 4.00 / 5.11 in. Hg at full power) (`§7.2.3.1`). | Deliberate |
| **Air removal** | 3 electric vacuum pumps (no steam needed) (`ADR 0014`). | 3 steam-driven hogging air ejectors for startup and two 100 % two-stage main Steam Jet Air Ejectors (SJAE) supplied by main steam (`§7.2.3.1`). | Reference-plant / Deliberate |
| **Vacuum breaker & hotwell reheating** | No dedicated vacuum breaker (shutting gland steam breaks vacuum); no condensate reheating to saturation (`ADR 0014`, `0020`). | Dedicated condenser vacuum breaker; hotwell includes perforated-plate condensate heatup devices (`§7.2.3.1`). | Deliberate |

---

## 6. Condensate, Deaerator, Feedwater, SG Level Control & AFW (`ADR 0015`, `0016`)

| Topic | ADRs | Westinghouse Manual | Tag |
| --- | --- | --- | --- |
| **Deaerator** | 500 m³ heated deaerator tank between condensate and feed pumps (`ADR 0015`). | **No separate deaerator**; deaeration takes place in the main condenser (`§7.2.2`–`7.2.3`). | Reference-plant |
| **Main feedwater pumps** | 2 **electric, fixed-speed** feed pumps (67 % each); flow controlled solely by the feedwater valve (`ADR 0015`). | 2 **steam-turbine-driven, variable-speed** MFPs (70 % each) with a `ΔP` speed controller (45–195 psid) keeping FRVs near mid-travel (`§7.2.2.2`, `§11.1.2.2`). | Deliberate |
| **Condensate pumps & feedwater heaters** | 3 × 50 % condensate pumps; 1 stand-in HP heater (no LP heaters or demineralizers until M3.4) (`ADR 0015`). | 2 × 70 % condensate pumps, condensate demineralizers, 5 stages of LP heaters, heater drain pumps, and 2 stages of HP heaters (7 stages total) (`§7.2.2.1`–`7.2.2.2`). | Deliberate |
| **Feedwater regulating & bypass valves** | 1 feedwater valve for all 4 SGs; no separate low-power bypass FRVs (`ADR 0015`). | 4 individual 14-in. main FRVs (auto above 20 % power) and 4 separate 6-in. **feed regulating bypass valves** (manual below 20 % power) (`§11.1.1`). | Deliberate |
| **SG level controller** | Single-loop controller: steam flow feed-forward + PI on level error; no feedwater flow feedback (`ADR 0016`). | **Three-element controller**: level error + (steam flow − feedwater flow) mismatch (`§11.1.2.1`). | Deliberate |
| **SG High-High Level (`P-14`, > 69 %) actions** | Trips both feed pumps **and the start-up feed pump** and shuts the feedwater valve; **does NOT trip the main turbine** (`ADR 0007`, `0016`, `0021`, `0022`). | `P-14` (> 69 %) **(1) trips the main turbine**, (2) trips all MFPs, (3) closes FRVs and bypass valves, (4) closes FWIVs. Does **not** trip Auxiliary Feedwater (`§11.1.3.1`, `§12.2.4.2`). | Unnoted |
| **Main Feedwater Isolation (MFWI)** | Omitted on reactor trip (`ADR 0016`). | Closes all FWIVs and FRVs on Reactor Trip (`P-4`) + Low `T_avg` (~564 °F), on `P-14`, or on SI (`§11.1.3.5`, `§12.3`). | Deliberate |
| **Start-up feed pump vs. AFW** | 1 electric start-up feed pump (**60 kg/s**), auto-starts from STANDBY on SG < 11.5 % or deaerator-low feed pump trip (`ADR 0015`, `0016`). | 2 motor-driven + 1 turbine-driven **AFW pumps** (~111 kg/s total), auto-starting on SG low-low level, SI, loss of both MFPs, LOOP, or AMSAC (`§5.7.2`–`5.7.3`). | Deliberate |

---

## 7. Turbine Support Systems, Run-Up, EHC & Generator (`ADR 0020`, `0021`, `0022`)

| Topic | ADRs | Westinghouse Manual | Tag |
| --- | --- | --- | --- |
| **Rated speed & grid frequency** | **3000 rpm** (50 Hz, 2-pole) (`ADR 0021`, `0022`). | **1800 rpm** (60 Hz, 4-pole) (`§7.3.4.2`, `§11.3.1`). | Reference-plant |
| **Turbine sections & MSR** | 1 HP + 1 LP section on 1 shaft; MSR deferred to M3.4 (`ADR 0012`, `0021`). | 1 HP + **3 LP** turbines + **2 MSRs** with reheat stop and intercept valves (`§7.3.2.1`–`7.3.2.2`). | Deliberate |
| **Turbine admission valves** | 1 turbine valve (no manual mode) (`ADR 0021`). | 4 throttle (stop) valves (with internal poppets for full-arc admission 0–1700 rpm), 4 governor (control) valves (partial-arc admission & load control, with Valve Position Limit), plus 6 reheat stop & intercept valves (`§7.3.2.2`, `§11.3.2.1`). | Deliberate |
| **EHC hydraulic fluid** | Control and trip oil folded into lube oil (`ADR 0020`). | Separate **1800–2150 psig fire-resistant EH fluid system** (2 positive-displacement pumps, standby start < 1500 psig) interfacing with auto-stop oil (`§11.3.2`). | Deliberate |
| **Lube oil & DC emergency pump** | 1 AC lube oil pump (standby < 0.8 bar), 1 shaft oil pump (1.1 bar from 2700 rpm), 1 jacking oil pump; **no DC emergency oil pump** and no bearing damage on oil-less coast-down (`ADR 0020`, `0021`). | Shaft-driven main pump (320–380 psig via ejector, > 90 % speed), AC bearing gear oil pump (14–18 psig, auto-start 11–12 psig), **DC emergency bearing oil pump** (auto-start 10–11 psig), seal oil backup pump, and bearing lift oil (`§7.3.4`). | Deliberate (known gap) |
| **Turning gear speed & rotor bow** | **5 rpm**; no rotor bow or minimum turning gear time (`ADR 0020`). | **~1.5 rpm**; required to prevent rotor bowing (`§7.3.4.1`). | Deliberate |
| **Gland steam supply** | **Main steam only** (≥ 8 bar with MSIVs open), so vacuum cannot be pulled until ~170 °C; ~100 mbar gauge (`ADR 0020`, `0021`). | **Auxiliary boiler/steam** during cold startup (allowing vacuum before heat-up), transitioning to main steam and HP gland self-sealing above ~40 % power (`§7.3.3`). | Deliberate |
| **Run-up thermal stress, critical speeds & OPC** | Fixed 300 rpm/min ramp; optional 500/1500 rpm holds; no metal temperature/critical speeds; **no 103 % OPC** (`ADR 0021`). | Operator-selected acceleration rates per heat-up/loading curves; full-arc to partial-arc transfer at 1700 rpm; **Overspeed Protection Controller (OPC)** closes governor & intercept valves at **103 % speed** or breaker opening at high load without tripping (`§11.3.2`). | Deliberate (thermal/holds) / Unnoted (OPC) |
| **Turbine trips** | Hand, overspeed (3300 rpm / 110 %), condenser pressure (254 mbar, no startup latch), lube oil (0.4 bar g), reactor scram, **no CW pump running**, **MSIVs shut** (`ADR 0021`). | Manual, electrical (~111 %) & mechanical overspeed, low vacuum (19–22 in. Hg with startup vacuum-trip latch), low bearing oil (5–7 psig), reactor trip, **SG High-High Level (`P-14`)**, **thrust bearing wear**, **high vibration**, **low EH fluid pressure/level**, **low lube oil level**, **generator cooling loss**, **EHC DC power loss** (`§11.3.2.2`). No direct trip on CW pumps or MSIVs. | Partly deliberate / Unnoted (`P-14`, vacuum latch) |
| **Generator breaker opening on turbine trip** | Turbine trip opens the generator breaker **at once** (`ADR 0021`, `0022`). | Non-electrical turbine trips (high SG level, low vacuum, reactor trip/SI, low EHC pressure) **delay opening the generator breakers by 30 seconds** (reverse-power/antimotoring) to keep RCPs powered and absorb residual steam before fast-transferring buses (`§6.7.4.1`). | Unnoted |
| **Generator voltage, excitation & cooling** | No voltage, excitation, reactive power, H₂ cooling, or stator water cooling (`ADR 0022`). | Synchrocloser checks switchyard voltage (218–249 kV) and `ΔV` ≤ 10 kV in addition to 1–3 rpm fast slip; full excitation/voltage regulator and H₂/stator cooling (`§6.7.3`). | Deliberate |
| **Governor droop / grid frequency** | Fixed-frequency grid; load controller holds steam flow (`ADR 0012`, `0022`). | Speed error from grid frequency changes adds to reference load (droop control) (`§11.3.2.1`). | Deliberate |
| **Turbine trip → reactor trip threshold** | Scrams above **50 %** reactor power (`ADR 0022`). | Matches Westinghouse units with permissive **`P-9` (50 %)**; units without `P-9` trip the reactor on turbine trip above **`P-7` (10 %)** (`§12.2.3.16`, `§12.2.4.2`). | Matches `P-9` variant |
