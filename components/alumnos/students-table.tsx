"use client"

import { useMemo, useState } from "react"
import { Columns3, MoreHorizontal, Pencil, Trash2, UserCheck, UserX } from "lucide-react"
import { toggleStudentStatus, deleteStudent } from "@/app/(app)/alumnos/actions"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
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
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { Student, StudentLevel, StudentStatus } from "@/lib/types/student"
import { StudentForm } from "./student-form"

interface StudentsTableProps {
  students: Student[]
}

type OptionalColumnKey =
  | "email"
  | "phone"
  | "dni"
  | "birth_date"
  | "recorded_age"
  | "level"
  | "has_risk"
  | "risk_factors"
  | "injuries_text"
  | "injury_active"
  | "injury_tags"
  | "emergency_contact_name"
  | "emergency_contact_phone"
  | "ergometry_date"
  | "fp_completed"
  | "parq_completed"
  | "cc_completed"

const OPTIONAL_COLUMNS: Array<{ key: OptionalColumnKey; label: string }> = [
  { key: "email", label: "Email" },
  { key: "phone", label: "Telefono" },
  { key: "dni", label: "DNI" },
  { key: "birth_date", label: "F. Nac." },
  { key: "recorded_age", label: "Edad" },
  { key: "level", label: "Nivel" },
  { key: "has_risk", label: "Riesgo" },
  { key: "risk_factors", label: "Factores riesgo" },
  { key: "injuries_text", label: "Lesiones" },
  { key: "injury_active", label: "Lesion activa" },
  { key: "injury_tags", label: "Tags lesion" },
  { key: "emergency_contact_name", label: "Contacto emergencia" },
  { key: "emergency_contact_phone", label: "Tel. emergencia" },
  { key: "ergometry_date", label: "Ergometria" },
  { key: "fp_completed", label: "FP" },
  { key: "parq_completed", label: "PAR-Q" },
  { key: "cc_completed", label: "CC" },
]

const DEFAULT_VISIBLE_COLUMNS: Record<OptionalColumnKey, boolean> = {
  email: true,
  phone: true,
  dni: true,
  birth_date: true,
  recorded_age: true,
  level: true,
  has_risk: true,
  risk_factors: true,
  injuries_text: true,
  injury_active: true,
  injury_tags: true,
  emergency_contact_name: true,
  emergency_contact_phone: true,
  ergometry_date: true,
  fp_completed: true,
  parq_completed: true,
  cc_completed: true,
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((word) => word[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "-"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat("es-AR").format(date)
}

function formatBoolean(value: boolean | null | undefined): string {
  if (value === null || value === undefined) return "-"
  return value ? "Si" : "No"
}

function formatText(value: string | null | undefined): string {
  return value && value.trim().length > 0 ? value : "-"
}

export function StudentsTable({ students }: StudentsTableProps) {
  const [editingStudent, setEditingStudent] = useState<Student | null>(null)
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | StudentStatus>("all")
  const [riskFilter, setRiskFilter] = useState<"all" | "yes" | "no">("all")
  const [levelFilter, setLevelFilter] = useState<"all" | Exclude<StudentLevel, null>>("all")
  const [visibleColumns, setVisibleColumns] =
    useState<Record<OptionalColumnKey, boolean>>(DEFAULT_VISIBLE_COLUMNS)

  const filteredStudents = useMemo(() => {
    const search = query.trim().toLowerCase()

    return students.filter((student) => {
      if (statusFilter !== "all" && student.status !== statusFilter) return false

      const hasRisk = student.profile?.has_risk ?? false
      if (riskFilter === "yes" && !hasRisk) return false
      if (riskFilter === "no" && hasRisk) return false

      const level = student.profile?.level ?? null
      if (levelFilter !== "all" && level !== levelFilter) return false

      if (!search) return true

      const searchFields = [
        student.full_name,
        student.email ?? "",
        student.phone ?? "",
        student.profile?.dni ?? "",
      ]
        .join(" ")
        .toLowerCase()

      return searchFields.includes(search)
    })
  }, [students, query, statusFilter, riskFilter, levelFilter])

  const visibleOptionalColumns = useMemo(
    () => OPTIONAL_COLUMNS.filter((column) => visibleColumns[column.key]),
    [visibleColumns]
  )

  const totalColumns = 1 + 1 + visibleOptionalColumns.length + 1 + 1

  async function handleToggleStatus(student: Student) {
    try {
      await toggleStudentStatus(student.id)
    } catch (error) {
      console.error("Error:", error)
    }
  }

  async function handleDelete() {
    if (!deletingStudent) return

    setIsDeleting(true)
    try {
      await deleteStudent(deletingStudent.id)
      setDeletingStudent(null)
    } catch (error) {
      console.error("Error:", error)
    } finally {
      setIsDeleting(false)
    }
  }

  function toggleColumn(columnKey: OptionalColumnKey, checked: boolean) {
    setVisibleColumns((current) => ({
      ...current,
      [columnKey]: checked,
    }))
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar por nombre, email, telefono o DNI..."
          className="w-full sm:w-72"
        />

        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value as "all" | StudentStatus)}
          className="h-9 rounded-md border bg-background px-3 text-sm"
        >
          <option value="all">Estado: todos</option>
          <option value="active">Activos</option>
          <option value="paused">Pausados</option>
          <option value="inactive">Inactivos</option>
        </select>

        <select
          value={riskFilter}
          onChange={(event) => setRiskFilter(event.target.value as "all" | "yes" | "no")}
          className="h-9 rounded-md border bg-background px-3 text-sm"
        >
          <option value="all">Riesgo: todos</option>
          <option value="yes">Con riesgo</option>
          <option value="no">Sin riesgo</option>
        </select>

        <select
          value={levelFilter}
          onChange={(event) =>
            setLevelFilter(event.target.value as "all" | Exclude<StudentLevel, null>)
          }
          className="h-9 rounded-md border bg-background px-3 text-sm"
        >
          <option value="all">Nivel: todos</option>
          <option value="A1">A1</option>
          <option value="A2">A2</option>
          <option value="A3">A3</option>
          <option value="B">B</option>
          <option value="C">C</option>
        </select>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm">
              <Columns3 className="h-4 w-4" />
              Columnas
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Columnas visibles</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {OPTIONAL_COLUMNS.map((column) => (
              <DropdownMenuCheckboxItem
                key={column.key}
                checked={visibleColumns[column.key]}
                onCheckedChange={(checked) => toggleColumn(column.key, checked === true)}
              >
                {column.label}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="rounded-md border">
        <Table className="min-w-[2200px]">
          <TableHeader>
            <TableRow>
              <TableHead className="sticky left-0 z-20 border-r bg-background text-center">#</TableHead>
              <TableHead>Nombre</TableHead>
              {visibleColumns.email && <TableHead>Email</TableHead>}
              {visibleColumns.phone && <TableHead>Telefono</TableHead>}
              {visibleColumns.dni && <TableHead>DNI</TableHead>}
              {visibleColumns.birth_date && <TableHead>F. Nac.</TableHead>}
              {visibleColumns.recorded_age && <TableHead>Edad</TableHead>}
              {visibleColumns.level && <TableHead>Nivel</TableHead>}
              {visibleColumns.has_risk && <TableHead>Riesgo</TableHead>}
              {visibleColumns.risk_factors && <TableHead>Factores riesgo</TableHead>}
              {visibleColumns.injuries_text && <TableHead>Lesiones</TableHead>}
              {visibleColumns.injury_active && <TableHead>Lesion activa</TableHead>}
              {visibleColumns.injury_tags && <TableHead>Tags lesion</TableHead>}
              {visibleColumns.emergency_contact_name && <TableHead>Contacto emergencia</TableHead>}
              {visibleColumns.emergency_contact_phone && <TableHead>Tel. emergencia</TableHead>}
              {visibleColumns.ergometry_date && <TableHead>Ergometria</TableHead>}
              {visibleColumns.fp_completed && <TableHead>FP</TableHead>}
              {visibleColumns.parq_completed && <TableHead>PAR-Q</TableHead>}
              {visibleColumns.cc_completed && <TableHead>CC</TableHead>}
              <TableHead className="sticky right-[56px] z-20 border-l bg-background">Estado</TableHead>
              <TableHead className="sticky right-0 z-20 w-[56px] border-l bg-background"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredStudents.length === 0 && (
              <TableRow>
                <TableCell colSpan={totalColumns} className="py-8 text-center text-muted-foreground">
                  No hay alumnos para los filtros seleccionados.
                </TableCell>
              </TableRow>
            )}

            {filteredStudents.map((student, index) => {
              const profile = student.profile

              return (
                <TableRow key={student.id}>
                  <TableCell className="sticky left-0 z-10 border-r bg-background text-center text-muted-foreground">
                    {index + 1}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="h-8 w-8">
                        <AvatarFallback className="text-xs">
                          {getInitials(student.full_name)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="font-medium">{student.full_name}</span>
                    </div>
                  </TableCell>

                  {visibleColumns.email && (
                    <TableCell className="text-muted-foreground">{formatText(student.email)}</TableCell>
                  )}
                  {visibleColumns.phone && (
                    <TableCell className="text-muted-foreground">{formatText(student.phone)}</TableCell>
                  )}
                  {visibleColumns.dni && (
                    <TableCell className="text-muted-foreground">{formatText(profile?.dni)}</TableCell>
                  )}
                  {visibleColumns.birth_date && (
                    <TableCell className="text-muted-foreground">{formatDate(profile?.birth_date)}</TableCell>
                  )}
                  {visibleColumns.recorded_age && (
                    <TableCell className="text-muted-foreground">{profile?.recorded_age ?? "-"}</TableCell>
                  )}
                  {visibleColumns.level && (
                    <TableCell className="text-muted-foreground">{profile?.level || "-"}</TableCell>
                  )}
                  {visibleColumns.has_risk && (
                    <TableCell className="text-muted-foreground">
                      {formatBoolean(profile?.has_risk)}
                    </TableCell>
                  )}
                  {visibleColumns.risk_factors && (
                    <TableCell
                      className="max-w-[260px] truncate text-muted-foreground"
                      title={formatText(profile?.risk_factors)}
                    >
                      {formatText(profile?.risk_factors)}
                    </TableCell>
                  )}
                  {visibleColumns.injuries_text && (
                    <TableCell
                      className="max-w-[260px] truncate text-muted-foreground"
                      title={formatText(profile?.injuries_text)}
                    >
                      {formatText(profile?.injuries_text)}
                    </TableCell>
                  )}
                  {visibleColumns.injury_active && (
                    <TableCell className="text-muted-foreground">
                      {formatBoolean(profile?.injury_active)}
                    </TableCell>
                  )}
                  {visibleColumns.injury_tags && (
                    <TableCell
                      className="max-w-[220px] truncate text-muted-foreground"
                      title={profile?.injury_tags?.length ? profile.injury_tags.join(", ") : "-"}
                    >
                      {profile?.injury_tags?.length ? profile.injury_tags.join(", ") : "-"}
                    </TableCell>
                  )}
                  {visibleColumns.emergency_contact_name && (
                    <TableCell
                      className="max-w-[220px] truncate text-muted-foreground"
                      title={formatText(profile?.emergency_contact_name)}
                    >
                      {formatText(profile?.emergency_contact_name)}
                    </TableCell>
                  )}
                  {visibleColumns.emergency_contact_phone && (
                    <TableCell className="text-muted-foreground">
                      {formatText(profile?.emergency_contact_phone)}
                    </TableCell>
                  )}
                  {visibleColumns.ergometry_date && (
                    <TableCell className="text-muted-foreground">
                      {formatDate(profile?.ergometry_date)}
                    </TableCell>
                  )}
                  {visibleColumns.fp_completed && (
                    <TableCell className="text-muted-foreground">
                      {formatBoolean(profile?.fp_completed)}
                    </TableCell>
                  )}
                  {visibleColumns.parq_completed && (
                    <TableCell className="text-muted-foreground">
                      {formatBoolean(profile?.parq_completed)}
                    </TableCell>
                  )}
                  {visibleColumns.cc_completed && (
                    <TableCell className="text-muted-foreground">
                      {formatBoolean(profile?.cc_completed)}
                    </TableCell>
                  )}

                  <TableCell className="sticky right-[56px] z-10 border-l bg-background">
                    <Badge variant={student.status === "active" ? "default" : "secondary"}>
                      {student.status === "active"
                        ? "Activo"
                        : student.status === "paused"
                          ? "Pausado"
                          : "Inactivo"}
                    </Badge>
                  </TableCell>
                  <TableCell className="sticky right-0 z-10 border-l bg-background">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm">
                          <MoreHorizontal className="h-4 w-4" />
                          <span className="sr-only">Acciones</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setEditingStudent(student)}>
                          <Pencil className="mr-2 h-4 w-4" />
                          Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleToggleStatus(student)}>
                          {student.status === "active" ? (
                            <>
                              <UserX className="mr-2 h-4 w-4" />
                              Marcar inactivo
                            </>
                          ) : (
                            <>
                              <UserCheck className="mr-2 h-4 w-4" />
                              Marcar activo
                            </>
                          )}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => setDeletingStudent(student)}
                          className="text-destructive focus:text-destructive"
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Eliminar
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>

      <StudentForm
        open={!!editingStudent}
        onOpenChange={(nextOpen) => !nextOpen && setEditingStudent(null)}
        student={editingStudent}
      />

      <Dialog open={!!deletingStudent} onOpenChange={(nextOpen) => !nextOpen && setDeletingStudent(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Eliminar alumno</DialogTitle>
            <DialogDescription>
              Estas seguro que deseas eliminar a {deletingStudent?.full_name}? Esta accion no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingStudent(null)} disabled={isDeleting}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? "Eliminando..." : "Eliminar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
