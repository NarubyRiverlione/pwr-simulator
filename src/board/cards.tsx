/**
 * The reference cards of the board. Their figures are fixed text from docs/plant/startup-rate.md and
 * docs/plant/boron-dosing.md: the board calculates no physics (ADR 0001).
 */
import type { ReactNode } from "react"
import { CardTable } from "./CardTable.tsx"

export type CardId = "startup-rate" | "boron-dosing"

type Card = { title: string; name: string; content: ReactNode }

const STARTUP_RATE = (
  <>
    <CardTable
      head={["Startup rate", "Period", "Reactivity", "Use"]}
      rows={[
        ["0.3 decades/min", "about 87 s", "about +75 pcm", "comfortable"],
        ["0.5 decades/min", "about 52 s", "about +110 pcm", "typical upper target"],
        ["1 decade/min", "about 26 s", "about +175 pcm", "common hard limit"],
      ]}
    />
    <p>For a normal startup, aim for about +50 to +100 pcm.</p>
    <p>A period below 30 s blocks rod withdrawal and below 15 s scrams the reactor.</p>
    <p>Block "source range high" above 1 × 10⁻⁴ % power (10 000 counts/s). It scrams at 100 000 counts/s.</p>
  </>
)

const BORON_DOSING = (
  <>
    <p>Near 825 ppm with the plant hot.</p>
    <CardTable
      head={["To change by 1 ppm", "Add", "Time"]}
      rows={[
        ["Up (borate)", "about 33 L of boric acid", "about 17 s"],
        ["Down (dilute)", "about 245 L of water", "about 48 s"],
      ]}
    />
    <CardTable
      caption="Switch positions"
      head={["Position", "Dilute (water)", "Borate (boric acid)", "Change", "Use"]}
      rows={[
        ["1", "100 L, 20 s", "15 L, 8 s", "about 0.4 ppm", "fine trim"],
        ["2", "250 L, 50 s", "30 L, 16 s", "about 1 ppm", "normal trim"],
        ["3", "1,000 L, 3 min", "150 L, 1.3 min", "about 4 to 5 ppm", "adjustment"],
        ["4", "5,000 L, 17 min", "750 L, 7 min", "about 20 ppm", "power change"],
        ["5", "25,000 L, 83 min", "3,500 L, 31 min", "about 100 ppm", "startup or shutdown"],
      ]}
    />
    <p>Each ppm is worth about 12 pcm.</p>
  </>
)

export const CARDS: Readonly<Record<CardId, Card>> = {
  "startup-rate": { title: "Startup rate", name: "Reference card: startup rate", content: STARTUP_RATE },
  "boron-dosing": { title: "Boron dosing", name: "Reference card: boron dosing", content: BORON_DOSING },
}
