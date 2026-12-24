import { HttpError } from './errors'

export type ReportPeriod = 'harian' | 'mingguan' | 'bulanan'

const wibDateFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export function getWibDateString(date: Date = new Date()): string {
  const parts = wibDateFormatter.formatToParts(date)
  const year = parts.find((p) => p.type === 'year')?.value ?? '1970'
  const month = parts.find((p) => p.type === 'month')?.value ?? '01'
  const day = parts.find((p) => p.type === 'day')?.value ?? '01'
  return `${year}-${month}-${day}`
}

function isValidYmd(ymd: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return false
  const [y, m, d] = ymd.split('-').map(Number)
  const check = new Date(Date.UTC(y, m - 1, d))
  return (
    check.getUTCFullYear() === y &&
    check.getUTCMonth() === m - 1 &&
    check.getUTCDate() === d
  )
}

function addDaysToYmd(ymd: string, delta: number): string {
  const [y, m, d] = ymd.split('-').map(Number)
  const next = new Date(Date.UTC(y, m - 1, d + delta))
  const ny = next.getUTCFullYear()
  const nm = String(next.getUTCMonth() + 1).padStart(2, '0')
  const nd = String(next.getUTCDate()).padStart(2, '0')
  return `${ny}-${nm}-${nd}`
}

function startOfWibDay(ymd: string): Date {
  return new Date(`${ymd}T00:00:00+07:00`)
}

export function getWibRange(period: ReportPeriod, dateInput?: string): {
  anchorDate: string
  start: Date
  end: Date
} {
  const anchorDate = dateInput ? dateInput.trim() : getWibDateString()
  if (!isValidYmd(anchorDate)) {
    throw new HttpError(400, 'Format tanggal harus YYYY-MM-DD dan valid.')
  }

  if (period === 'harian') {
    return {
      anchorDate,
      start: startOfWibDay(anchorDate),
      end: startOfWibDay(addDaysToYmd(anchorDate, 1)),
    }
  }

  if (period === 'mingguan') {
    const midDay = new Date(`${anchorDate}T12:00:00+07:00`)
    const dow = midDay.getUTCDay()
    const daysFromMonday = (dow + 6) % 7
    const monday = addDaysToYmd(anchorDate, -daysFromMonday)
    return {
      anchorDate,
      start: startOfWibDay(monday),
      end: startOfWibDay(addDaysToYmd(monday, 7)),
    }
  }

  const [y, m] = anchorDate.split('-').map(Number)
  const monthStart = `${y}-${String(m).padStart(2, '0')}-01`
  const nextYear = m === 12 ? y + 1 : y
  const nextMonth = m === 12 ? 1 : m + 1
  const nextMonthStart = `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`
  return {
    anchorDate,
    start: startOfWibDay(monthStart),
    end: startOfWibDay(nextMonthStart),
  }
}