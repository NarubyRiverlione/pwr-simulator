/**
 * The horn: a tone for as long as an alarm is new. Where the browser has no audio, the lamps stand alone.
 */
import { useEffect } from "react"

// Hz and loudness of the tone
const PITCH = 660
const VOLUME = 0.08

export function useHorn(sounding: boolean): void {
  useEffect(() => {
    if (!sounding || typeof AudioContext === "undefined") return
    const audio = new AudioContext()
    const tone = audio.createOscillator()
    const gain = audio.createGain()
    tone.type = "square"
    tone.frequency.value = PITCH
    gain.gain.value = VOLUME
    tone.connect(gain).connect(audio.destination)
    tone.start()
    return () => {
      // Closing fails only if the context is already closed
      audio.close().catch(() => undefined)
    }
  }, [sounding])
}
