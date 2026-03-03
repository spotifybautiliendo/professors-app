import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { commitStudentImport, previewStudentImport } from "@/lib/students/import-service"
import type { ImportMapping } from "@/lib/students/import-types"

export const runtime = "nodejs"

function parseMapping(input: FormDataEntryValue | null): ImportMapping | null {
  if (typeof input !== "string" || !input.trim()) return null
  try {
    const parsed = JSON.parse(input) as ImportMapping
    if (!parsed || typeof parsed !== "object") return null
    return parsed
  } catch {
    return null
  }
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

    const parsedMapping = parseMapping(formData.get("mapping"))
    const mapping = parsedMapping ?? (await previewStudentImport(file)).suggested_mapping

    const result = await commitStudentImport({
      file,
      mapping,
      professorId: user.id,
      professorEmail: user.email,
      supabase,
    })

    return NextResponse.json(result)
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Error inesperado al importar",
      },
      { status: 500 }
    )
  }
}
