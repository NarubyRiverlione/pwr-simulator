/**
 * A rotary switch with two fixed amounts at each position, one per supply: water on the outer ring and boric acid on
 * the inner one, each in its own colour. Radio buttons under the marks do the work, so the arrow keys turn it too; the
 * knob only shows the position.
 */
import type { CSSProperties } from "react"

type Props = {
  // Litres per position, the same number of positions in both
  water: readonly number[]
  acid: readonly number[]
  // -1 when the amount is not on the switch
  position: number
  locked: boolean
  onTurn: (position: number) => void
}

// Degrees from straight up to the outer marks
const SWEEP = 80

const turnedTo = (position: number, count: number) =>
  ({ "--angle": `${-SWEEP + (2 * SWEEP * position) / (count - 1)}deg` }) as CSSProperties

export function AmountSwitch({ water, acid, position, locked, onTurn }: Props) {
  return (
    <fieldset className="amount-switch" disabled={locked}>
      <legend>
        Litres: <span className="water">water</span> / <span className="acid">boric acid</span>
      </legend>
      <div className="dial">
        {water.map((litres, index) => (
          <label key={litres} style={turnedTo(index, water.length)}>
            <input
              type="radio"
              name="amount"
              aria-label={`${litres} L of water, ${acid[index]} L of boric acid`}
              checked={index === position}
              onChange={() => onTurn(index)}
            />
            <span className="water">{litres}</span>
            <span className="acid">{acid[index]}</span>
          </label>
        ))}
        {position >= 0 && <div className="knob" style={turnedTo(position, water.length)} />}
      </div>
    </fieldset>
  )
}
