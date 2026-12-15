/** Today as `YYYY-MM-DD` in the browser's timezone, for date inputs. */
export function todayInputValue() {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** Parses a decimal typed with either separator; `null` if not a positive number. */
export function parseAmount(text: string) {
  const value = Number(text.trim().replace(',', '.'))
  return Number.isFinite(value) && value > 0 ? value : null
}
