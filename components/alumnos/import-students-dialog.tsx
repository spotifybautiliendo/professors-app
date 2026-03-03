"use client"

import { type ChangeEvent, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { AlertTriangle, FileSpreadsheet, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { ImportFieldKey, ImportMapping, RowValidation } from "@/lib/students/import-types"

type PreviewField = {
  key: ImportFieldKey
  label: string
  required: boolean
  suggested_header: string | null
}

type PreviewResponse = {
  headers: string[]
  fields: PreviewField[]
  suggested_mapping: ImportMapping
  summary: {
    total_rows: number
    valid_rows: number
    error_rows: number
  }
  row_validations: RowValidation[]
}

type CommitResponse = {
  import_run_id: string
  summary: {
    total_rows: number
    created_count: number
    updated_count: number
    error_count: number
  }
  row_errors: RowValidation[]
}

type ImportStudentsDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onImportSuccess?: (message: string) => void
}

export function ImportStudentsDialog({
  open,
  onOpenChange,
  onImportSuccess,
}: ImportStudentsDialogProps) {
  const router = useRouter()
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<PreviewResponse | null>(null)
  const [mapping, setMapping] = useState<ImportMapping>({})
  const [importError, setImportError] = useState<string | null>(null)
  const [isPreviewing, setIsPreviewing] = useState(false)
  const [isCommitting, setIsCommitting] = useState(false)

  const hasRequiredMapping = useMemo(() => {
    if (!preview) return false
    return preview.fields
      .filter((field) => field.required)
      .every((field) => {
        const mappedValue = mapping[field.key]
        return typeof mappedValue === "string" && mappedValue.length > 0
      })
  }, [preview, mapping])

  function resetState() {
    setSelectedFile(null)
    setPreview(null)
    setMapping({})
    setImportError(null)
    setIsPreviewing(false)
    setIsCommitting(false)
  }

  function handleDialogChange(nextOpen: boolean) {
    onOpenChange(nextOpen)
    if (!nextOpen) {
      resetState()
    }
  }

  async function runPreview(file: File) {
    setIsPreviewing(true)
    setImportError(null)

    try {
      const payload = new FormData()
      payload.append("file", file)

      const response = await fetch("/api/imports/students/preview", {
        method: "POST",
        body: payload,
      })
      const body = (await response.json()) as PreviewResponse | { error?: string }

      if (!response.ok || !("summary" in body)) {
        throw new Error(
          "error" in body
            ? body.error ?? "No se pudo previsualizar el archivo"
            : "No se pudo previsualizar el archivo"
        )
      }

      setPreview(body)
      setMapping(body.suggested_mapping)
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "Error inesperado en preview")
      setPreview(null)
      setMapping({})
    } finally {
      setIsPreviewing(false)
    }
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setSelectedFile(file)
    await runPreview(file)
  }

  async function handleCommit() {
    if (!selectedFile) return

    setIsCommitting(true)
    setImportError(null)
    try {
      const payload = new FormData()
      payload.append("file", selectedFile)
      payload.append("mapping", JSON.stringify(mapping))

      const response = await fetch("/api/imports/students/commit", {
        method: "POST",
        body: payload,
      })
      const body = (await response.json()) as CommitResponse | { error?: string }

      if (!response.ok || !("summary" in body)) {
        throw new Error(
          "error" in body
            ? body.error ?? "No se pudo ejecutar la importacion"
            : "No se pudo ejecutar la importacion"
        )
      }

      onImportSuccess?.(
        `Importacion finalizada: ${body.summary.total_rows} filas, ${body.summary.created_count} creados, ${body.summary.updated_count} actualizados, ${body.summary.error_count} con error.`
      )
      router.refresh()
      handleDialogChange(false)
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "Error inesperado al importar")
    } finally {
      setIsCommitting(false)
    }
  }

  function handleMappingChange(field: ImportFieldKey, header: string) {
    setMapping((current) => ({
      ...current,
      [field]: header || null,
    }))
  }

  return (
    <Dialog open={open} onOpenChange={handleDialogChange}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Importar Alumnos</DialogTitle>
          <DialogDescription>
            Carga un Excel, revisa el mapeo de columnas y ejecuta la importacion parcial.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm">
              <FileSpreadsheet className="h-4 w-4" />
              <span>{selectedFile ? "Cambiar archivo" : "Seleccionar archivo"}</span>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={handleFileChange}
                disabled={isPreviewing || isCommitting}
              />
            </label>
            {selectedFile && (
              <span className="text-muted-foreground text-sm">{selectedFile.name}</span>
            )}
            {isPreviewing && (
              <span className="text-muted-foreground inline-flex items-center gap-2 text-sm">
                <Loader2 className="h-4 w-4 animate-spin" />
                Analizando archivo...
              </span>
            )}
          </div>

          {preview && (
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
                <div className="text-xs text-slate-500">Filas totales</div>
                <div className="text-lg font-semibold">{preview.summary.total_rows}</div>
              </div>
              <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2">
                <div className="text-xs text-emerald-700">Validas (preview)</div>
                <div className="text-lg font-semibold text-emerald-800">
                  {preview.summary.valid_rows}
                </div>
              </div>
              <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2">
                <div className="text-xs text-amber-700">Con error (preview)</div>
                <div className="text-lg font-semibold text-amber-800">
                  {preview.summary.error_rows}
                </div>
              </div>
            </div>
          )}

          {preview && (
            <div className="max-h-56 overflow-y-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Campo</TableHead>
                    <TableHead>Columna origen</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {preview.fields.map((field) => (
                    <TableRow key={field.key}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span>{field.label}</span>
                          {field.required && (
                            <span className="rounded bg-red-100 px-1.5 py-0.5 text-xs text-red-700">
                              requerido
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <select
                          value={mapping[field.key] ?? ""}
                          onChange={(event) => handleMappingChange(field.key, event.target.value)}
                          className="w-full rounded-md border px-2 py-1 text-sm"
                          disabled={isCommitting}
                        >
                          <option value="">Sin mapear</option>
                          {preview.headers.map((header) => (
                            <option key={`${field.key}-${header}`} value={header}>
                              {header}
                            </option>
                          ))}
                        </select>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {importError && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              <span className="inline-flex items-center gap-2">
                <AlertTriangle className="h-4 w-4" />
                {importError}
              </span>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleDialogChange(false)} disabled={isCommitting}>
            Cerrar
          </Button>
          <Button
            onClick={handleCommit}
            disabled={!selectedFile || !preview || !hasRequiredMapping || isCommitting}
            className="bg-orange-500 text-white hover:bg-orange-600"
          >
            {isCommitting ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Importando...
              </span>
            ) : (
              "Importar ahora"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
