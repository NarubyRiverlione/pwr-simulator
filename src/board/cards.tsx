/**
 * The reference cards of the board. Their figures are fixed text from the pages of docs/plant/: the
 * board calculates no physics (ADR 0001). Each card belongs to the pages that have its button.
 */
import type { ReactNode } from "react"
import { CardTable } from "./CardTable.tsx"
import type { Page } from "./pages.ts"

export type CardId = "startup-rate" | "boron-dosing" | "bypass-limit" | "heat-up" | "scram-limits"

type Card = { pages: readonly Page[]; title: string; name: string; content: ReactNode; note?: string }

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

const BYPASS_LIMIT = (
  <>
    <p>
      The most heat the bypass valve can take fully open, in % of full power. It follows the steam pressure:
      at a lower pressure less steam passes through the same opening.
    </p>
    <CardTable
      head={["Steam pressure", "Flow, fully open", "Bypass limit"]}
      rows={[
        ["76.3 bar", "760 kg/s", "44.3 %"],
        ["60 bar", "598 kg/s", "36.0 %"],
        ["40 bar", "398 kg/s", "25.0 %"],
        ["20 bar", "199 kg/s", "13.1 %"],
        ["10 bar", "100 kg/s", "6.8 %"],
      ]}
    />
    <p>
      Room left = bypass limit − heat to steam generators. It shrinks when the pressure falls, even at
      constant power.
    </p>
    <p>Low temperature shut-off, coolant below 289.4 °C: the limit is nothing.</p>
    <p>
      With the low temperature override the valve opens a quarter. That takes a little more than a quarter of
      the heat, as the feedwater is then colder: 6.8 % at 40 bar.
    </p>
  </>
)

const HEAT_UP = (
  <CardTable
    head={["Step", "Do", "Check"]}
    rows={[
      ["1", "Pressure control on", "Pressure at 25 bar or more"],
      ["2", "Start the four coolant pumps", "Coolant flow rises to 100 %"],
      ["3", "Cooling water and vacuum on", "Condenser below 150 mbar"],
      ["4", "Condensate pump, heating on", "Deaerator at 105 °C"],
      ["5", "RHR off", "Coolant average starts to rise"],
      ["6", "Level: start-up feed pump", "Steam generator level 33 %"],
      ["7", "Wait", "Pressure stays at 26 bar up to 177 °C, then rises with the coolant to 155 bar"],
      ["8", "Start-up flow = steam flow", "About 5 kg/s, level steady"],
    ]}
    marked="5"
  />
)

const SCRAM_LIMITS = (
  <>
    <CardTable
      caption="Scrams"
      head={["Scram", "Limit", "Active", "Can be blocked"]}
      rows={[
        [
          "Source range high",
          "100 000 counts/s or more",
          "until blocked",
          "above 1 × 10⁻⁴ % power (10 000 counts/s)",
        ],
        ["Intermediate range high", "25 % power or more", "until blocked", "above 10 % power"],
        ["Power range high, low setting", "25 % power or more", "until blocked", "above 10 % power"],
        ["Power range high", "109 % power or more", "always", "no"],
        ["Short period", "below 15 s", "always", "no"],
        ["Pressurizer pressure low", "below 129.6 bar", "above 10 % power", "no"],
        ["Pressurizer pressure high", "above 165.5 bar", "always", "no"],
        ["Coolant flow low", "below 90 %", "above 10 % power", "no"],
        ["Margin to boiling low", "below 8 K", "always", "no"],
        ["Overpower delta T", "above 35.6 K", "always", "no"],
        ["Steam generator level low", "below 11.5 %", "always", "no"],
      ]}
    />
    <p>A scram block comes off by itself when power falls back to its block point.</p>
    <CardTable
      caption="Withdrawal blocks: rods can still be inserted"
      head={["Block", "Applies to"]}
      rows={[
        ["Reactor period below 30 s", "all rods"],
        ["Average coolant temperature below 288 °C", "all rods"],
        ["Scram not reset", "all rods"],
        ["Shutdown banks not fully out", "control banks"],
      ]}
    />
    <p>Scram reset: only with all rods in and no active scram past its limit.</p>
  </>
)

export const CARDS: Readonly<Record<CardId, Card>> = {
  "heat-up": {
    pages: ["primary", "secondary"],
    title: "Heat-up",
    name: "Reference card: heat-up",
    content: HEAT_UP,
    note: "With RHR on, the plant does not heat up: RHR takes out up to 30 MW, the four pumps add only 14 MW.",
  },
  "scram-limits": {
    pages: ["reactor"],
    title: "Scram and block limits",
    name: "Reference card: scram and block limits",
    content: SCRAM_LIMITS,
  },
  "startup-rate": {
    pages: ["reactor"],
    title: "Startup rate",
    name: "Reference card: startup rate",
    content: STARTUP_RATE,
  },
  "boron-dosing": {
    pages: ["reactor"],
    title: "Boron dosing",
    name: "Reference card: boron dosing",
    content: BORON_DOSING,
  },
  "bypass-limit": {
    pages: ["steam-generation"],
    title: "Bypass limit",
    name: "Reference card: bypass limit",
    content: BYPASS_LIMIT,
  },
}
