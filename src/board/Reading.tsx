/**
 * A named value with its unit, as part of a description list, with its gauge scale if it has one.
 */
import type { ReactNode } from "react"

type Props = { name: string; value: string; unit: string; children?: ReactNode }

export function Reading({ name, value, unit, children }: Props) {
  return (
    <>
      <dt>{name}</dt>
      <dd aria-label={name}>
        {value} {unit}
        {children}
      </dd>
    </>
  )
}
