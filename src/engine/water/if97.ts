/**
 * IAPWS-IF97 regions 1 (liquid), 2 (steam) and 4 (saturation line), from IAPWS R7-97(2012), "Revised Release on
 * the IAPWS Industrial Formulation 1997 for the Thermodynamic Properties of Water and Steam", by The
 * International Association for the Properties of Water and Steam (https://iapws.org).
 * Units are those of the release: K, MPa, m³/kg, kJ/kg, kJ/(kg·K). No range checks here; see water.ts.
 */

import { REGION1, REGION2_RESIDUAL } from "./coefficients.ts"

export type Properties = {
  readonly volume: number
  readonly enthalpy: number
  readonly entropy: number
  readonly cp: number
}

// Specific gas constant, eq. 1
const R = 0.461526

// Region 1, eq. 7 with tables 3 and 4
export function region1(t: number, p: number): Properties {
  const a = 7.1 - p / 16.53
  const tau = 1386 / t
  const b = tau - 1.222
  let g = 0
  let gp = 0
  let gt = 0
  let gtt = 0
  for (const [i, j, n] of REGION1) {
    g += n * a ** i * b ** j
    gp -= n * i * a ** (i - 1) * b ** j
    gt += n * a ** i * j * b ** (j - 1)
    gtt += n * a ** i * j * (j - 1) * b ** (j - 2)
  }
  // R·T/p is in kJ/(kg·MPa), a thousandth of m³/kg
  return {
    volume: ((p / 16.53) * gp * R * t) / (p * 1000),
    enthalpy: tau * gt * R * t,
    entropy: (tau * gt - g) * R,
    cp: -(tau ** 2) * gtt * R,
  }
}

// Region 2 ideal-gas part, table 10 as [J, n]
const REGION2_IDEAL: readonly (readonly [j: number, n: number])[] = [
  [0, -0.96927686500217e1],
  [1, 0.10086655968018e2],
  [-5, -0.5608791128302e-2],
  [-4, 0.71452738081455e-1],
  [-3, -0.40710498223928],
  [-2, 0.14240819171444e1],
  [-1, -0.4383951131945e1],
  [2, -0.28408632460772],
  [3, 0.21268463753307e-1],
]

// Region 2, eq. 15 to 17 with tables 12 to 14
export function region2(t: number, p: number): Properties {
  const tau = 540 / t
  const b = tau - 0.5
  let g = Math.log(p)
  let gp = 1 / p
  let gt = 0
  let gtt = 0
  for (const [j, n] of REGION2_IDEAL) {
    g += n * tau ** j
    gt += n * j * tau ** (j - 1)
    gtt += n * j * (j - 1) * tau ** (j - 2)
  }
  for (const [i, j, n] of REGION2_RESIDUAL) {
    g += n * p ** i * b ** j
    gp += n * i * p ** (i - 1) * b ** j
    gt += n * p ** i * j * b ** (j - 1)
    gtt += n * p ** i * j * (j - 1) * b ** (j - 2)
  }
  return {
    volume: (p * gp * R * t) / (p * 1000),
    enthalpy: tau * gt * R * t,
    entropy: (tau * gt - g) * R,
    cp: -(tau ** 2) * gtt * R,
  }
}

// Boundary between regions 2 and 3, eq. 5 with table 1
export function b23Pressure(t: number): number {
  return 0.34805185628969e3 - 0.11671859879975e1 * t + 0.10192970039326e-2 * t ** 2
}

// Table 34
const N1 = 0.11670521452767e4
const N2 = -0.72421316703206e6
const N3 = -0.17073846940092e2
const N4 = 0.1202082470247e5
const N5 = -0.32325550322333e7
const N6 = 0.1491510861353e2
const N7 = -0.48232657361591e4
const N8 = 0.40511340542057e6
const N9 = -0.23855557567849
const N10 = 0.65017534844798e3

// Region 4, eq. 30
export function saturationPressureMPa(t: number): number {
  const theta = t + N9 / (t - N10)
  const a = theta ** 2 + N1 * theta + N2
  const b = N3 * theta ** 2 + N4 * theta + N5
  const c = N6 * theta ** 2 + N7 * theta + N8
  return ((2 * c) / (-b + Math.sqrt(b ** 2 - 4 * a * c))) ** 4
}

// Region 4, eq. 31
export function saturationTemperatureK(p: number): number {
  const beta = p ** 0.25
  const e = beta ** 2 + N3 * beta + N6
  const f = N1 * beta ** 2 + N4 * beta + N7
  const g = N2 * beta ** 2 + N5 * beta + N8
  const d = (2 * g) / (-f - Math.sqrt(f ** 2 - 4 * e * g))
  return (N10 + d - Math.sqrt((N10 + d) ** 2 - 4 * (N9 + N10 * d))) / 2
}
