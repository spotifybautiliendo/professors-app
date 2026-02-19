import { getStudents } from "./actions"
import { AlumnosClient } from "@/components/alumnos/alumnos-client"

export default async function AlumnosPage() {
  const students = await getStudents()

  return <AlumnosClient students={students} />
}
