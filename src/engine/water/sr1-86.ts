/**
 * Saturated water and steam up to the critical point, from IAPWS SR1-86(1992), "Revised Supplementary Release
 * on Saturation Properties of Ordinary Water Substance", by The International Association for the Properties of
 * Water and Steam (https://iapws.org). Used where IAPWS-IF97 would need its iterative region 3.
 */

// Reference constants, section 2
export const CRITICAL_TEMPERATURE_K = 647.096
export const CRITICAL_PRESSURE_MPA = 22.064
const CRITICAL_DENSITY = 322

// Terms as [coefficient, exponent]
type Series = readonly (readonly [number, number])[]

// Eq. 1, vapor pressure
const A: Series = [
  [-7.85951783, 1],
  [1.84408259, 1.5],
  [-11.7866497, 3],
  [22.6807411, 3.5],
  [-15.9618719, 4],
  [1.80122502, 7.5],
]
// Eq. 2, saturated liquid density
const B: Series = [
  [1.99274064, 1 / 3],
  [1.09965342, 2 / 3],
  [-0.510839303, 5 / 3],
  [-1.75493479, 16 / 3],
  [-45.5170352, 43 / 3],
  [-6.7469445e5, 110 / 3],
]
// Eq. 3, saturated vapor density
const C: Series = [
  [-2.0315024, 2 / 6],
  [-2.6830294, 4 / 6],
  [-5.38626492, 8 / 6],
  [-17.2991605, 18 / 6],
  [-44.7586581, 37 / 6],
  [-63.9201063, 71 / 6],
]

const sum = (series: Series, x: number) => series.reduce((total, [n, e]) => total + n * x ** e, 0)

// Densities in kg/m³, enthalpies in kJ/kg, pressure in MPa; T from 273.16 K to the critical point
export function supplementarySaturation(t: number) {
  const theta = t / CRITICAL_TEMPERATURE_K
  const tau = 1 - theta
  const lnRatio = sum(A, tau) / theta
  const pressure = CRITICAL_PRESSURE_MPA * Math.exp(lnRatio)
  const slope = A.reduce((total, [n, e]) => total + n * e * tau ** (e - 1), 0)
  // dp/dT in MPa/K, from differentiating eq. 1
  const dpdt = -(pressure / t) * (lnRatio + slope)
  const liquidDensity = CRITICAL_DENSITY * (1 + sum(B, tau))
  const steamDensity = CRITICAL_DENSITY * Math.exp(sum(C, tau))
  // Eq. 4, in kJ/kg
  const alpha =
    -1135.905627715 -
    5.65134998e-8 * theta ** -19 +
    2690.66631 * theta +
    127.287297 * theta ** 4.5 -
    135.003439 * theta ** 5 +
    0.981825814 * theta ** 54.5
  // Eq. 6 and 7; MPa divided by kg/m³ is 1000 kJ/kg
  const latent = (density: number) => (1000 * t * dpdt) / density
  return {
    pressure,
    dpdt,
    alpha,
    liquid: { density: liquidDensity, enthalpy: alpha + latent(liquidDensity) },
    steam: { density: steamDensity, enthalpy: alpha + latent(steamDensity) },
  }
}
