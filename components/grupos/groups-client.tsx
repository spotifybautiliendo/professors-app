"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import {
  Activity,
  AlertTriangle,
  Archive,
  FolderOpen,
  HeartPulse,
  Pencil,
  Plus,
  Users,
  Zap,
} from "lucide-react"
import type {
  TrainingGroup,
  GroupStudentProfileLite,
  GroupStudentLite,
  StudentGroupMembership,
} from "@/lib/types/group"
import { createGroup, updateGroup, archiveGroup, setGroupMembers } from "@/app/(app)/grupos/actions"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

type GroupsClientProps = {
  groups: TrainingGroup[]
  students: GroupStudentLite[]
  memberships: StudentGroupMembership[]
  profiles: GroupStudentProfileLite[]
  featureUnavailableReason?: string
}

type GroupFormState = {
  id?: string
  name: string
  description: string
}

function countByGroup(memberships: StudentGroupMembership[]): Record<string, number> {
  return memberships.reduce<Record<string, number>>((acc, membership) => {
    acc[membership.group_id] = (acc[membership.group_id] ?? 0) + 1
    return acc
  }, {})
}

const LEVELS = ["A1", "A2", "A3", "B", "C"] as const
type Level = (typeof LEVELS)[number]

const levelBadgeClass: Record<Level, string> = {
  A1: "bg-orange-100 text-orange-700 border-orange-200",
  A2: "bg-amber-100 text-amber-700 border-amber-200",
  A3: "bg-yellow-100 text-yellow-700 border-yellow-200",
  B: "bg-sky-100 text-sky-700 border-sky-200",
  C: "bg-emerald-100 text-emerald-700 border-emerald-200",
}

function getErgometryState(date: string | null): "ok" | "soon" | "expired" | "missing" {
  if (!date) return "missing"
  const d = new Date(`${date}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return "missing"

  const now = new Date()
  const monthsDiff =
    (now.getUTCFullYear() - d.getUTCFullYear()) * 12 +
    (now.getUTCMonth() - d.getUTCMonth()) +
    (now.getUTCDate() - d.getUTCDate()) / 30

  if (monthsDiff > 12) return "expired"
  if (monthsDiff > 10) return "soon"
  return "ok"
}

function statusBadgeClass(status: GroupStudentLite["status"]): string {
  if (status === "active") return "text-emerald-700 bg-emerald-100 border-emerald-200"
  if (status === "paused") return "text-amber-700 bg-amber-100 border-amber-200"
  return "text-muted-foreground bg-muted border-border"
}

export function GroupsClient({
  groups,
  students,
  memberships,
  profiles,
  featureUnavailableReason,
}: GroupsClientProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [formOpen, setFormOpen] = useState(false)
  const [formState, setFormState] = useState<GroupFormState>({
    name: "",
    description: "",
  })
  const [selectedGroupId, setSelectedGroupId] = useState(groups[0]?.id ?? "")
  const [membersSearch, setMembersSearch] = useState("")
  const [draftGroupSelections, setDraftGroupSelections] = useState<Record<string, string[]>>({})
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isManageDialogOpen, setIsManageDialogOpen] = useState(false)

  const membersByGroup = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const membership of memberships) {
      const current = map.get(membership.group_id) ?? []
      current.push(membership.student_id)
      map.set(membership.group_id, current)
    }
    return map
  }, [memberships])

  const studentsById = useMemo(
    () => new Map(students.map((student) => [student.id, student])),
    [students]
  )

  const profilesByStudentId = useMemo(
    () => new Map(profiles.map((profile) => [profile.student_id, profile])),
    [profiles]
  )

  const groupCount = useMemo(() => countByGroup(memberships), [memberships])
  const effectiveSelectedGroupId = useMemo(() => {
    if (groups.some((group) => group.id === selectedGroupId)) return selectedGroupId
    return groups[0]?.id ?? ""
  }, [groups, selectedGroupId])

  const selectedStudentIds =
    draftGroupSelections[effectiveSelectedGroupId] ??
    membersByGroup.get(effectiveSelectedGroupId) ??
    []

  const selectedGroupName =
    groups.find((group) => group.id === effectiveSelectedGroupId)?.name ?? "Grupo"

  const filteredStudents = useMemo(() => {
    const needle = membersSearch.trim().toLowerCase()
    if (!needle) return students
    return students.filter((student) => student.full_name.toLowerCase().includes(needle))
  }, [students, membersSearch])

  const groupStats = useMemo(() => {
    return groups.map((group) => {
      const memberIds = membersByGroup.get(group.id) ?? []
      const members = memberIds
        .map((studentId) => {
          const student = studentsById.get(studentId)
          if (!student) return null
          return {
            student,
            profile: profilesByStudentId.get(studentId) ?? null,
          }
        })
        .filter((member): member is { student: GroupStudentLite; profile: GroupStudentProfileLite | null } =>
          Boolean(member)
        )

      const activeCount = members.filter((member) => member.student.status === "active").length
      const pausedCount = members.filter((member) => member.student.status === "paused").length
      const inactiveCount = members.filter((member) => member.student.status === "inactive").length
      const riskCount = members.filter((member) => member.profile?.has_risk).length
      const injuryCount = members.filter((member) => member.profile?.injury_active).length
      const ergoOkCount = members.filter(
        (member) => getErgometryState(member.profile?.ergometry_date ?? null) === "ok"
      ).length

      const levelDistribution = LEVELS.map((level) => ({
        level,
        count: members.filter((member) => member.profile?.level === level).length,
      })).filter((item) => item.count > 0)

      return {
        group,
        members,
        activeCount,
        pausedCount,
        inactiveCount,
        riskCount,
        injuryCount,
        ergoOkCount,
        levelDistribution,
      }
    })
  }, [groups, membersByGroup, profilesByStudentId, studentsById])

  function openCreateDialog() {
    setErrorMessage(null)
    setFormState({ name: "", description: "" })
    setFormOpen(true)
  }

  function openEditDialog(group: TrainingGroup) {
    setErrorMessage(null)
    setFormState({
      id: group.id,
      name: group.name,
      description: group.description ?? "",
    })
    setFormOpen(true)
  }

  function handleSaveGroup() {
    setErrorMessage(null)
    startTransition(async () => {
      try {
        if (formState.id) {
          await updateGroup(formState.id, {
            name: formState.name,
            description: formState.description,
          })
        } else {
          await createGroup({
            name: formState.name,
            description: formState.description,
          })
        }
        setFormOpen(false)
        router.refresh()
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : "Error al guardar grupo")
      }
    })
  }

  function handleArchiveGroup(id: string) {
    setErrorMessage(null)
    startTransition(async () => {
      try {
        await archiveGroup(id)
        router.refresh()
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : "Error al archivar grupo")
      }
    })
  }

  function toggleStudentSelection(studentId: string) {
    if (!effectiveSelectedGroupId) return

    setDraftGroupSelections((current) => {
      const currentSelection =
        current[effectiveSelectedGroupId] ??
        membersByGroup.get(effectiveSelectedGroupId) ??
        []
      const nextSelection = currentSelection.includes(studentId)
        ? currentSelection.filter((id) => id !== studentId)
        : [...currentSelection, studentId]

      return {
        ...current,
        [effectiveSelectedGroupId]: nextSelection,
      }
    })
  }

  function handleSaveMembers() {
    if (!effectiveSelectedGroupId) return
    setErrorMessage(null)
    startTransition(async () => {
      try {
        await setGroupMembers(effectiveSelectedGroupId, selectedStudentIds)
        setIsManageDialogOpen(false)
        router.refresh()
      } catch (error) {
        setErrorMessage(
          error instanceof Error ? error.message : "Error al guardar alumnos del grupo"
        )
      }
    })
  }

  return (
    <>
      <div className="flex flex-1 flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold">Grupos</h1>
              <Badge className="bg-orange-100 text-orange-700" variant="outline">
                {groups.length}
              </Badge>
            </div>
            <p className="text-muted-foreground text-sm">
              Organiza alumnos en grupos internos (Norte, Sur, Sede, etc.).
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              onClick={() => {
                if (!selectedGroupId && groups[0]) {
                  setSelectedGroupId(groups[0].id)
                }
                setIsManageDialogOpen(true)
              }}
              size="sm"
              variant="outline"
              disabled={groups.length === 0}
            >
              <Users className="h-4 w-4" />
              Gestionar alumnos
            </Button>
            <Button
              onClick={openCreateDialog}
              size="sm"
              className="bg-orange-500 text-white hover:bg-orange-600"
            >
              <Plus className="h-4 w-4" />
              Nuevo grupo
            </Button>
          </div>
        </div>

        {errorMessage && (
          <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {errorMessage}
          </div>
        )}

        {featureUnavailableReason && (
          <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
            {featureUnavailableReason}
          </div>
        )}

        {groups.length === 0 ? (
          <div className="rounded-md border bg-muted/30 px-4 py-8 text-center">
            <p className="text-muted-foreground mb-3 text-sm">
              Aun no tienes grupos creados.
            </p>
            <Button onClick={openCreateDialog} size="sm">
              Crear primer grupo
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {groupStats.map((entry) => (
              <div key={entry.group.id} className="overflow-hidden rounded-xl border bg-card">
                <div className="border-b p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="rounded-md border border-orange-200 bg-orange-100 p-2">
                        <FolderOpen className="h-5 w-5 text-orange-700" />
                      </div>
                      <div>
                        <h2 className="font-semibold">{entry.group.name}</h2>
                        <p className="text-muted-foreground text-xs">
                          {entry.group.description || "Grupo interno del profesor"}
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-1">
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        onClick={() => openEditDialog(entry.group)}
                        disabled={isPending}
                      >
                        <Pencil className="h-4 w-4" />
                        <span className="sr-only">Editar grupo</span>
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        onClick={() => handleArchiveGroup(entry.group.id)}
                        disabled={isPending}
                      >
                        <Archive className="h-4 w-4" />
                        <span className="sr-only">Archivar grupo</span>
                      </Button>
                    </div>
                  </div>

                  <div className="mt-4 flex items-end justify-between">
                    <p className="text-muted-foreground text-xs">Alumnos asignados</p>
                    <span className="text-3xl font-bold text-orange-600">
                      {groupCount[entry.group.id] ?? 0}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-3">
                    <div className="flex items-center gap-1.5 text-xs">
                      <Users className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-muted-foreground">Activos:</span>
                      <span className="font-medium">{entry.activeCount}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs">
                      <Activity className="h-3.5 w-3.5 text-amber-600" />
                      <span className="text-muted-foreground">Pausados:</span>
                      <span className="font-medium">{entry.pausedCount}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs">
                      <HeartPulse className="h-3.5 w-3.5 text-sky-600" />
                      <span className="text-muted-foreground">Ergo OK:</span>
                      <span className="font-medium">
                        {entry.members.length > 0
                          ? `${Math.round((entry.ergoOkCount / entry.members.length) * 100)}%`
                          : "0%"}
                      </span>
                    </div>
                    {entry.riskCount > 0 && (
                      <div className="flex items-center gap-1.5 text-xs">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                        <span className="font-medium text-amber-700">{entry.riskCount} riesgo</span>
                      </div>
                    )}
                    {entry.injuryCount > 0 && (
                      <div className="flex items-center gap-1.5 text-xs">
                        <Zap className="h-3.5 w-3.5 text-red-600" />
                        <span className="font-medium text-red-700">{entry.injuryCount} lesion</span>
                      </div>
                    )}
                    {entry.inactiveCount > 0 && (
                      <div className="text-muted-foreground text-xs">
                        Inactivos: {entry.inactiveCount}
                      </div>
                    )}
                  </div>

                  {entry.levelDistribution.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {entry.levelDistribution.map((levelItem) => (
                        <Badge
                          key={levelItem.level}
                          className={`${levelBadgeClass[levelItem.level]} text-xs`}
                          variant="outline"
                        >
                          {levelItem.level}: {levelItem.count}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                <div className="max-h-64 overflow-auto">
                  {entry.members.length > 0 ? (
                    entry.members.map(({ student, profile }) => {
                      const ergoState = getErgometryState(profile?.ergometry_date ?? null)

                      return (
                        <div
                          key={student.id}
                          className="flex items-center justify-between border-b px-5 py-2.5 last:border-b-0 hover:bg-muted/30"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium">{student.full_name}</span>
                            {profile?.level && (
                              <span className="text-muted-foreground text-[10px] font-bold">
                                {profile.level}
                              </span>
                            )}
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[10px] ${statusBadgeClass(student.status)}`}
                            >
                              {student.status}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            {profile?.injury_active && <Zap className="h-3.5 w-3.5 text-red-600" />}
                            {profile?.has_risk && (
                              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                            )}
                            {ergoState === "ok" && (
                              <span className="h-2 w-2 rounded-full bg-emerald-500" />
                            )}
                            {ergoState === "soon" && (
                              <span className="h-2 w-2 rounded-full bg-amber-500" />
                            )}
                            {ergoState === "expired" && (
                              <span className="h-2 w-2 rounded-full bg-red-500" />
                            )}
                            {ergoState === "missing" && (
                              <span className="h-2 w-2 rounded-full bg-muted-foreground/40" />
                            )}
                          </div>
                        </div>
                      )
                    })
                  ) : (
                    <div className="text-muted-foreground px-5 py-4 text-sm">
                      Sin alumnos asignados todavia.
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{formState.id ? "Editar grupo" : "Nuevo grupo"}</DialogTitle>
            <DialogDescription>
              Los grupos pertenecen al profesor logueado y sirven para segmentar alumnos.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <label className="text-sm font-medium" htmlFor="group-name">
                Nombre del grupo
              </label>
              <Input
                id="group-name"
                placeholder="Ej: Running Norte"
                value={formState.name}
                onChange={(event) =>
                  setFormState((current) => ({ ...current, name: event.target.value }))
                }
              />
            </div>
            <div className="grid gap-2">
              <label className="text-sm font-medium" htmlFor="group-description">
                Descripcion (opcional)
              </label>
              <Input
                id="group-description"
                placeholder="Ej: Martes y jueves 19hs"
                value={formState.description}
                onChange={(event) =>
                  setFormState((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={isPending}>
              Cancelar
            </Button>
            <Button onClick={handleSaveGroup} disabled={isPending}>
              {isPending ? "Guardando..." : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isManageDialogOpen} onOpenChange={setIsManageDialogOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Gestionar alumnos por grupo</DialogTitle>
            <DialogDescription>
              Un alumno puede estar en varios grupos al mismo tiempo.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <label className="text-sm font-medium" htmlFor="selected-group">
                Grupo
              </label>
              <select
                id="selected-group"
                value={effectiveSelectedGroupId}
                onChange={(event) => setSelectedGroupId(event.target.value)}
                className="h-9 rounded-md border bg-background px-3 text-sm"
              >
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-2">
              <label className="text-sm font-medium" htmlFor="student-search">
                Buscar alumno
              </label>
              <Input
                id="student-search"
                placeholder="Ej: Juan Perez"
                value={membersSearch}
                onChange={(event) => setMembersSearch(event.target.value)}
              />
            </div>

            <div className="rounded-md border">
              <div className="border-b px-3 py-2 text-sm font-medium">
                {selectedGroupName}: {selectedStudentIds.length} seleccionado(s)
              </div>
              <div className="max-h-72 overflow-y-auto px-2 py-1">
                {filteredStudents.length > 0 ? (
                  filteredStudents.map((student) => {
                    const checked = selectedStudentIds.includes(student.id)
                    return (
                      <label
                        key={student.id}
                        className="flex cursor-pointer items-center justify-between rounded px-2 py-2 text-sm hover:bg-muted"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleStudentSelection(student.id)}
                          />
                          <span>{student.full_name}</span>
                        </div>
                        <Badge variant="outline" className="text-xs">
                          {student.status}
                        </Badge>
                      </label>
                    )
                  })
                ) : (
                  <p className="text-muted-foreground px-2 py-4 text-sm">
                    No hay alumnos para mostrar.
                  </p>
                )}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsManageDialogOpen(false)}
              disabled={isPending}
            >
              Cancelar
            </Button>
            <Button onClick={handleSaveMembers} disabled={isPending || !effectiveSelectedGroupId}>
              {isPending ? "Guardando..." : "Guardar asignacion"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
