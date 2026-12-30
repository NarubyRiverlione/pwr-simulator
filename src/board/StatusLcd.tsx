/**
 * The status LCD on every page: why something is blocked or was refused. Blank when there is nothing to report.
 * A message is an element of its own, so that the style sheet can put them in rows and columns.
 */
export function StatusLcd({ status }: { status: readonly string[] }) {
  return (
    <output aria-label="Status" className="lcd status-lcd">
      {status.map((message) => (
        <span key={message}>{message}</span>
      ))}
    </output>
  )
}
