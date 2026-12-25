/**
 * A rotary switch with a fixed amount at each position. Radio buttons under the marks do the work, so the arrow keys
 * turn it too; the knob only shows the position.
 */
import type { CSSProperties } from "react"

type Props = {
  name: string
  amounts: readonly number[]
  // -1 when the amount is not on the switch
  position: number
  locked: boolean
  onTurn: (position: number) => void
}

// Degrees from straight up to the outer marks
const SWEEP = 80

const turnedTo = (position: number, count: number) =>
  ({ "--angle": `${-SWEEP + (2 * SWEEP * position) / (count - 1)}deg` }) as CSSProperties

export function AmountSwitch({ name, amounts, position, locked, onTurn }: Props) {
  return (
    <fieldset className="amount-switch" disabled={locked}>
      <legend>{name}</legend>
      <div className="dial">
        {amounts.map((amount, index) => (
          <label key={amount} style={turnedTo(index, amounts.length)}>
            <input type="radio" name="amount" checked={index === position} onChange={() => onTurn(index)} />
            {amount}
          </label>
        ))}
        {position >= 0 && <div className="knob" style={turnedTo(position, amounts.length)} />}
      </div>
    </fieldset>
  )
}
