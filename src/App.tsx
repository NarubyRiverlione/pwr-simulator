import { Board } from "./board/Board.tsx"
import type { Draw } from "./drawStart.ts"
import { useSimulation } from "./useSimulation.ts"

export default function App({ draw }: { draw?: Draw }) {
  const { snapshot, send } = useSimulation(draw)
  return <Board snapshot={snapshot} send={send} />
}
