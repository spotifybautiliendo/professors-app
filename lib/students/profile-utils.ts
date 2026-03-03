import type { StudentStatus, StudentLevel } from "@/lib/types/student"

const NORMALIZED_TRUE_VALUES = new Set(["si", "s", "yes", "y", "true", "1", "ok"])

export function normalizeText(value: unknown): string {
  if (value === null || value === undefined) return ""
  return String(value).trim()
}

export function normalizeHeader(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
}

export function findValueByAliases(
  row: Record<string, unknown>,
  aliases: readonly string[]
): string {
  const aliasSet = new Set(aliases.map((alias) => normalizeHeader(alias)))

  for (const [key, value] of Object.entries(row)) {
    const normalizedKey = normalizeHeader(key)
    if (!aliasSet.has(normalizedKey)) continue
    return normalizeText(value)
  }

  return ""
}

export function toNullableText(value: unknown): string | null {
  const trimmed = normalizeText(value)
  return trimmed.length > 0 ? trimmed : null
}

export function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null
  }
  const normalized = normalizeText(value).replace(",", ".")
  if (!normalized) return null
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : null
}

function fromExcelSerialToIso(serial: number): string | null {
  if (!Number.isFinite(serial) || serial <= 0) return null
  const utcDays = Math.floor(serial)
  const excelEpoch = Date.UTC(1899, 11, 30)
  const date = new Date(excelEpoch + utcDays * 24 * 60 * 60 * 1000)
  if (Number.isNaN(date.getTime())) return null
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, "0")
  const day = String(date.getUTCDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export function parseDateToIso(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null
  if (typeof value === "number") {
    return fromExcelSerialToIso(value)
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, "0")}-${String(
      value.getUTCDate()
    ).padStart(2, "0")}`
  }

  const trimmed = normalizeText(value)
  if (!trimmed || trimmed === "0") return null
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    return fromExcelSerialToIso(Number(trimmed))
  }

  const parts = trimmed.split(/[-/.]/).map((p) => p.trim())
  if (parts.length !== 3) return null

  let rawDay: number
  let rawMonth: number
  let rawYear: number

  if (parts[0].length === 4) {
    rawYear = Number(parts[0])
    rawMonth = Number(parts[1])
    rawDay = Number(parts[2])
  } else {
    rawDay = Number(parts[0])
    rawMonth = Number(parts[1])
    rawYear = Number(parts[2])
  }

  if (!Number.isFinite(rawDay) || !Number.isFinite(rawMonth) || !Number.isFinite(rawYear)) {
    return null
  }

  if (rawYear < 100) {
    rawYear += rawYear > 30 ? 1900 : 2000
  }

  const date = new Date(Date.UTC(rawYear, rawMonth - 1, rawDay))
  if (
    date.getUTCFullYear() !== rawYear ||
    date.getUTCMonth() !== rawMonth - 1 ||
    date.getUTCDate() !== rawDay
  ) {
    return null
  }

  return `${rawYear.toString().padStart(4, "0")}-${rawMonth
    .toString()
    .padStart(2, "0")}-${rawDay.toString().padStart(2, "0")}`
}

export function parseBoolean(value: unknown): boolean {
  if (value === null || value === undefined || value === "") return false
  return NORMALIZED_TRUE_VALUES.has(normalizeHeader(normalizeText(value)))
}

export function parseStudentStatus(value: unknown): StudentStatus {
  const normalized = normalizeHeader(normalizeText(value))
  if (!normalized) return "active"
  if (normalized.includes("baja") || normalized.includes("inactivo")) return "inactive"
  if (normalized.includes("paus")) return "paused"
  return "active"
}

export function parseStudentLevel(value: unknown): StudentLevel {
  const upper = normalizeText(value).toUpperCase()
  if (upper === "A1" || upper === "A2" || upper === "A3" || upper === "B" || upper === "C") {
    return upper
  }
  return null
}

export function hasRiskFromText(value: string): boolean {
  const normalized = normalizeHeader(value)
  if (!normalized) return false
  if (normalized === "no" || normalized === "no refiere" || normalized === "bajo riesgo") {
    return false
  }
  return true
}

export function inferLesionTags(text: string): string[] {
  const lower = text.toLowerCase()
  if (!lower) return []

  const tags: string[] = []
  if (
    lower.includes("rodilla") ||
    lower.includes("rotula") ||
    lower.includes("menisco") ||
    lower.includes("lca") ||
    lower.includes("ligamento cruzado") ||
    lower.includes("condromalacia")
  ) {
    tags.push("rodilla")
  }
  if (
    lower.includes("lumbar") ||
    lower.includes("hernia") ||
    lower.includes("espalda") ||
    lower.includes("protusi")
  ) {
    tags.push("lumbar")
  }
  if (lower.includes("tobillo") || lower.includes("esguince")) {
    tags.push("tobillo")
  }
  if (lower.includes("fascitis") || lower.includes("plantar") || lower.includes("metatars")) {
    tags.push("pie-plantar")
  }
  if (lower.includes("hombro")) {
    tags.push("hombro")
  }
  if (lower.includes("pubalgia") || lower.includes("inguinal")) {
    tags.push("cadera-pubis")
  }
  if (
    lower.includes("tibia") ||
    lower.includes("gemelo") ||
    lower.includes("soleo") ||
    lower.includes("pata de ganso")
  ) {
    tags.push("pierna")
  }
  return tags
}

export function inferInjuryActive(text: string): boolean {
  const lower = text.toLowerCase()
  if (!lower) return false
  if (
    lower.includes("rehabilito") ||
    lower.includes("superada") ||
    lower.includes("no actualmente")
  ) {
    return false
  }
  return true
}

export function normalizeForMatching(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
}

export function normalizePhone(value: string): string {
  return value.replace(/[^\d]+/g, "")
}

export function normalizeDni(value: string): string {
  return value.replace(/[^\d]+/g, "")
}
