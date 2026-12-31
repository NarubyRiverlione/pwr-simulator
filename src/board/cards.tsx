/**
 * The reference cards of the board. Their figures are fixed text from the pages of docs/plant/: the
 * board calculates no physics (ADR 0001). Each card belongs to the page that has its button.
 */
import type { ReactNode } from "react"
import { CardTable } from "./CardTable.tsx"
import type { Page } from "./pages.ts"
import { XENON_TABLE } from "./procedure.ts"

export type CardId = "startup-rate" | "boron-dosing" | "bypass-limit" | "scram-limits" | "inverse-m" | "xenon"

type Card = { page: Page; title: string; name: string; content: ReactNode }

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
    <p>
      Block "source range high" above 1.0e-9 A on the intermediate range, 1 × 10⁻⁴ % power (10 000 counts/s).
      It scrams at 100 000 counts/s.
    </p>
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
        ["76.3 bar", "760 kg/s", "51.7 %"],
        ["60 bar", "598 kg/s", "41.0 %"],
        ["40 bar", "398 kg/s", "27.5 %"],
        ["20 bar", "199 kg/s", "13.7 %"],
        ["10 bar", "100 kg/s", "6.8 %"],
      ]}
    />
    <p>
      Room left = bypass limit − (heat to steam generators − heat that the turbine takes). It shrinks when the
      pressure falls, even at constant power. At its limit: fully open (PRESSURE: and above the setpoint).
    </p>
    <p>Low temperature shut-off, coolant below 289.4 °C: the limit is nothing.</p>
    <p>
      With the low temperature override the valve opens a quarter. That takes a quarter of the heat: 6.9 % at
      40 bar.
    </p>
  </>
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
          "above 1.0e-9 A, 1 × 10⁻⁴ % power (10 000 counts/s)",
        ],
        ["Intermediate range high", "2.5e-4 A (25 % power) or more", "until blocked", "above 10 % power"],
        ["Power range high, low setting", "25 % power or more", "until blocked", "above 10 % power"],
        ["Power range high", "109 % power or more", "always", "no"],
        ["Short period", "below 15 s", "always", "no"],
        ["Pressurizer pressure low", "below 129.6 bar", "above 10 % power", "no"],
        ["Pressurizer pressure high", "above 165.5 bar", "always", "no"],
        ["Coolant flow low", "below 90 %", "above 10 % power", "no"],
        ["Margin to boiling low", "below 8 K", "always", "no"],
        ["Overpower delta T", "above 36.8 K", "always", "no"],
        ["Steam generator level low", "below 11.5 %", "always", "no"],
        ["Feedwater below steam flow", "over 756 kg/s short, level below 25.5 %", "always", "no"],
        ["Turbine trip", "above 50 % power", "at a trip", "no"],
      ]}
    />
    <p>A scram block comes off by itself when power falls back to its block point.</p>
    <p>No source shows whether Sizewell B has the scram on feedwater below steam flow.</p>
    <p>Startup scram near: from 50 000 counts/s, 2.0e-4 A (20 % power) and 20 % power, until blocked.</p>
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

const INVERSE_M = (
  <>
    <p>1/M = count rate of the first point ÷ count rate now. At 0 the core is critical.</p>
    <ol>
      <li>Pull the shutdown banks fully out.</li>
      <li>New plot: against rod steps, or against boron.</li>
      <li>Wait for the count rate to settle, then Take point.</li>
      <li>Move the rods or dilute a step, stop, wait, Take point.</li>
      <li>Predicted critical is where the line through the last two points reaches 0.</li>
    </ol>
    <p>Settling takes about 1 minute far from critical and 5 minutes close to it.</p>
    <p>A point taken too early puts critical further away than it is.</p>
    <p>
      The first predictions against rod steps are much too high: the core can go critical far sooner. Take
      smaller steps as you get close.
    </p>
    <p>Above 10 000 counts/s, block "source range high". The plot takes no more points.</p>
  </>
)

const XENON = (
  <>
    {XENON_TABLE.note.map((text) => (
      <p key={text}>{text}</p>
    ))}
    <CardTable head={XENON_TABLE.head} rows={XENON_TABLE.rows} />
  </>
)

export const CARDS: Readonly<Record<CardId, Card>> = {
  "inverse-m": {
    page: "reactor",
    title: "1/M plot",
    name: "Reference card: 1/M plot",
    content: INVERSE_M,
  },
  xenon: {
    page: "reactor",
    title: XENON_TABLE.title,
    name: "Reference card: xenon after a scram",
    content: XENON,
  },
  "scram-limits": {
    page: "reactor",
    title: "Scram and block limits",
    name: "Reference card: scram and block limits",
    content: SCRAM_LIMITS,
  },
  "startup-rate": {
    page: "reactor",
    title: "Startup rate",
    name: "Reference card: startup rate",
    content: STARTUP_RATE,
  },
  "boron-dosing": {
    page: "reactor",
    title: "Boron dosing",
    name: "Reference card: boron dosing",
    content: BORON_DOSING,
  },
  "bypass-limit": {
    page: "steam-generation",
    title: "Bypass limit",
    name: "Reference card: bypass limit",
    content: BYPASS_LIMIT,
  },
}
