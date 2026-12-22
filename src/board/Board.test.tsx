import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { Board } from "./Board.tsx"

describe("Board", () => {
  it("shows the plant time of the snapshot", () => {
    render(<Board snapshot={{ plantTime: 12.3 }} />)
    expect(screen.getByText("Plant time: 12.3 s")).toBeTruthy()
  })
})
