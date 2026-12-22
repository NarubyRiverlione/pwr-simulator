import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import App from "./App.tsx"

describe("App", () => {
  it("opens on the board at plant time zero", () => {
    render(<App />)
    expect(screen.getByText("Plant time: 0.0 s")).toBeTruthy()
  })
})
