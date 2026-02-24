import { NextResponse } from "next/server"
import * as XLSX from "xlsx"
import { createClient } from "@/lib/supabase/server"
import {
  findValueByAliases,
  hasRiskFromText,
  inferInjuryActive,
  inferLesionTags,
  normalizeDni,
  normalizeForMatching,
  normalizePhone,
  parseBoolean,
  parseDateToIso,
  parseStudentLevel,
  parseStudentStatus,
  toNullableNumber,
  toNullableText,
} from "@/lib/students/profile-utils"
import type { StudentStatus } from "@/lib/types/student"

export const runtime = "nodejs"

type ImportSummary = {
  total_rows: number
  created_count: number
  updated_count: number
  error_count: number
}

type MappedRow = {
  fullName: string
  email: string | null
  phone: string | null
  status: StudentStatus
  dni: string | null
  birthDate: string | null
  recordedAge: number | null
  emergencyContactName: string | null
  emergencyContactPhone: string | null
  level: "A1" | "A2" | "A3" | "B" | "C" | null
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

const COLUMN_ALIASES = {
  fullName: ["nombre_completo", "nombre completo", "alumno", "nombre", "apellido y nombre"],
  email: ["email", "correo", "mail"],
  phone: ["telefono", "telefono principal", "celular", "tel"],
  status: ["estado", "estado_alumno", "status"],
  dni: ["dni", "documento", "nro documento", "numero documento"],
  birthDate: ["fecha_nacimiento", "fecha nacimiento", "nacimiento", "f_nac"],
  recordedAge: ["edad_registrada", "edad", "age"],
  emergencyContactName: [
    "contacto_emergencia_nombre",
    "contacto emergencia nombre",
    "contacto emergencia",
  ],
  emergencyContactPhone: [
    "contacto_emergencia_tel",
    "contacto emergencia tel",
    "telefono emergencia",
  ],
  level: ["nivel_exigencia", "nivel", "nivel_sugerido"],
  riskFactors: ["factores_riesgo", "factores de riesgo", "riesgo", "riesgos"],
  ergometryDate: ["ergometria_fecha", "ergometria", "fecha ergometria"],
  fp: ["fp", "f p"],
  parq: ["parq", "par-q", "par q"],
  cc: ["cc"],
  injuries: ["lesiones", "lesion", "lesiones_texto"],
} as const

async function ensureProfessorExists(
  userId: string,
  email: string,
  supabase: Awaited<ReturnType<typeof createClient>>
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

function mapRow(row: Record<string, unknown>): MappedRow {
  const fullName = findValueByAliases(row, COLUMN_ALIASES.fullName)
  const email = toNullableText(findValueByAliases(row, COLUMN_ALIASES.email))
  const phoneValue =
    toNullableText(findValueByAliases(row, COLUMN_ALIASES.phone)) ??
    toNullableText(findValueByAliases(row, COLUMN_ALIASES.emergencyContactPhone))
  const phone = phoneValue ? normalizePhone(phoneValue) : null
  const status = parseStudentStatus(findValueByAliases(row, COLUMN_ALIASES.status))
  const dniValue = toNullableText(findValueByAliases(row, COLUMN_ALIASES.dni))
  const dni = dniValue ? normalizeDni(dniValue) : null
  const birthDate = parseDateToIso(findValueByAliases(row, COLUMN_ALIASES.birthDate))
  const recordedAge = toNullableNumber(findValueByAliases(row, COLUMN_ALIASES.recordedAge))
  const emergencyContactName = toNullableText(
    findValueByAliases(row, COLUMN_ALIASES.emergencyContactName)
  )
  const emergencyContactPhoneValue = toNullableText(
    findValueByAliases(row, COLUMN_ALIASES.emergencyContactPhone)
  )
  const emergencyContactPhone = emergencyContactPhoneValue
    ? normalizePhone(emergencyContactPhoneValue)
    : null
  const level = parseStudentLevel(findValueByAliases(row, COLUMN_ALIASES.level))
  const riskFactors = toNullableText(findValueByAliases(row, COLUMN_ALIASES.riskFactors))
  const hasRisk = hasRiskFromText(riskFactors ?? "")
  const ergometryDate = parseDateToIso(findValueByAliases(row, COLUMN_ALIASES.ergometryDate))
  const fpCompleted = parseBoolean(findValueByAliases(row, COLUMN_ALIASES.fp))
  const parqCompleted = parseBoolean(findValueByAliases(row, COLUMN_ALIASES.parq))
  const ccCompleted = parseBoolean(findValueByAliases(row, COLUMN_ALIASES.cc))
  const injuriesText = toNullableText(findValueByAliases(row, COLUMN_ALIASES.injuries))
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

function buildNamePhoneKey(name: string, phone: string | null): string | null {
  if (!name || !phone) return null
  return `${normalizeForMatching(name)}|${normalizePhone(phone)}`
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user || !user.email) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 })
  }

  try {
    const formData = await request.formData()
    const file = formData.get("file")
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Archivo no valido" }, { status: 400 })
    }

    const buffer = await file.arrayBuffer()
    const workbook = XLSX.read(buffer, { type: "array" })
    const firstSheetName = workbook.SheetNames[0]
    if (!firstSheetName) {
      return NextResponse.json({ error: "El Excel no tiene hojas" }, { status: 400 })
    }

    const worksheet = workbook.Sheets[firstSheetName]
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
      defval: "",
    })

    if (rows.length === 0) {
      return NextResponse.json({ error: "El Excel no contiene filas" }, { status: 400 })
    }

    await ensureProfessorExists(user.id, user.email, supabase)

    const { data: existingStudents, error: studentsError } = await supabase
      .from("students")
      .select("id, full_name, email, phone")
      .eq("professor_id", user.id)

    if (studentsError) {
      throw new Error(`Error obteniendo alumnos existentes: ${studentsError.message}`)
    }

    const studentIds = (existingStudents ?? []).map((student) => student.id)
    let existingProfiles: Array<{ student_id: string; dni: string | null }> = []
    if (studentIds.length > 0) {
      const { data, error } = await supabase
        .from("student_profiles")
        .select("student_id, dni")
        .eq("professor_id", user.id)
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

    const summary: ImportSummary = {
      total_rows: rows.length,
      created_count: 0,
      updated_count: 0,
      error_count: 0,
    }

    for (const row of rows) {
      try {
        const mapped = mapRow(row)
        if (!mapped.fullName) {
          summary.error_count += 1
          continue
        }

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
            .eq("professor_id", user.id)

          if (error) {
            throw new Error(error.message)
          }
          summary.updated_count += 1
        } else {
          const { data, error } = await supabase
            .from("students")
            .insert({
              professor_id: user.id,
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
            professor_id: user.id,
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
      } catch {
        summary.error_count += 1
      }
    }

    await supabase.from("import_runs").insert({
      professor_id: user.id,
      source_filename: file.name,
      total_rows: summary.total_rows,
      created_count: summary.created_count,
      updated_count: summary.updated_count,
      error_count: summary.error_count,
      status: "success",
    })

    return NextResponse.json({ summary })
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Error inesperado al importar",
      },
      { status: 500 }
    )
  }
}
