# Water and steam properties for the engine

Research for [issue 4](https://github.com/NarubyRiverlione/pwr-simulator/issues/4). Bar is absolute.

## Recommendation

1. **Source: IAPWS-IF97** [R1], regions 1 (liquid), 2 (steam) and 4 (saturation line).
2. **Form: the equations themselves, written in TypeScript. No tables.** They are explicit, a call costs about a microsecond, and density, enthalpy and heat capacity come from one function, so they stay consistent with each other.
3. **Saturated liquid and steam above 623.15 K (350 °C, 165.29 bar): IAPWS SR1-86** [R2]. IF97 needs its iterative region 3 there; SR1-86 is a handful of explicit formulas.
4. **Start the saturation data at 20 °C (0.023 bar), not at 1 bar.** At the cold shutdown preset (about 50 °C) the saturation pressure is 0.12 bar.

## What the engine needs from IF97

| Need | Equation in [R1] | Valid for |
| --- | --- | --- |
| Liquid v, h, cp (and u, s, speed of sound) | Region 1, g(p,T), eq. 7, 34 terms | 273.15–623.15 K, saturation pressure to 1000 bar |
| Steam v, h, cp | Region 2, g(p,T), eq. 15–17, 9 + 43 terms | 273.15–623.15 K, 0 to saturation pressure (higher T also) |
| Saturation pressure from T | Region 4, eq. 30 | 273.15–647.096 K |
| Saturation temperature from p | Region 4, eq. 31 | 611 Pa – 220.64 bar |
| T from (p,h) in the liquid | Backward eq. 11 | Region 1, within 25 mK of eq. 7 |

So the whole of the ticket's subcooled range (20–350 °C, up to 175 bar) is region 1. The secondary side is region 4 plus regions 1 and 2 at the saturation pressure.

Density is 1/v. Compressibility and thermal expansion follow from the derivatives of the same region 1 function, if the primary loop model needs them.

### The corner above 165.29 bar

Liquid up to 350 °C is fine at any pressure in range, but the *saturated* state is above 350 °C once the pressure exceeds 165.29 bar: Tsat is 354.67 °C at 175 bar and 356.99 °C at 180 bar (eq. 31). Those states are in region 3, whose equation is f(ρ,T), so density has to be solved for [R1, section 7]. A pressurizer in an overpressure transient goes there.

SR1-86 [R2] gives saturation pressure, ρ′, ρ″, h′ and h″ explicitly in T from the triple point to the critical point. Use `IF97 Tsat(p)` and then:

- T ≤ 623.15 K: regions 1 and 2;
- T > 623.15 K: SR1-86.

Measured step at the join (623.15 K): ρ′ 0.038 %, ρ″ 0.056 %, h′ 0.10 kJ/kg, h″ 0.40 kJ/kg. Against region 3 at 165.3–180 bar, SR1-86 is within 0.04 % (ρ′), 0.08 % (ρ″) and 0.6 kJ/kg (region 3 values from the third-party `iapws` Python package, used as a check only).

Limits:

- SR1-86 gives no cp. Holding the region 1 value at 350 °C (10.1 kJ/kg·K) is a rough stand-in that reads low, because cp keeps rising towards the critical point. A model that works with saturated h′ and h″ needs no cp there. The slope of h′ along the saturation line is not cp.
- *Subcooled* liquid between 350 °C and Tsat (only above 165.29 bar) is also region 3 and is not covered. Loop coolant that hot is already an accident; the damage limit should end the session first, or the engine should clamp.
- *Superheated* steam just above Tsat is not covered there either. Above 165.29 bar, region 2 starts only at the B23 line [R1, eq. 6], about 358.7 °C at 175 bar against a Tsat of 354.67 °C; steam between the two is region 3.
- The join steps (above) are inside the accuracy bar proposed below. Accept them, or blend the two sources over the last few degrees below 350 °C if a step ever shows on screen.
- SR1-86 is older than IF97: its stated uncertainties are those of the 1985 skeleton tables [R2, section 7].

## Accuracy that is enough

IF97's own estimated uncertainties are far tighter than a simulator needs. In the liquid range here: specific volume ±0.003 to ±0.05 %, cp ±0.2 %, rising to ±0.5 % near the hot end, saturation pressure at most ±0.05 % (read from figures 3, 4 and 6 of [R1], whose region boundaries are approximate). Enthalpy uncertainties are in [R3].

What matters for this simulator is coolant density, because it drives the temperature feedback. At 155 bar:

| Coolant T | ρ (kg/m³) | dρ/dT (kg/m³ per K) |
| --- | --- | --- |
| 50 °C | 995 | −0.45 |
| 200 °C | 875 | −1.12 |
| 290 °C | 746 | −1.88 |
| 310 °C | 705 | −2.30 |
| 325 °C | 667 | −2.86 |

A 0.05 % density error is about 0.2 K of coolant temperature at 310 °C. Proposed bar for any approximation: **density within 0.1 %, cp within 1 %, enthalpy within 1 kJ/kg**, and no jumps the operator could see in reactivity or period. This bar is a judgement, not something a source states. Direct IF97 meets it with a wide margin.

## Cost

Measured with a plain `Math.pow` implementation, not optimised, in Node 24 on an Apple M2. Browsers were not measured.

| Call | Time |
| --- | --- |
| Region 1 (v, h, cp) | 0.65 µs |
| Region 2 (v, h, cp) | 0.97 µs |
| Tsat(p) | 0.02 µs |
| SR1-86 (all saturation values) | 0.26 µs |

The time step and the playback speeds are not decided yet ([issue 6](https://github.com/NarubyRiverlione/pwr-simulator/issues/6)). Assuming 50 property calls of 1 µs per step and a 0.1 s step: 100× playback costs about 5 % of one core, 1000× about 50 %. The first is no concern. The second would call for fewer calls per step, a longer step, or the tables below.

## If tables are ever needed

Generate them from the same TypeScript functions at start-up; do not commit numbers. Maximum error of linear interpolation against IF97, sampled at quarter points of each cell:

**Saturation line, 20–350 °C, evenly spaced in temperature**

| Spacing | p | ρ′ | ρ″ | h′ (kJ/kg) | h″ (kJ/kg) |
| --- | --- | --- | --- | --- | --- |
| 1 °C | 0.04 % | 0.002 % | 0.04 % | 0.02 | 0.03 |
| 2 °C | 0.17 % | 0.008 % | 0.15 % | 0.06 | 0.10 |
| 5 °C | 1.0 % | 0.045 % | 0.89 % | 0.35 | 0.61 |

Space it in temperature. A table evenly spaced in pressure from 0.02 bar is useless at the low end: even at 0.1 bar spacing, Tsat is wrong by up to 5.5 K and h′ by 23 kJ/kg near 0.07 bar.

**Liquid, 2-D in (T,p), 20–350 °C, 1–175 bar**

| Spacing | ρ | h (kJ/kg) | cp | Nodes |
| --- | --- | --- | --- | --- |
| 1 °C × 10 bar | 0.04 % | 0.3 | 0.5 % | about 6,300 |
| 2 °C × 10 bar | 0.06 % | 0.4 | 0.7 % | about 3,200 |
| 5 °C × 10 bar | 0.17 % | 1.2 | 1.9 % | about 1,300 |
| 5 °C × 25 bar | 0.35 % | 2.3 | 3.9 % | about 540 |

**Enough: 1 °C for the saturation line** (2 °C misses the 0.1 % density bar on ρ″) **and 2 °C × 10 bar for the liquid.** The worst cells are next to saturation near 349 °C; at 280–330 °C and 151–161 bar the errors are below 0.01 %, 0.06 kJ/kg and 0.06 %.

Two cautions:

- Cells that straddle the saturation line need liquid values on the vapour side. Fill those nodes from region 1's metastable extension, which [R1] calls reasonable *close to* the line; do not fill them with steam values. The figures above were measured this way.
- Linear interpolation makes dρ/dT a staircase: at 155 bar with 2 °C spacing it steps by 1.7 % at 290 °C and 3.5 % at 324 °C.

IAPWS also publishes two fast table methods, TTSE [R4] and the spline-based SBTL [R5]. Both are built for far heavier loads than this and are not worth their complexity here.

## Implementation notes

- Each region has published check values: tables 5, 7, 15, 35 and 36 of [R1] and table 1 of [R2]. Make them the Vitest tests. A scratch implementation reproduced the values of [R1] tables 5, 15, 35 and 36 and of [R2] table 1.
- Copy coefficients from the releases with care: exponents and minus signs are easily lost when extracting text from the PDFs. The check values catch this.
- Units in [R1] are MPa, K and kJ/kg. Convert at one boundary.
- Region 1 is only valid at or above saturation pressure. Guard it, so that boiling in the primary loop is detected rather than silently computed as liquid.
- The backward equation T(p,h) does not invert eq. 7 exactly (up to 25 mK). IAPWS warns that such mismatches can cause convergence problems in non-stationary simulation [R5, section 2]. If enthalpy or internal energy becomes a state variable, use the backward value as a first guess and correct it with one Newton step on eq. 7.
- IAPWS allows publication in whole or in part with attribution [R1, cover page]. Credit IAPWS in the source file.

## Effect on other tickets

- **[Issue 6](https://github.com/NarubyRiverlione/pwr-simulator/issues/6), time step:** property calls are cheap up to about 100× playback; see Cost.
- **[Issue 7](https://github.com/NarubyRiverlione/pwr-simulator/issues/7), loop and steam generator model:**
  - The cold secondary side is below atmospheric pressure (0.12 bar at 50 °C) if it is modelled as pure saturated water and steam. Decide whether that is acceptable or whether there is a pressure floor or gas blanket.
  - Choose the state variables with the note on backward equations in mind.
  - A pressurizer with separate, non-equilibrium water and steam can, above 165.29 bar, need near-saturated superheated steam and subcooled liquid above 350 °C. Neither is covered. Options: treat the pressurizer as saturated up there, clamp, or add region 3 (IAPWS publishes explicit v(p,T) equations for it [R6]).
- **[Issue 8](https://github.com/NarubyRiverlione/pwr-simulator/issues/8), protections and limits:** saturation data from [R2] reaches the critical point (220.64 bar). Subcooled liquid above 350 °C is not covered, so the *loop coolant* temperature limit should end the session at or below that. This does not apply to the pressurizer, which passes 350 °C as soon as it exceeds 165.29 bar.

## Sources

- **[R1]** IAPWS R7-97(2012), [Revised Release on the IAPWS Industrial Formulation 1997 for the Thermodynamic Properties of Water and Steam](https://iapws.org/technical-guidance/release/IF97-Rev)
- **[R2]** IAPWS SR1-86(1992), [Revised Supplementary Release on Saturation Properties of Ordinary Water Substance](https://iapws.org/technical-guidance/release/Supp-sat)
- **[R3]** IAPWS AN1-03, [Advisory Note No. 1, Uncertainties in Enthalpy](https://iapws.org/technical-guidance/release/Advise1)
- **[R4]** IAPWS G6-03, [Guideline on the Tabular Taylor Series Expansion (TTSE) Method](https://iapws.org/technical-guidance/release/TTSE)
- **[R5]** IAPWS G13-15, [Guideline on the Fast Calculation of Steam and Water Properties with the Spline-Based Table Look-Up Method (SBTL)](https://iapws.org/technical-guidance/release/SBTL)
- **[R6]** IAPWS SR5-05(2016), [Revised Supplementary Release on Backward Equations for Specific Volume as a Function of Pressure and Temperature for Region 3](https://iapws.org/technical-guidance/release/Supp-VPT3-2016)

The timings, interpolation errors, join steps and sensitivities are this research's own measurements from a throwaway script (not committed), not figures from IAPWS.
