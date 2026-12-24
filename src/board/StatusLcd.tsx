/**
 * The status LCD on every page: why something is blocked or was refused. Blank when there is nothing to report.
 */
export function StatusLcd({ status }: { status: readonly string[] }) {
  return (
    <output aria-label="Status" className="lcd status-lcd">
      {status.join("\n")}
    </output>
  )
}
