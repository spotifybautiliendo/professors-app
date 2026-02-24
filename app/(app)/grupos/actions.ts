"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import type {
  TrainingGroup,
  GroupStudentLite,
  StudentGroupMembership,
  GroupStudentProfileLite,
} from "@/lib/types/group"

type GroupsPageData = {
  groups: TrainingGroup[]
  students: GroupStudentLite[]
  memberships: StudentGroupMembership[]
  profiles: GroupStudentProfileLite[]
  featureUnavailableReason?: string
}

function isMissingTableError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false

  const maybeError = error as { code?: string; message?: string }
  const code = maybeError.code ?? ""
  const message = maybeError.message?.toLowerCase() ?? ""

  if (code === "42P01" || code === "PGRST205") return true
  return message.includes("does not exist") || message.includes("schema cache")
}

function migrationRequiredError() {
  return new Error(
    "Faltan tablas de grupos/importacion. Aplica database-sql-v2-groups-import.sql en Supabase."
  )
}

async function getAuthenticatedUserId(
  supabase: Awaited<ReturnType<typeof createClient>>
): Promise<string> {
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    throw new Error("No autenticado")
  }

  return user.id
}

export async function getGroupsPageData(): Promise<GroupsPageData> {
  const supabase = await createClient()
  const userId = await getAuthenticatedUserId(supabase)

  const [{ data: groups, error: groupsError }, { data: students, error: studentsError }] =
    await Promise.all([
      supabase
        .from("training_groups")
        .select("*")
        .eq("professor_id", userId)
        .eq("active", true)
        .order("name", { ascending: true }),
      supabase
        .from("students")
        .select("id, full_name, status")
        .eq("professor_id", userId)
        .order("full_name", { ascending: true }),
    ])

  if (studentsError) {
    throw new Error("Error al obtener alumnos para grupos")
  }

  if (groupsError) {
    if (isMissingTableError(groupsError)) {
      return {
        groups: [],
        students: (students ?? []) as GroupStudentLite[],
        memberships: [],
        profiles: [],
        featureUnavailableReason:
          "Faltan tablas de grupos en la base. Aplica la migracion V2 para habilitar este modulo.",
      }
    }
    throw new Error("Error al obtener grupos")
  }

  const groupIds = (groups ?? []).map((group) => group.id)

  let memberships: StudentGroupMembership[] = []
  if (groupIds.length > 0) {
    const { data, error } = await supabase
      .from("student_group_memberships")
      .select("*")
      .eq("professor_id", userId)
      .in("group_id", groupIds)

    if (error) {
      if (isMissingTableError(error)) {
        return {
          groups: (groups ?? []) as TrainingGroup[],
          students: (students ?? []) as GroupStudentLite[],
          memberships: [],
          profiles: [],
          featureUnavailableReason:
            "Faltan tablas de asignaciones de grupos en la base. Aplica la migracion V2.",
        }
      }
      throw new Error("Error al obtener asignaciones de grupos")
    }
    memberships = (data ?? []) as StudentGroupMembership[]
  }

  let profiles: GroupStudentProfileLite[] = []
  const { data: profilesData, error: profilesError } = await supabase
    .from("student_profiles")
    .select("student_id, level, has_risk, injury_active, ergometry_date")
    .eq("professor_id", userId)

  if (!profilesError) {
    profiles = (profilesData ?? []) as GroupStudentProfileLite[]
  }

  return {
    groups: (groups ?? []) as TrainingGroup[],
    students: (students ?? []) as GroupStudentLite[],
    memberships,
    profiles,
  }
}

export async function createGroup(formData: {
  name: string
  description?: string
}): Promise<TrainingGroup> {
  const supabase = await createClient()
  const userId = await getAuthenticatedUserId(supabase)
  const name = formData.name.trim()

  if (!name) {
    throw new Error("El nombre del grupo es obligatorio")
  }

  const { data, error } = await supabase
    .from("training_groups")
    .insert({
      professor_id: userId,
      name,
      description: formData.description?.trim() || null,
      active: true,
    })
    .select("*")
    .single()

  if (error) {
    if (isMissingTableError(error)) {
      throw migrationRequiredError()
    }
    throw new Error(`Error al crear grupo: ${error.message}`)
  }

  revalidatePath("/grupos")
  return data as TrainingGroup
}

export async function updateGroup(
  id: string,
  formData: {
    name: string
    description?: string
  }
): Promise<TrainingGroup> {
  const supabase = await createClient()
  const userId = await getAuthenticatedUserId(supabase)
  const name = formData.name.trim()

  if (!name) {
    throw new Error("El nombre del grupo es obligatorio")
  }

  const { data, error } = await supabase
    .from("training_groups")
    .update({
      name,
      description: formData.description?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("professor_id", userId)
    .eq("active", true)
    .select("*")
    .single()

  if (error) {
    if (isMissingTableError(error)) {
      throw migrationRequiredError()
    }
    throw new Error(`Error al actualizar grupo: ${error.message}`)
  }

  revalidatePath("/grupos")
  return data as TrainingGroup
}

export async function archiveGroup(id: string): Promise<void> {
  const supabase = await createClient()
  const userId = await getAuthenticatedUserId(supabase)

  const { error } = await supabase
    .from("training_groups")
    .update({
      active: false,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("professor_id", userId)

  if (error) {
    if (isMissingTableError(error)) {
      throw migrationRequiredError()
    }
    throw new Error(`Error al archivar grupo: ${error.message}`)
  }

  revalidatePath("/grupos")
}

export async function setGroupMembers(groupId: string, studentIds: string[]): Promise<void> {
  const supabase = await createClient()
  const userId = await getAuthenticatedUserId(supabase)

  const { data: targetGroup, error: groupError } = await supabase
    .from("training_groups")
    .select("id")
    .eq("id", groupId)
    .eq("professor_id", userId)
    .eq("active", true)
    .maybeSingle()

  if (groupError || !targetGroup) {
    if (isMissingTableError(groupError)) {
      throw migrationRequiredError()
    }
    throw new Error("Grupo no encontrado")
  }

  const uniqueStudentIds = Array.from(new Set(studentIds))
  let allowedStudentIds: string[] = []

  if (uniqueStudentIds.length > 0) {
    const { data: allowedStudents, error: studentsError } = await supabase
      .from("students")
      .select("id")
      .eq("professor_id", userId)
      .in("id", uniqueStudentIds)

    if (studentsError) {
      throw new Error("Error al validar alumnos del grupo")
    }

    allowedStudentIds = (allowedStudents ?? []).map((student) => student.id)
  }

  const { data: existingMemberships, error: existingError } = await supabase
    .from("student_group_memberships")
    .select("id, student_id")
    .eq("professor_id", userId)
    .eq("group_id", groupId)

  if (existingError) {
    if (isMissingTableError(existingError)) {
      throw migrationRequiredError()
    }
    throw new Error("Error al obtener miembros actuales")
  }

  const existingRows = existingMemberships ?? []
  const existingStudentIds = new Set(existingRows.map((row) => row.student_id))
  const desiredStudentIds = new Set(allowedStudentIds)

  const membershipIdsToDelete = existingRows
    .filter((row) => !desiredStudentIds.has(row.student_id))
    .map((row) => row.id)

  if (membershipIdsToDelete.length > 0) {
    const { error } = await supabase
      .from("student_group_memberships")
      .delete()
      .eq("professor_id", userId)
      .eq("group_id", groupId)
      .in("id", membershipIdsToDelete)

    if (error) {
      if (isMissingTableError(error)) {
        throw migrationRequiredError()
      }
      throw new Error("Error al quitar alumnos del grupo")
    }
  }

  const rowsToInsert = allowedStudentIds
    .filter((studentId) => !existingStudentIds.has(studentId))
    .map((studentId) => ({
      professor_id: userId,
      group_id: groupId,
      student_id: studentId,
    }))

  if (rowsToInsert.length > 0) {
    const { error } = await supabase.from("student_group_memberships").insert(rowsToInsert)
    if (error) {
      if (isMissingTableError(error)) {
        throw migrationRequiredError()
      }
      throw new Error("Error al asignar alumnos al grupo")
    }
  }

  revalidatePath("/grupos")
  revalidatePath("/alumnos")
}
