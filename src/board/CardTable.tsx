/**
 * A table on a reference card: the first cell of each row is its heading. One row can be marked to stand out.
 */
type Rows = readonly (readonly string[])[]

export function CardTable({
  caption,
  head,
  rows,
  marked,
}: {
  caption?: string
  head: readonly string[]
  rows: Rows
  // The first cell of that row
  marked?: string
}) {
  return (
    <table>
      {caption && <caption>{caption}</caption>}
      <thead>
        <tr>
          {head.map((text) => (
            <th key={text} scope="col">
              {text}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([first, ...rest]) => (
          <tr key={first} className={first === marked ? "marked" : undefined}>
            <th scope="row">{first}</th>
            {rest.map((text, index) => (
              <td key={head[index + 1]}>{text}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
