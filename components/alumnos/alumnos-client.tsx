"use client"

import { useState } from "react"
import { Plus } from "lucide-react"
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
  const [formOpen, setFormOpen] = useState(false)

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold">Alumnos</h1>
          <Badge variant="secondary">{students.length}</Badge>
        </div>
        <Button onClick={() => setFormOpen(true)}>
          <Plus className="h-4 w-4" />
          Nuevo Alumno
        </Button>
      </div>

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
