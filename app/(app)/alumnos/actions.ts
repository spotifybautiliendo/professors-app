"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import type { Student, CreateStudentData, UpdateStudentData } from "@/lib/types/student"

async function ensureProfessorExists(supabase: Awaited<ReturnType<typeof createClient>>, userId: string, email: string) {
  // Check if professor exists
  const { data: professor } = await supabase
    .from("professors")
    .select("id")
    .eq("id", userId)
    .single()

  if (!professor) {
    // Create professor record
    const { error } = await supabase
      .from("professors")
      .insert({
        id: userId,
        email: email,
      })

    if (error) {
      console.error("Error creating professor:", error)
      throw new Error("Error al crear perfil de profesor")
    }
  }
}

export async function getStudents(): Promise<Student[]> {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    throw new Error("No autenticado")
  }

  const { data, error } = await supabase
    .from("students")
    .select("*")
    .eq("professor_id", user.id)
    .order("full_name", { ascending: true })

  if (error) {
    throw new Error("Error al obtener alumnos")
  }

  return data as Student[]
}

export async function createStudent(formData: CreateStudentData): Promise<Student> {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user || !user.email) {
    throw new Error("No autenticado")
  }

  // Ensure professor record exists
  await ensureProfessorExists(supabase, user.id, user.email)

  const { data, error } = await supabase
    .from("students")
    .insert({
      professor_id: user.id,
      full_name: formData.full_name,
      phone: formData.phone || null,
      email: formData.email || null,
      status: "active",
    })
    .select()
    .single()

  if (error) {
    console.error("Supabase error creating student:", error)
    throw new Error(`Error al crear alumno: ${error.message}`)
  }

  revalidatePath("/alumnos")
  return data as Student
}

export async function updateStudent(id: string, formData: UpdateStudentData): Promise<Student> {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    throw new Error("No autenticado")
  }

  const { data, error } = await supabase
    .from("students")
    .update({
      full_name: formData.full_name,
      phone: formData.phone || null,
      email: formData.email || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("professor_id", user.id)
    .select()
    .single()

  if (error) {
    throw new Error("Error al actualizar alumno")
  }

  revalidatePath("/alumnos")
  return data as Student
}

export async function toggleStudentStatus(id: string): Promise<Student> {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    throw new Error("No autenticado")
  }

  // Get current status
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

  const { data, error } = await supabase
    .from("students")
    .update({
      status: newStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("professor_id", user.id)
    .select()
    .single()

  if (error) {
    throw new Error("Error al cambiar estado del alumno")
  }

  revalidatePath("/alumnos")
  return data as Student
}

export async function deleteStudent(id: string): Promise<void> {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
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
