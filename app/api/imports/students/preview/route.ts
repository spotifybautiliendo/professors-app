import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { previewStudentImport } from "@/lib/students/import-service"

export const runtime = "nodejs"

export async function POST(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 })
  }

  try {
    const formData = await request.formData()
    const file = formData.get("file")
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Archivo no valido" }, { status: 400 })
    }

    const preview = await previewStudentImport(file)
    return NextResponse.json(preview)
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error en preview de importacion" },
      { status: 500 }
    )
  }
}
