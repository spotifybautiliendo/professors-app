export type StudentStatus = "active" | "inactive" | "paused"

export type StudentLevel = "A1" | "A2" | "A3" | "B" | "C" | null

export interface StudentProfile {
  student_id: string
  professor_id: string
  dni: string | null
  birth_date: string | null
  recorded_age: number | null
  emergency_contact_name: string | null
  emergency_contact_phone: string | null
  level: StudentLevel
  risk_factors: string | null
  has_risk: boolean
  ergometry_date: string | null
  fp_completed: boolean
  parq_completed: boolean
  cc_completed: boolean
  injuries_text: string | null
  injury_active: boolean
  injury_tags: string[] | null
  source: string | null
  raw_payload: Record<string, unknown> | null
  created_at: string
  updated_at: string
}

export interface Student {
  id: string
  professor_id: string
  full_name: string
  phone: string | null
  email: string | null
  medical_pdf_path: string | null
  status: StudentStatus
  created_at: string
  updated_at: string
  profile?: StudentProfile | null
}

export type StudentProfileEditableData = Partial<
  Pick<
    StudentProfile,
    | "dni"
    | "birth_date"
    | "recorded_age"
    | "emergency_contact_name"
    | "emergency_contact_phone"
    | "level"
    | "risk_factors"
    | "has_risk"
    | "ergometry_date"
    | "fp_completed"
    | "parq_completed"
    | "cc_completed"
    | "injuries_text"
    | "injury_active"
    | "injury_tags"
  >
>

export type CreateStudentData = Pick<Student, "full_name"> &
  Partial<Pick<Student, "phone" | "email" | "status" | "medical_pdf_path">> & {
    profile?: StudentProfileEditableData
  }

export type UpdateStudentData = Partial<
  Pick<Student, "full_name" | "phone" | "email" | "status" | "medical_pdf_path">
> & {
  profile?: StudentProfileEditableData
}
