export interface Student {
  id: string
  professor_id: string
  full_name: string
  phone: string | null
  email: string | null
  medical_pdf_path: string | null
  status: 'active' | 'inactive'
  created_at: string
  updated_at: string
}

export type CreateStudentData = Pick<Student, 'full_name'> &
  Partial<Pick<Student, 'phone' | 'email'>>

export type UpdateStudentData = Partial<CreateStudentData>
