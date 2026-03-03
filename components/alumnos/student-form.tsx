"use client"

import { useState } from "react"
import { createStudent, updateStudent } from "@/app/(app)/alumnos/actions"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type {
  CreateStudentData,
  Student,
  StudentLevel,
  StudentStatus,
} from "@/lib/types/student"

interface StudentFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  student?: Student | null
}

function toNullableText(value: FormDataEntryValue | null): string | null {
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function toNullableNumber(value: FormDataEntryValue | null): number | null {
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  if (!trimmed) return null
  const parsed = Number(trimmed.replace(",", "."))
  return Number.isFinite(parsed) ? parsed : null
}

function toBoolean(value: FormDataEntryValue | null): boolean {
  return value === "on" || value === "true" || value === "1"
}

function buildPayload(formData: FormData): CreateStudentData {
  const injuryTags = (toNullableText(formData.get("injury_tags")) ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)

  return {
    full_name: (formData.get("full_name") as string).trim(),
    email: toNullableText(formData.get("email")),
    phone: toNullableText(formData.get("phone")),
    status: (formData.get("status") as StudentStatus) || "active",
    medical_pdf_path: toNullableText(formData.get("medical_pdf_path")),
    profile: {
      dni: toNullableText(formData.get("dni")),
      birth_date: toNullableText(formData.get("birth_date")),
      recorded_age: toNullableNumber(formData.get("recorded_age")),
      emergency_contact_name: toNullableText(formData.get("emergency_contact_name")),
      emergency_contact_phone: toNullableText(formData.get("emergency_contact_phone")),
      level: toNullableText(formData.get("level")) as StudentLevel,
      risk_factors: toNullableText(formData.get("risk_factors")),
      has_risk: toBoolean(formData.get("has_risk")),
      ergometry_date: toNullableText(formData.get("ergometry_date")),
      fp_completed: toBoolean(formData.get("fp_completed")),
      parq_completed: toBoolean(formData.get("parq_completed")),
      cc_completed: toBoolean(formData.get("cc_completed")),
      injuries_text: toNullableText(formData.get("injuries_text")),
      injury_active: toBoolean(formData.get("injury_active")),
      injury_tags: injuryTags.length > 0 ? injuryTags : null,
    },
  }
}

export function StudentForm({ open, onOpenChange, student }: StudentFormProps) {
  const [isLoading, setIsLoading] = useState(false)
  const isEditing = !!student

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsLoading(true)

    const formData = new FormData(event.currentTarget)
    const data = buildPayload(formData)

    try {
      if (isEditing && student) {
        await updateStudent(student.id, data)
      } else {
        await createStudent(data)
      }
      onOpenChange(false)
    } catch (error) {
      console.error("Error:", error)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Editar alumno" : "Nuevo alumno"}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Actualiza los datos base y de perfil del alumno."
              : "Completa datos base y perfil para crear el alumno."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <div className="grid gap-6 py-4">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Datos base
              </h3>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="grid gap-2 md:col-span-2">
                  <Label htmlFor="full_name">Nombre completo *</Label>
                  <Input
                    id="full_name"
                    name="full_name"
                    placeholder="Ej: Juan Perez"
                    defaultValue={student?.full_name ?? ""}
                    required
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    placeholder="Ej: juan@ejemplo.com"
                    defaultValue={student?.email ?? ""}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="phone">Telefono</Label>
                  <Input
                    id="phone"
                    name="phone"
                    type="tel"
                    placeholder="Ej: +54 11 1234-5678"
                    defaultValue={student?.phone ?? ""}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="status">Estado</Label>
                  <select
                    id="status"
                    name="status"
                    defaultValue={student?.status ?? "active"}
                    className="h-9 rounded-md border bg-background px-3 text-sm"
                  >
                    <option value="active">Activo</option>
                    <option value="paused">Pausado</option>
                    <option value="inactive">Inactivo</option>
                  </select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="medical_pdf_path">Ruta PDF medico</Label>
                  <Input
                    id="medical_pdf_path"
                    name="medical_pdf_path"
                    placeholder="students/<id>/medical.pdf"
                    defaultValue={student?.medical_pdf_path ?? ""}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Perfil y salud
              </h3>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="dni">DNI</Label>
                  <Input id="dni" name="dni" defaultValue={student?.profile?.dni ?? ""} />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="birth_date">Fecha de nacimiento</Label>
                  <Input
                    id="birth_date"
                    name="birth_date"
                    type="date"
                    defaultValue={student?.profile?.birth_date ?? ""}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="recorded_age">Edad registrada</Label>
                  <Input
                    id="recorded_age"
                    name="recorded_age"
                    type="number"
                    min={0}
                    step="0.1"
                    defaultValue={student?.profile?.recorded_age?.toString() ?? ""}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="level">Nivel</Label>
                  <select
                    id="level"
                    name="level"
                    defaultValue={student?.profile?.level ?? ""}
                    className="h-9 rounded-md border bg-background px-3 text-sm"
                  >
                    <option value="">Sin nivel</option>
                    <option value="A1">A1</option>
                    <option value="A2">A2</option>
                    <option value="A3">A3</option>
                    <option value="B">B</option>
                    <option value="C">C</option>
                  </select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="ergometry_date">Fecha de ergometria</Label>
                  <Input
                    id="ergometry_date"
                    name="ergometry_date"
                    type="date"
                    defaultValue={student?.profile?.ergometry_date ?? ""}
                  />
                </div>
                <div className="grid gap-2 md:col-span-2">
                  <Label htmlFor="risk_factors">Factores de riesgo</Label>
                  <textarea
                    id="risk_factors"
                    name="risk_factors"
                    defaultValue={student?.profile?.risk_factors ?? ""}
                    className="min-h-[80px] rounded-md border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid gap-2 md:col-span-2">
                  <Label htmlFor="injuries_text">Lesiones</Label>
                  <textarea
                    id="injuries_text"
                    name="injuries_text"
                    defaultValue={student?.profile?.injuries_text ?? ""}
                    className="min-h-[80px] rounded-md border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid gap-2 md:col-span-2">
                  <Label htmlFor="injury_tags">Tags de lesion (separados por coma)</Label>
                  <Input
                    id="injury_tags"
                    name="injury_tags"
                    placeholder="rodilla, lumbar, tobillo"
                    defaultValue={student?.profile?.injury_tags?.join(", ") ?? ""}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Contacto y formularios
              </h3>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="emergency_contact_name">Contacto de emergencia</Label>
                  <Input
                    id="emergency_contact_name"
                    name="emergency_contact_name"
                    defaultValue={student?.profile?.emergency_contact_name ?? ""}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="emergency_contact_phone">Telefono de emergencia</Label>
                  <Input
                    id="emergency_contact_phone"
                    name="emergency_contact_phone"
                    defaultValue={student?.profile?.emergency_contact_phone ?? ""}
                  />
                </div>
              </div>

              <div className="grid gap-2 md:grid-cols-5">
                <label className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
                  <input type="checkbox" name="has_risk" defaultChecked={student?.profile?.has_risk ?? false} />
                  <span>Tiene riesgo</span>
                </label>
                <label className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
                  <input type="checkbox" name="injury_active" defaultChecked={student?.profile?.injury_active ?? false} />
                  <span>Lesion activa</span>
                </label>
                <label className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
                  <input type="checkbox" name="fp_completed" defaultChecked={student?.profile?.fp_completed ?? false} />
                  <span>FP completo</span>
                </label>
                <label className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
                  <input type="checkbox" name="parq_completed" defaultChecked={student?.profile?.parq_completed ?? false} />
                  <span>PAR-Q completo</span>
                </label>
                <label className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
                  <input type="checkbox" name="cc_completed" defaultChecked={student?.profile?.cc_completed ?? false} />
                  <span>CC completo</span>
                </label>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Guardando..." : "Guardar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
