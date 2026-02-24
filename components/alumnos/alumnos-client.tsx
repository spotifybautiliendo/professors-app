"use client"

import { type ChangeEvent, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { FileSpreadsheet, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { StudentsTable } from "./students-table"
import { StudentForm } from "./student-form"
import { EmptyState } from "./empty-state"
import type { Student } from "@/lib/types/student"

interface AlumnosClientProps {
  students: Student[]
}

export function AlumnosClient({ students }: AlumnosClientProps) {
  const router = useRouter()
  const [formOpen, setFormOpen] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [importResult, setImportResult] = useState<string | null>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  async function handleImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    setImportResult(null)
    setImportError(null)
    setIsImporting(true)

    try {
      const payload = new FormData()
      payload.append("file", file)

      const response = await fetch("/api/imports/students", {
        method: "POST",
        body: payload,
      })

      const body = await response.json()
      if (!response.ok) {
        throw new Error(body.error ?? "No se pudo importar el archivo")
      }

      const summary = body.summary as {
        total_rows: number
        created_count: number
        updated_count: number
        error_count: number
      }
      setImportResult(
        `Importacion finalizada: ${summary.total_rows} filas, ${summary.created_count} creados, ${summary.updated_count} actualizados, ${summary.error_count} con error.`
      )
      router.refresh()
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "Error inesperado al importar")
    } finally {
      setIsImporting(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">Alumnos</h1>
            <Badge className="bg-orange-100 text-orange-700" variant="outline">
              {students.length}
            </Badge>
          </div>
          <p className="text-muted-foreground text-sm">
            Gestion y seguimiento de tus alumnos.
          </p>
        </div>
        <div className="flex gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={handleImport}
          />
          <Button
            onClick={() => fileInputRef.current?.click()}
            size="sm"
            variant="outline"
            disabled={isImporting}
          >
            <FileSpreadsheet className="h-4 w-4" />
            {isImporting ? "Importando..." : "Importar Excel"}
          </Button>
          <Button
            onClick={() => setFormOpen(true)}
            size="sm"
            className="bg-orange-500 text-white hover:bg-orange-600"
          >
            <Plus className="h-4 w-4" />
            Nuevo Alumno
          </Button>
        </div>
      </div>

      {importResult && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {importResult}
        </div>
      )}

      {importError && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {importError}
        </div>
      )}

      {students.length === 0 ? (
        <EmptyState onAddClick={() => setFormOpen(true)} />
      ) : (
        <StudentsTable students={students} />
      )}

      <StudentForm
        open={formOpen}
        onOpenChange={setFormOpen}
      />
    </div>
  )
}
