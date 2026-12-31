/**
 * Visitor statistics with Umami (#205): visits, a heartbeat and uncaught errors, on the live site only. On any other
 * host, such as localhost, itch.io or a copy of the site, nothing is requested from Umami. Nothing is stored on the device.
 * The simulator is a single page, and Umami measures a visit from its first event to its last, so that without the
 * heartbeat every visit would last 0 seconds. What is collected is told in src/board/PrivacyPage.tsx: change both together.
 */
const LIVE_HOST = "pwr-sim.naruby.link"
const SCRIPT_URL = "https://cloud.umami.is/script.js"
// Public: the browser of every visitor sends it
const WEBSITE_ID = "dbe77f5a-01e8-4699-b62c-70d0bac57056"
// Real time, whatever the speed of the plant
export const HEARTBEAT_MINUTES = 5

// Umami is missing when its script is blocked or still loading
type CountedWindow = Window & { umami?: { track: (event: string) => Promise<void> } }

function heartbeat(): void {
  const { umami }: CountedWindow = window
  if (document.visibilityState === "visible") void umami?.track("heartbeat")
}

export function startStatistics(host: string): void {
  if (host !== LIVE_HOST) return
  const script = document.createElement("script")
  script.src = SCRIPT_URL
  Object.assign(script.dataset, {
    websiteId: WEBSITE_ID,
    doNotTrack: "true",
    errors: "true",
    release: __BUILD__,
  })
  document.head.append(script)
  window.setInterval(heartbeat, HEARTBEAT_MINUTES * 60_000)
}
