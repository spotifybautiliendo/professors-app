export interface TrainingGroup {
  id: string
  professor_id: string
  name: string
  description: string | null
  active: boolean
  created_at: string
  updated_at: string
}

export interface StudentGroupMembership {
  id: string
  professor_id: string
  student_id: string
  group_id: string
  created_at: string
}

export interface GroupStudentLite {
  id: string
  full_name: string
  status: "active" | "inactive" | "paused"
}

export interface GroupStudentProfileLite {
  student_id: string
  level: "A1" | "A2" | "A3" | "B" | "C" | null
  has_risk: boolean
  injury_active: boolean
  ergometry_date: string | null
}
