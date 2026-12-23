/**
 * A lamp that shows the state of a piece of equipment in words and light.
 */
export function Lamp({ name, lit, state }: { name: string; lit: boolean; state: [string, string] }) {
  return (
    <span role="status" aria-label={name} className={lit ? "lamp lit" : "lamp"}>
      {state[lit ? 0 : 1]}
    </span>
  )
}
