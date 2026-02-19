"use client"

import { Users } from "lucide-react"
import { Button } from "@/components/ui/button"

interface EmptyStateProps {
  onAddClick: () => void
}

export function EmptyState({ onAddClick }: EmptyStateProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 rounded-xl border border-dashed p-8 text-center">
      <div className="rounded-full bg-muted p-4">
        <Users className="h-8 w-8 text-muted-foreground" />
      </div>
      <div className="space-y-2">
        <h3 className="text-lg font-semibold">No tienes alumnos todavia</h3>
        <p className="text-sm text-muted-foreground">
          Agrega tu primer alumno para comenzar a gestionar tus clases.
        </p>
      </div>
      <Button onClick={onAddClick}>
        Agregar primer alumno
      </Button>
    </div>
  )
}
