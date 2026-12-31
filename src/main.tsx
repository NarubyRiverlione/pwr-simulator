import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import App from "./App.tsx"
import { startStatistics } from "./statistics.ts"

const rootElement = document.getElementById("root")
if (!rootElement) throw new Error("Root element not found")
createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
startStatistics(window.location.hostname)
