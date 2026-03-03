import type { StudentStatus, StudentLevel } from "@/lib/types/student"

export type ImportFieldKey =
  | "fullName"
  | "email"
  | "phone"
  | "status"
  | "dni"
  | "birthDate"
  | "recordedAge"
  | "emergencyContactName"
  | "emergencyContactPhone"
  | "level"
  | "riskFactors"
  | "ergometryDate"
  | "fp"
  | "parq"
  | "cc"
  | "injuries"

export type ImportMapping = Partial<Record<ImportFieldKey, string | null>>

export type ImportFieldDefinition = {
  key: ImportFieldKey
  label: string
  required: boolean
  aliases: readonly string[]
}

export type RowValidationIssue = {
  field: ImportFieldKey | "row"
  code: string
  message: string
  value: string | null
}

export type RowValidation = {
  row_index: number
  status: "valid" | "error"
  errors: RowValidationIssue[]
}

export type ImportPreviewField = {
  key: ImportFieldKey
  label: string
  required: boolean
  suggested_header: string | null
}

export type ImportPreviewResult = {
  headers: string[]
  fields: ImportPreviewField[]
  suggested_mapping: ImportMapping
  summary: {
    total_rows: number
    valid_rows: number
    error_rows: number
  }
  row_validations: RowValidation[]
}

export type MappedRow = {
  fullName: string
  email: string | null
  phone: string | null
  status: StudentStatus
  dni: string | null
  birthDate: string | null
  recordedAge: number | null
  emergencyContactName: string | null
  emergencyContactPhone: string | null
  level: StudentLevel
  riskFactors: string | null
  hasRisk: boolean
  ergometryDate: string | null
  fpCompleted: boolean
  parqCompleted: boolean
  ccCompleted: boolean
  injuriesText: string | null
  injuryActive: boolean
  injuryTags: string[] | null
  rawPayload: Record<string, unknown>
}
