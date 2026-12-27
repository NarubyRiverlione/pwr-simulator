/**
 * The event log of the values set with a knob (ADR 0013): one entry for a value set at once, and one for a held turn,
 * with the value where it ended, when the knob is released.
 */
type Turned = { readonly value: () => number; readonly from: number; readonly text: () => string }

export function createKnobLog(record: (text: string) => void) {
  let turned: Turned | null = null
  const release = () => {
    if (turned !== null && turned.value() !== turned.from) record(turned.text())
    turned = null
  }
  return {
    release,
    change: (value: () => number, text: () => string, apply: () => void, held: boolean) => {
      // The turn of another value ends here
      if (!held || turned?.value !== value) release()
      turned ??= { value, from: value(), text }
      apply()
      if (!held) release()
    },
  }
}
