import { Board } from "./board/Board.tsx"
import { useSimulation } from "./useSimulation.ts"

export default function App() {
  const { snapshot, send } = useSimulation()
  return <Board snapshot={snapshot} send={send} />
}
