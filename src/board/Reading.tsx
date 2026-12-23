/**
 * A named value on an LCD, with its gauge scale if it has one. Readings sit together in a `readings` block.
 */
import type { ReactNode } from "react"

type Props = { name: string; value: string; children?: ReactNode }

export function Reading({ name, value, children }: Props) {
  return (
    <div>
      <div>{name}</div>
      <output aria-label={name} className="lcd">
        {value}
      </output>
      {children}
    </div>
  )
}
