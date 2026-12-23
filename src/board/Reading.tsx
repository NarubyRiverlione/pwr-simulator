/**
 * A named value with its unit, as part of a description list.
 */
export function Reading({ name, value, unit }: { name: string; value: string; unit: string }) {
  return (
    <>
      <dt>{name}</dt>
      <dd aria-label={name}>
        {value} {unit}
      </dd>
    </>
  )
}
