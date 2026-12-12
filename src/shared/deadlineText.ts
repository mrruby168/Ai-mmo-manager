/**
 * Phân tích ngày/mốc từ văn bản tự do — tách từ `newsView.ts` ở v0.2.0 (P4)
 * để Chat "Check deadline" (P7) dùng lại khi quét ghi chú/bước của dự án.
 */

export type DeadlineMilestoneKind = 'end' | 'snapshot' | 'claim' | 'whitelist' | 'tge' | 'listing' | 'other'

const MILESTONE_ORDER: Record<DeadlineMilestoneKind, number> = {
  end: 0,
  snapshot: 1,
  claim: 2,
  whitelist: 3,
  tge: 4,
  listing: 5,
  other: 6
}

const MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12
}

export interface Milestone {
  kind: DeadlineMilestoneKind
  /** yyyy-mm-dd, or null when only the milestone name is known. */
  date: string | null
}

export function formatDmy(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date.trim())
  if (!match) {
    return date
  }
  return `${match[3]}/${match[2]}/${match[1]}`
}

function toDateOnly(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null
  }
  const candidate = new Date(Date.UTC(year, month - 1, day))
  if (
    candidate.getUTCFullYear() !== year ||
    candidate.getUTCMonth() !== month - 1 ||
    candidate.getUTCDate() !== day
  ) {
    return null
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

interface DateHit {
  index: number
  date: string
}

function findDate(text: string, defaultYear: number): DateHit | null {
  const hits: DateHit[] = []

  const iso = /(\d{4})-(\d{2})-(\d{2})/g
  for (const match of text.matchAll(iso)) {
    const date = toDateOnly(Number(match[1]), Number(match[2]), Number(match[3]))
    if (date) {
      hits.push({ index: match.index ?? 0, date })
    }
  }

  const slash = /(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/g
  for (const match of text.matchAll(slash)) {
    const rawYear = match[3]
    const year = rawYear ? (rawYear.length === 2 ? 2000 + Number(rawYear) : Number(rawYear)) : defaultYear
    const date = toDateOnly(year, Number(match[2]), Number(match[1]))
    if (date) {
      hits.push({ index: match.index ?? 0, date })
    }
  }

  const english = /\b([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b/g
  for (const match of text.matchAll(english)) {
    const month = MONTHS[match[1].toLowerCase()]
    if (month) {
      const date = toDateOnly(defaultYear, month, Number(match[2]))
      if (date) {
        hits.push({ index: match.index ?? 0, date })
      }
    }
  }

  const vietnamese = /(\d{1,2})\s*(?:tháng|thg\.?)\s*(\d{1,2})/gi
  for (const match of text.matchAll(vietnamese)) {
    const date = toDateOnly(defaultYear, Number(match[2]), Number(match[1]))
    if (date) {
      hits.push({ index: match.index ?? 0, date })
    }
  }

  return hits.sort((left, right) => left.index - right.index)[0] ?? null
}

interface KindHit {
  index: number
  kind: DeadlineMilestoneKind
}

function findKind(text: string): KindHit | null {
  const patterns: Array<{ kind: DeadlineMilestoneKind; pattern: RegExp }> = [
    { kind: 'end', pattern: /\bends?\b|\bending\b|kết\s*thúc/giu },
    { kind: 'snapshot', pattern: /\bsnapshot\b/gi },
    { kind: 'claim', pattern: /\bclaims?\b|\bclaiming\b/gi },
    { kind: 'whitelist', pattern: /\bwhitelist\b|\bWL\b/gi },
    { kind: 'tge', pattern: /\bTGE\b/g },
    { kind: 'listing', pattern: /\blisting\b/gi }
  ]

  const hits: KindHit[] = []
  for (const { kind, pattern } of patterns) {
    const match = pattern.exec(text)
    if (match) {
      hits.push({ index: match.index, kind })
    }
  }

  return (
    hits.sort((left, right) => left.index - right.index || MILESTONE_ORDER[left.kind] - MILESTONE_ORDER[right.kind])[0] ??
    null
  )
}

/** Ngày đầu tiên tìm được trong văn bản (yyyy-mm-dd), hoặc null. */
export function findDateInText(text: string, defaultYear: number = new Date().getFullYear()): string | null {
  return findDate(text, defaultYear)?.date ?? null
}

/** Bắt mốc + ngày từ một câu văn bản tự do. */
export function extractMilestoneFromText(text: string, defaultYear: number = new Date().getFullYear()): Milestone | null {
  const kind = findKind(text)
  if (!kind) {
    return null
  }
  const date = findDate(text, defaultYear)
  return { kind: kind.kind, date: date ? date.date : null }
}

const MONTH_NAMES = [
  '',
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december'
]

const MONTH_ABBREVIATIONS: Record<number, string[]> = {
  1: ['jan'],
  2: ['feb'],
  3: ['mar'],
  4: ['apr'],
  5: ['may'],
  6: ['jun'],
  7: ['jul'],
  8: ['aug'],
  9: ['sep', 'sept'],
  10: ['oct'],
  11: ['nov'],
  12: ['dec']
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Có ngày `yyyy-mm-dd` xuất hiện dưới một trong các dạng người viết thường dùng. */
export function textContainsDate(text: string, date: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!match) {
    return false
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const haystack = text.toLowerCase()

  if (haystack.includes(date)) {
    return true
  }

  const slash = new RegExp(`(^|[^\\d])0?${day}/0?${month}(?:/(?:20)?${String(year).slice(2)}|/${year})?(?!\\d)`)
  if (slash.test(haystack)) {
    return true
  }

  const vietnamese = new RegExp(`(^|[^\\d])0?${day}\\s*(?:tháng|thg\\.?)\\s*0?${month}(?!\\d)`)
  if (vietnamese.test(haystack)) {
    return true
  }

  const monthWords = [MONTH_NAMES[month], ...(MONTH_ABBREVIATIONS[month] ?? [])].filter(Boolean)
  for (const word of monthWords) {
    const english = new RegExp(`\\b${escapeRegExp(word)}\\.?\\s+0?${day}(?:st|nd|rd|th)?\\b`)
    if (english.test(haystack)) {
      return true
    }
  }

  return false
}

const MILESTONE_KEYWORDS: Record<DeadlineMilestoneKind, RegExp> = {
  end: /\bends?\b|\bending\b|kết\s*thúc/iu,
  snapshot: /\bsnapshot\b/iu,
  claim: /\bclaims?\b|\bclaiming\b/iu,
  whitelist: /\bwhitelist\b|\bWL\b/u,
  tge: /\bTGE\b/u,
  listing: /\blisting\b/iu,
  other: /./
}

/**
 * Trang nguồn phải nhắc đúng loại mốc và đúng ngày thì mới giữ `verified`.
 * `date` null thì chỉ cần từ khóa; `kind` null thì chỉ cần ngày.
 */
export function mentionsMilestone(text: string, kind: DeadlineMilestoneKind | null, date: string | null): boolean {
  if (!kind && !date) {
    return true
  }
  if (kind && !MILESTONE_KEYWORDS[kind].test(text)) {
    return false
  }
  if (date && !textContainsDate(text, date)) {
    return false
  }
  return true
}
