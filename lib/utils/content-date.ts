const contentDateFormatter = new Intl.DateTimeFormat("ar-EG", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Africa/Cairo",
})

export function formatContentDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "" : contentDateFormatter.format(date)
}
