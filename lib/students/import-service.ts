import * as XLSX from "xlsx"
import type { createClient } from "@/lib/supabase/server"
import {
  hasRiskFromText,
  inferInjuryActive,
  inferLesionTags,
  normalizeDni,
  normalizeForMatching,
  normalizeHeader,
  normalizePhone,
  parseBoolean,
  parseDateToIso,
  parseStudentLevel,
  parseStudentStatus,
  toNullableNumber,
  toNullableText,
} from "@/lib/students/profile-utils"
import type {
  ImportFieldDefinition,
  ImportFieldKey,
  ImportMapping,
  ImportPreviewResult,
  MappedRow,
  RowValidation,
  RowValidationIssue,
} from "@/lib/students/import-types"

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>

type CommitSummary = {
  total_rows: number
  created_count: number
  updated_count: number
  error_count: number
}

type ImportCommitOptions = {
  file: File
  mapping: ImportMapping
  professorId: string
  professorEmail: string
  supabase: SupabaseServerClient
}

type ImportCommitResult = {
  import_run_id: string
  summary: CommitSummary
  row_errors: RowValidation[]
}

const MAX_VALIDATION_ROWS = 500

export const IMPORT_FIELD_DEFINITIONS: readonly ImportFieldDefinition[] = [
  {
    key: "fullName",
    label: "Nombre completo",
    required: true,
    aliases: [
      "nombre_completo",
      "nombre completo",
      "alumno",
      "nombre",
      "apellido y nombre",
      "entrenado",
      "cliente",
      "persona",
    ],
  },
  {
    key: "email",
    label: "Email",
    required: false,
    aliases: ["email", "correo", "mail", "e-mail"],
  },
  {
    key: "phone",
    label: "Telefono",
    required: false,
    aliases: ["telefono", "telefono principal", "celular", "tel", "telefono celular"],
  },
  {
    key: "status",
    label: "Estado",
    required: false,
    aliases: ["estado", "estado_alumno", "status", "situacion"],
  },
  {
    key: "dni",
    label: "DNI",
    required: false,
    aliases: ["dni", "documento", "nro documento", "numero documento", "doc"],
  },
  {
    key: "birthDate",
    label: "Fecha nacimiento",
    required: false,
    aliases: ["fecha_nacimiento", "fecha nacimiento", "nacimiento", "f_nac", "fecha nac"],
  },
  {
    key: "recordedAge",
    label: "Edad",
    required: false,
    aliases: ["edad_registrada", "edad", "age"],
  },
  {
    key: "emergencyContactName",
    label: "Contacto emergencia",
    required: false,
    aliases: [
      "contacto_emergencia_nombre",
      "contacto emergencia nombre",
      "contacto emergencia",
      "contacto",
    ],
  },
  {
    key: "emergencyContactPhone",
    label: "Telefono emergencia",
    required: false,
    aliases: [
      "contacto_emergencia_tel",
      "contacto emergencia tel",
      "telefono emergencia",
      "n de emergencia",
      "nro emergencia",
    ],
  },
  {
    key: "level",
    label: "Nivel",
    required: false,
    aliases: ["nivel_exigencia", "nivel", "nivel_sugerido"],
  },
  {
    key: "riskFactors",
    label: "Factores de riesgo",
    required: false,
    aliases: ["factores_riesgo", "factores de riesgo", "riesgo", "riesgos"],
  },
  {
    key: "ergometryDate",
    label: "Fecha ergometria",
    required: false,
    aliases: ["ergometria_fecha", "ergometria", "fecha ergometria", "ergometria fecha"],
  },
  {
    key: "fp",
    label: "FP",
    required: false,
    aliases: ["fp", "f p"],
  },
  {
    key: "parq",
    label: "PAR-Q",
    required: false,
    aliases: ["parq", "par-q", "par q"],
  },
  {
    key: "cc",
    label: "CC",
    required: false,
    aliases: ["cc"],
  },
  {
    key: "injuries",
    label: "Lesiones",
    required: false,
    aliases: ["lesiones", "lesion", "lesiones_texto"],
  },
]

function parseWorkbook(fileBuffer: ArrayBuffer): Record<string, unknown>[] {
  const workbook = XLSX.read(fileBuffer, { type: "array" })
  const firstSheetName = workbook.SheetNames[0]
  if (!firstSheetName) {
    throw new Error("El Excel no tiene hojas")
  }

  const worksheet = workbook.Sheets[firstSheetName]
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { defval: "" })
  if (rows.length === 0) {
    throw new Error("El Excel no contiene filas")
  }

  return rows
}

function getHeaders(rows: Record<string, unknown>[]): string[] {
  const seen = new Set<string>()
  const headers: string[] = []

  for (const row of rows) {
    for (const header of Object.keys(row)) {
      if (seen.has(header)) continue
      headers.push(header)
      seen.add(header)
    }
  }

  return headers
}

function scoreHeaderMatch(header: string, field: ImportFieldDefinition): number {
  const normalizedHeader = normalizeHeader(header)
  if (!normalizedHeader) return 0

  let best = 0
  for (const alias of field.aliases) {
    const normalizedAlias = normalizeHeader(alias)
    if (!normalizedAlias) continue
    if (normalizedHeader === normalizedAlias) {
      return 1
    }
    if (
      normalizedHeader.includes(normalizedAlias) ||
      normalizedAlias.includes(normalizedHeader)
    ) {
      best = Math.max(best, 0.8)
      continue
    }

    const headerTokens = normalizedHeader.split(" ")
    const aliasTokens = normalizedAlias.split(" ")
    const commonCount = headerTokens.filter((token) => aliasTokens.includes(token)).length
    const ratio = commonCount / Math.max(headerTokens.length, aliasTokens.length)
    best = Math.max(best, ratio * 0.7)
  }

  return best
}

function suggestMapping(headers: string[]): ImportMapping {
  const mapping: ImportMapping = {}
  const usedHeaders = new Set<string>()

  for (const field of IMPORT_FIELD_DEFINITIONS) {
    let bestHeader: string | null = null
    let bestScore = 0

    for (const header of headers) {
      if (usedHeaders.has(header)) continue
      const score = scoreHeaderMatch(header, field)
      if (score > bestScore) {
        bestHeader = header
        bestScore = score
      }
    }

    if (bestHeader && bestScore >= 0.45) {
      mapping[field.key] = bestHeader
      usedHeaders.add(bestHeader)
    } else {
      mapping[field.key] = null
    }
  }

  return mapping
}

function getValueFromRow(
  row: Record<string, unknown>,
  mapping: ImportMapping,
  field: ImportFieldKey
): unknown {
  const mappedHeader = mapping[field]
  if (mappedHeader && mappedHeader in row) return row[mappedHeader]

  const definition = IMPORT_FIELD_DEFINITIONS.find((item) => item.key === field)
  if (!definition) return ""

  const aliasSet = new Set(definition.aliases.map((alias) => normalizeHeader(alias)))
  for (const [header, value] of Object.entries(row)) {
    if (aliasSet.has(normalizeHeader(header))) {
      return value
    }
  }

  return ""
}

function mapRowWithMapping(row: Record<string, unknown>, mapping: ImportMapping): MappedRow {
  const fullName = toNullableText(getValueFromRow(row, mapping, "fullName")) ?? ""
  const email = toNullableText(getValueFromRow(row, mapping, "email"))
  const phoneValue =
    toNullableText(getValueFromRow(row, mapping, "phone")) ??
    toNullableText(getValueFromRow(row, mapping, "emergencyContactPhone"))
  const phone = phoneValue ? normalizePhone(phoneValue) : null
  const status = parseStudentStatus(getValueFromRow(row, mapping, "status"))
  const dniValue = toNullableText(getValueFromRow(row, mapping, "dni"))
  const dni = dniValue ? normalizeDni(dniValue) : null
  const birthDate = parseDateToIso(getValueFromRow(row, mapping, "birthDate"))
  const recordedAge = toNullableNumber(getValueFromRow(row, mapping, "recordedAge"))
  const emergencyContactName = toNullableText(getValueFromRow(row, mapping, "emergencyContactName"))
  const emergencyContactPhoneValue = toNullableText(
    getValueFromRow(row, mapping, "emergencyContactPhone")
  )
  const emergencyContactPhone = emergencyContactPhoneValue
    ? normalizePhone(emergencyContactPhoneValue)
    : null
  const level = parseStudentLevel(getValueFromRow(row, mapping, "level"))
  const riskFactors = toNullableText(getValueFromRow(row, mapping, "riskFactors"))
  const hasRisk = hasRiskFromText(riskFactors ?? "")
  const ergometryDate = parseDateToIso(getValueFromRow(row, mapping, "ergometryDate"))
  const fpCompleted = parseBoolean(getValueFromRow(row, mapping, "fp"))
  const parqCompleted = parseBoolean(getValueFromRow(row, mapping, "parq"))
  const ccCompleted = parseBoolean(getValueFromRow(row, mapping, "cc"))
  const injuriesText = toNullableText(getValueFromRow(row, mapping, "injuries"))
  const injuryActive = inferInjuryActive(injuriesText ?? "")
  const injuryTags = injuriesText ? inferLesionTags(injuriesText) : []

  return {
    fullName,
    email,
    phone,
    status,
    dni,
    birthDate,
    recordedAge,
    emergencyContactName,
    emergencyContactPhone,
    level,
    riskFactors,
    hasRisk,
    ergometryDate,
    fpCompleted,
    parqCompleted,
    ccCompleted,
    injuriesText,
    injuryActive,
    injuryTags: injuryTags.length > 0 ? injuryTags : null,
    rawPayload: row,
  }
}

function validateMappedRow(mapped: MappedRow): RowValidationIssue[] {
  const errors: RowValidationIssue[] = []

  if (!mapped.fullName.trim()) {
    errors.push({
      field: "fullName",
      code: "required_name",
      message: "No se encontro nombre completo para la fila.",
      value: mapped.fullName || null,
    })
  }

  if (mapped.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mapped.email)) {
    errors.push({
      field: "email",
      code: "invalid_email",
      message: "El email no tiene formato valido.",
      value: mapped.email,
    })
  }

  return errors
}

function buildNamePhoneKey(name: string, phone: string | null): string | null {
  if (!name || !phone) return null
  return `${normalizeForMatching(name)}|${normalizePhone(phone)}`
}

async function ensureProfessorExists(
  userId: string,
  email: string,
  supabase: SupabaseServerClient
) {
  const { data: professor } = await supabase
    .from("professors")
    .select("id")
    .eq("id", userId)
    .maybeSingle()

  if (professor) return

  const { error } = await supabase.from("professors").insert({
    id: userId,
    email,
  })

  if (error) {
    throw new Error(`Error creando profesor: ${error.message}`)
  }
}

export async function previewStudentImport(file: File): Promise<ImportPreviewResult> {
  const buffer = await file.arrayBuffer()
  const rows = parseWorkbook(buffer)
  const headers = getHeaders(rows)
  const suggestedMapping = suggestMapping(headers)

  const rowValidations: RowValidation[] = []
  let validCount = 0
  let errorCount = 0

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index]
    const mapped = mapRowWithMapping(row, suggestedMapping)
    const errors = validateMappedRow(mapped)
    const status = errors.length > 0 ? "error" : "valid"

    if (status === "error") {
      errorCount += 1
    } else {
      validCount += 1
    }

    if (rowValidations.length < MAX_VALIDATION_ROWS) {
      rowValidations.push({
        row_index: index + 1,
        status,
        errors,
      })
    }
  }

  return {
    headers,
    fields: IMPORT_FIELD_DEFINITIONS.map((field) => ({
      key: field.key,
      label: field.label,
      required: field.required,
      suggested_header: suggestedMapping[field.key] ?? null,
    })),
    suggested_mapping: suggestedMapping,
    summary: {
      total_rows: rows.length,
      valid_rows: validCount,
      error_rows: errorCount,
    },
    row_validations: rowValidations,
  }
}

export async function commitStudentImport({
  file,
  mapping,
  professorId,
  professorEmail,
  supabase,
}: ImportCommitOptions): Promise<ImportCommitResult> {
  await ensureProfessorExists(professorId, professorEmail, supabase)

  const buffer = await file.arrayBuffer()
  const rows = parseWorkbook(buffer)
  const headers = getHeaders(rows)

  const summary: CommitSummary = {
    total_rows: rows.length,
    created_count: 0,
    updated_count: 0,
    error_count: 0,
  }

  const { data: importRun, error: importRunError } = await supabase
    .from("import_runs")
    .insert({
      professor_id: professorId,
      source_filename: file.name,
      total_rows: rows.length,
      created_count: 0,
      updated_count: 0,
      error_count: 0,
      status: "success",
      phase: "commit",
      warnings_count: 0,
      meta: {
        headers,
        mapping,
      },
      started_at: new Date().toISOString(),
    })
    .select("id")
    .single()

  if (importRunError || !importRun) {
    throw new Error(importRunError?.message ?? "No se pudo iniciar importacion")
  }

  const rowErrors: RowValidation[] = []

  const { data: existingStudents, error: studentsError } = await supabase
    .from("students")
    .select("id, full_name, email, phone")
    .eq("professor_id", professorId)

  if (studentsError) {
    throw new Error(`Error obteniendo alumnos existentes: ${studentsError.message}`)
  }

  const studentIds = (existingStudents ?? []).map((student) => student.id)
  let existingProfiles: Array<{ student_id: string; dni: string | null }> = []
  if (studentIds.length > 0) {
    const { data, error } = await supabase
      .from("student_profiles")
      .select("student_id, dni")
      .eq("professor_id", professorId)
      .in("student_id", studentIds)

    if (error) {
      throw new Error(`Error obteniendo perfiles existentes: ${error.message}`)
    }
    existingProfiles = data ?? []
  }

  const studentIdByEmail = new Map<string, string>()
  const studentIdByNamePhone = new Map<string, string>()
  const studentIdByDni = new Map<string, string>()

  for (const student of existingStudents ?? []) {
    if (student.email) {
      studentIdByEmail.set(student.email.toLowerCase().trim(), student.id)
    }
    const key = buildNamePhoneKey(student.full_name, student.phone)
    if (key) {
      studentIdByNamePhone.set(key, student.id)
    }
  }

  for (const profile of existingProfiles) {
    if (!profile.dni) continue
    studentIdByDni.set(normalizeDni(profile.dni), profile.student_id)
  }

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index]
    const rowIndex = index + 1
    const mapped = mapRowWithMapping(row, mapping)
    const validationErrors = validateMappedRow(mapped)

    if (validationErrors.length > 0) {
      summary.error_count += 1
      rowErrors.push({
        row_index: rowIndex,
        status: "error",
        errors: validationErrors,
      })
      continue
    }

    try {
      let matchedStudentId: string | null = null

      if (mapped.dni) {
        matchedStudentId = studentIdByDni.get(mapped.dni) ?? null
      }
      if (!matchedStudentId && mapped.email) {
        matchedStudentId = studentIdByEmail.get(mapped.email.toLowerCase()) ?? null
      }
      if (!matchedStudentId) {
        const key = buildNamePhoneKey(mapped.fullName, mapped.phone)
        if (key) {
          matchedStudentId = studentIdByNamePhone.get(key) ?? null
        }
      }

      let currentStudentId = matchedStudentId

      if (currentStudentId) {
        const { error } = await supabase
          .from("students")
          .update({
            full_name: mapped.fullName,
            email: mapped.email,
            phone: mapped.phone,
            status: mapped.status,
            updated_at: new Date().toISOString(),
          })
          .eq("id", currentStudentId)
          .eq("professor_id", professorId)

        if (error) {
          throw new Error(error.message)
        }
        summary.updated_count += 1
      } else {
        const { data, error } = await supabase
          .from("students")
          .insert({
            professor_id: professorId,
            full_name: mapped.fullName,
            email: mapped.email,
            phone: mapped.phone,
            status: mapped.status,
          })
          .select("id")
          .single()

        if (error || !data) {
          throw new Error(error?.message ?? "No se pudo crear alumno")
        }
        currentStudentId = data.id
        summary.created_count += 1
      }

      if (!currentStudentId) {
        throw new Error("No se pudo resolver alumno para importar")
      }

      const { error: upsertProfileError } = await supabase.from("student_profiles").upsert(
        {
          student_id: currentStudentId,
          professor_id: professorId,
          dni: mapped.dni,
          birth_date: mapped.birthDate,
          recorded_age: mapped.recordedAge,
          emergency_contact_name: mapped.emergencyContactName,
          emergency_contact_phone: mapped.emergencyContactPhone,
          level: mapped.level,
          risk_factors: mapped.riskFactors,
          has_risk: mapped.hasRisk,
          ergometry_date: mapped.ergometryDate,
          fp_completed: mapped.fpCompleted,
          parq_completed: mapped.parqCompleted,
          cc_completed: mapped.ccCompleted,
          injuries_text: mapped.injuriesText,
          injury_active: mapped.injuryActive,
          injury_tags: mapped.injuryTags,
          source: `excel:${file.name}`,
          raw_payload: mapped.rawPayload,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "student_id" }
      )

      if (upsertProfileError) {
        throw new Error(upsertProfileError.message)
      }

      const key = buildNamePhoneKey(mapped.fullName, mapped.phone)
      if (mapped.dni) {
        studentIdByDni.set(mapped.dni, currentStudentId)
      }
      if (mapped.email) {
        studentIdByEmail.set(mapped.email.toLowerCase(), currentStudentId)
      }
      if (key) {
        studentIdByNamePhone.set(key, currentStudentId)
      }
    } catch (error) {
      summary.error_count += 1
      rowErrors.push({
        row_index: rowIndex,
        status: "error",
        errors: [
          {
            field: "row",
            code: "db_error",
            message: error instanceof Error ? error.message : "Error inesperado al importar fila",
            value: null,
          },
        ],
      })
    }
  }

  if (rowErrors.length > 0) {
    const flatErrors = rowErrors.flatMap((rowError) =>
      rowError.errors.map((issue) => ({
        import_run_id: importRun.id,
        professor_id: professorId,
        row_index: rowError.row_index,
        error_code: issue.code,
        error_message: issue.message,
        raw_row: rows[rowError.row_index - 1] ?? null,
      }))
    )

    if (flatErrors.length > 0) {
      await supabase.from("import_row_errors").insert(flatErrors)
    }
  }

  const finalStatus =
    summary.error_count === summary.total_rows && summary.total_rows > 0 ? "error" : "success"

  await supabase
    .from("import_runs")
    .update({
      created_count: summary.created_count,
      updated_count: summary.updated_count,
      error_count: summary.error_count,
      status: finalStatus,
      phase: "completed",
      finished_at: new Date().toISOString(),
    })
    .eq("id", importRun.id)
    .eq("professor_id", professorId)

  return {
    import_run_id: importRun.id,
    summary,
    row_errors: rowErrors,
  }
}
