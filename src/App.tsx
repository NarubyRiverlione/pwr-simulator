import { useState } from "react"
import { Board } from "./board/Board.tsx"
import { createEngine } from "./engine/index.ts"

export default function App() {
  const [engine] = useState(createEngine)
  return <Board snapshot={engine.snapshot()} />
}
