/**
 * The privacy notice as a full page, opened from the landing page only (#205). It tells what src/statistics.ts collects:
 * change both together. Its statements follow the privacy policy, the data processing addendum and the metric
 * definitions of Umami, as read on 2026-12-31.
 */
import { useEffect } from "react"
import { HEARTBEAT_MINUTES } from "../statistics.ts"
import "./board.css"

const CONTACT = "pwr-sim@naruby.link"

export function PrivacyPage({ onBack }: { onBack: () => void }) {
  // The landing page may have been scrolled, in a low window
  useEffect(() => {
    document.getElementById("privacy")?.scrollIntoView()
  }, [])
  return (
    <main className="privacy" id="privacy">
      <button type="button" className="game" onClick={onBack}>
        Back
      </button>
      <article className="plate">
        <h1>Privacy</h1>
        <p>
          This site counts visits with Umami, to see how many people use the simulator and for how long. While
          the simulator is open and visible, it sends a short signal every {HEARTBEAT_MINUTES} minutes. If the
          simulator fails, a technical error report is sent.
        </p>
        <p>
          Umami receives the page address, the page you came from, your language, screen size, browser,
          operating system and type of device. There are no cookies, nothing is stored on your device, and you
          are not followed to other sites.
        </p>
        <p>
          Your IP address is used to count visits and to estimate your location, down to the city. It is not
          kept in the statistics, but Umami and its hosting providers may log it to run and secure their
          service.
        </p>
        <p>
          The statistics are held by Umami in the EU, for 6 months. Umami is a company in the United States;
          where data goes there, the standard contractual clauses of the EU apply. The legal basis is
          legitimate interest: knowing whether the simulator is used and works.
        </p>
        <p>
          To opt out, turn on “Do Not Track” if your browser has it, or block cloud.umami.is with a content
          blocker. The simulator works the same without it.
        </p>
        <p>
          Questions, objections or requests about your data: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>. You
          can also complain to your data protection authority.
        </p>
      </article>
    </main>
  )
}
