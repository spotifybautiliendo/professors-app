"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import {
  normalizeDni,
  normalizePhone,
  parseDateToIso,
  parseStudentLevel,
  parseStudentStatus,
  toNullableNumber,
  toNullableText,
} from "@/lib/students/profile-utils"
import type {
  CreateStudentData,
  Student,
  StudentProfileEditableData,
  UpdateStudentData,
} from "@/lib/types/student"

async function ensureProfessorExists(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  email: string
) {
  const { data: professor } = await supabase
    .from("professors")
    .select("id")
    .eq("id", userId)
    .single()

  if (!professor) {
    const { error } = await supabase
      .from("professors")
      .insert({
        id: userId,
        email,
      })

    if (error) {
      console.error("Error creating professor:", error)
      throw new Error("Error al crear perfil de profesor")
    }
  }
}

function normalizeStudentWithProfile(
  student: Student & { profile?: Student["profile"] | Student["profile"][] }
): Student {
  const profileValue = student.profile
  const profile = Array.isArray(profileValue) ? (profileValue[0] ?? null) : (profileValue ?? null)
  return {
    ...student,
    profile,
  }
}

async function getStudentById(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  studentId: string
): Promise<Student> {
  const { data, error } = await supabase
    .from("students")
    .select(
      `
      *,
      profile:student_profiles!student_profiles_student_id_fkey(*)
    `
    )
    .eq("id", studentId)
    .eq("professor_id", userId)
    .single()

  if (error || !data) {
    throw new Error("No se pudo obtener el alumno actualizado")
  }

  return normalizeStudentWithProfile(
    data as Student & { profile?: Student["profile"] | Student["profile"][] }
  )
}

function normalizeInjuryTags(tags: string[] | null | undefined): string[] | null {
  if (!tags || tags.length === 0) return null
  const normalized = tags
    .map((tag) => toNullableText(tag))
    .filter((tag): tag is string => Boolean(tag))
    .map((tag) => tag.toLowerCase())
  const unique = Array.from(new Set(normalized))
  return unique.length > 0 ? unique : null
}

function buildProfilePayload(
  profile: StudentProfileEditableData | undefined,
  studentId: string,
  professorId: string
) {
  if (!profile) return null

  const dniText = toNullableText(profile.dni)
  const emergencyPhoneText = toNullableText(profile.emergency_contact_phone)

  return {
    student_id: studentId,
    professor_id: professorId,
    dni: dniText ? normalizeDni(dniText) : null,
    birth_date: parseDateToIso(profile.birth_date),
    recorded_age: toNullableNumber(profile.recorded_age),
    emergency_contact_name: toNullableText(profile.emergency_contact_name),
    emergency_contact_phone: emergencyPhoneText ? normalizePhone(emergencyPhoneText) : null,
    level: parseStudentLevel(profile.level),
    risk_factors: toNullableText(profile.risk_factors),
    has_risk: Boolean(profile.has_risk),
    ergometry_date: parseDateToIso(profile.ergometry_date),
    fp_completed: Boolean(profile.fp_completed),
    parq_completed: Boolean(profile.parq_completed),
    cc_completed: Boolean(profile.cc_completed),
    injuries_text: toNullableText(profile.injuries_text),
    injury_active: Boolean(profile.injury_active),
    injury_tags: normalizeInjuryTags(profile.injury_tags),
    updated_at: new Date().toISOString(),
  }
}

export async function getStudents(): Promise<Student[]> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    throw new Error("No autenticado")
  }

  const { data, error } = await supabase
    .from("students")
    .select(
      `
      *,
      profile:student_profiles!student_profiles_student_id_fkey(*)
    `
    )
    .eq("professor_id", user.id)
    .order("full_name", { ascending: true })

  if (error) {
    throw new Error("Error al obtener alumnos")
  }

  return (data ?? []).map((student) =>
    normalizeStudentWithProfile(
      student as Student & { profile?: Student["profile"] | Student["profile"][] }
    )
  )
}

export async function createStudent(formData: CreateStudentData): Promise<Student> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user || !user.email) {
    throw new Error("No autenticado")
  }

  await ensureProfessorExists(supabase, user.id, user.email)

  const phoneText = toNullableText(formData.phone)

  const { data, error } = await supabase
    .from("students")
    .insert({
      professor_id: user.id,
      full_name: formData.full_name,
      phone: phoneText ? normalizePhone(phoneText) : null,
      email: toNullableText(formData.email),
      medical_pdf_path: toNullableText(formData.medical_pdf_path),
      status: parseStudentStatus(formData.status),
    })
    .select("id")
    .single()

  if (error || !data) {
    console.error("Supabase error creating student:", error)
    throw new Error(`Error al crear alumno: ${error?.message ?? "Error desconocido"}`)
  }

  const profilePayload = buildProfilePayload(formData.profile, data.id, user.id)
  if (profilePayload) {
    const { error: profileError } = await supabase
      .from("student_profiles")
      .upsert(profilePayload, { onConflict: "student_id" })

    if (profileError) {
      throw new Error(`Error al crear perfil del alumno: ${profileError.message}`)
    }
  }

  revalidatePath("/alumnos")
  return getStudentById(supabase, user.id, data.id)
}

export async function updateStudent(id: string, formData: UpdateStudentData): Promise<Student> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    throw new Error("No autenticado")
  }

  const studentUpdatePayload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  }

  if (formData.full_name !== undefined) studentUpdatePayload.full_name = formData.full_name
  if (formData.email !== undefined) studentUpdatePayload.email = toNullableText(formData.email)
  if (formData.phone !== undefined) {
    const phoneText = toNullableText(formData.phone)
    studentUpdatePayload.phone = phoneText ? normalizePhone(phoneText) : null
  }
  if (formData.status !== undefined) studentUpdatePayload.status = parseStudentStatus(formData.status)
  if (formData.medical_pdf_path !== undefined) {
    studentUpdatePayload.medical_pdf_path = toNullableText(formData.medical_pdf_path)
  }

  const { error } = await supabase
    .from("students")
    .update(studentUpdatePayload)
    .eq("id", id)
    .eq("professor_id", user.id)

  if (error) {
    throw new Error(`Error al actualizar alumno: ${error.message}`)
  }

  const profilePayload = buildProfilePayload(formData.profile, id, user.id)
  if (profilePayload) {
    const { error: profileError } = await supabase
      .from("student_profiles")
      .upsert(profilePayload, { onConflict: "student_id" })

    if (profileError) {
      throw new Error(`Error al actualizar perfil del alumno: ${profileError.message}`)
    }
  }

  revalidatePath("/alumnos")
  return getStudentById(supabase, user.id, id)
}

export async function toggleStudentStatus(id: string): Promise<Student> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    throw new Error("No autenticado")
  }

  const { data: student, error: fetchError } = await supabase
    .from("students")
    .select("status")
    .eq("id", id)
    .eq("professor_id", user.id)
    .single()

  if (fetchError || !student) {
    throw new Error("Alumno no encontrado")
  }

  const newStatus = student.status === "active" ? "inactive" : "active"

  const { error } = await supabase
    .from("students")
    .update({
      status: newStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("professor_id", user.id)

  if (error) {
    throw new Error("Error al cambiar estado del alumno")
  }

  revalidatePath("/alumnos")
  return getStudentById(supabase, user.id, id)
}

export async function deleteStudent(id: string): Promise<void> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    throw new Error("No autenticado")
  }

  const { error } = await supabase
    .from("students")
    .delete()
    .eq("id", id)
    .eq("professor_id", user.id)

  if (error) {
    throw new Error("Error al eliminar alumno")
  }

  revalidatePath("/alumnos")
}
