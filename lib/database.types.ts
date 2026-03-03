export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      mp_accounts: {
        Row: {
          id: string
          professor_id: string
          mp_user_id: string | null
          access_token: string | null
          refresh_token: string | null
          token_expires_at: string | null
          public_key: string | null
          webhook_secret: string | null
          status: "connected" | "disconnected" | "needs_reauth"
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          professor_id: string
          mp_user_id?: string | null
          access_token?: string | null
          refresh_token?: string | null
          token_expires_at?: string | null
          public_key?: string | null
          webhook_secret?: string | null
          status?: "connected" | "disconnected" | "needs_reauth"
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          professor_id?: string
          mp_user_id?: string | null
          access_token?: string | null
          refresh_token?: string | null
          token_expires_at?: string | null
          public_key?: string | null
          webhook_secret?: string | null
          status?: "connected" | "disconnected" | "needs_reauth"
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          id: string
          scope: "saas_professor" | "professor_student"
          professor_id: string
          subscription_id: string
          student_id: string | null
          mp_payment_id: string
          status: string
          amount: number | null
          currency: string | null
          paid_at: string | null
          raw: Json | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          scope: "saas_professor" | "professor_student"
          professor_id: string
          subscription_id: string
          student_id?: string | null
          mp_payment_id: string
          status: string
          amount?: number | null
          currency?: string | null
          paid_at?: string | null
          raw?: Json | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          scope?: "saas_professor" | "professor_student"
          professor_id?: string
          subscription_id?: string
          student_id?: string | null
          mp_payment_id?: string
          status?: string
          amount?: number | null
          currency?: string | null
          paid_at?: string | null
          raw?: Json | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      plans: {
        Row: {
          id: string
          scope: "saas_professor" | "professor_student"
          professor_id: string | null
          name: string
          amount: number
          currency: string
          billing_cycle: "monthly" | "annual"
          mp_plan_id: string | null
          active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          scope: "saas_professor" | "professor_student"
          professor_id?: string | null
          name: string
          amount: number
          currency?: string
          billing_cycle?: "monthly" | "annual"
          mp_plan_id?: string | null
          active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          scope?: "saas_professor" | "professor_student"
          professor_id?: string | null
          name?: string
          amount?: number
          currency?: string
          billing_cycle?: "monthly" | "annual"
          mp_plan_id?: string | null
          active?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      import_runs: {
        Row: {
          id: string
          professor_id: string
          source_filename: string | null
          total_rows: number
          created_count: number
          updated_count: number
          error_count: number
          status: "success" | "error"
          phase: string
          warnings_count: number
          meta: Json | null
          started_at: string
          finished_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          professor_id: string
          source_filename?: string | null
          total_rows?: number
          created_count?: number
          updated_count?: number
          error_count?: number
          status?: "success" | "error"
          phase?: string
          warnings_count?: number
          meta?: Json | null
          started_at?: string
          finished_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          professor_id?: string
          source_filename?: string | null
          total_rows?: number
          created_count?: number
          updated_count?: number
          error_count?: number
          status?: "success" | "error"
          phase?: string
          warnings_count?: number
          meta?: Json | null
          started_at?: string
          finished_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
      import_row_errors: {
        Row: {
          id: string
          import_run_id: string
          professor_id: string
          row_index: number
          error_code: string
          error_message: string
          raw_row: Json | null
          created_at: string
        }
        Insert: {
          id?: string
          import_run_id: string
          professor_id: string
          row_index: number
          error_code: string
          error_message: string
          raw_row?: Json | null
          created_at?: string
        }
        Update: {
          id?: string
          import_run_id?: string
          professor_id?: string
          row_index?: number
          error_code?: string
          error_message?: string
          raw_row?: Json | null
          created_at?: string
        }
        Relationships: []
      }
      professors: {
        Row: {
          id: string
          email: string
          full_name: string | null
          phone: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email: string
          full_name?: string | null
          phone?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string
          full_name?: string | null
          phone?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      students: {
        Row: {
          id: string
          professor_id: string
          full_name: string
          phone: string | null
          email: string | null
          medical_pdf_path: string | null
          status: "active" | "inactive" | "paused"
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          professor_id: string
          full_name: string
          phone?: string | null
          email?: string | null
          medical_pdf_path?: string | null
          status?: "active" | "inactive" | "paused"
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          professor_id?: string
          full_name?: string
          phone?: string | null
          email?: string | null
          medical_pdf_path?: string | null
          status?: "active" | "inactive" | "paused"
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      student_group_memberships: {
        Row: {
          id: string
          professor_id: string
          student_id: string
          group_id: string
          created_at: string
        }
        Insert: {
          id?: string
          professor_id: string
          student_id: string
          group_id: string
          created_at?: string
        }
        Update: {
          id?: string
          professor_id?: string
          student_id?: string
          group_id?: string
          created_at?: string
        }
        Relationships: []
      }
      student_profiles: {
        Row: {
          student_id: string
          professor_id: string
          dni: string | null
          birth_date: string | null
          recorded_age: number | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          level: "A1" | "A2" | "A3" | "B" | "C" | null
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
          raw_payload: Json | null
          created_at: string
          updated_at: string
        }
        Insert: {
          student_id: string
          professor_id: string
          dni?: string | null
          birth_date?: string | null
          recorded_age?: number | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          level?: "A1" | "A2" | "A3" | "B" | "C" | null
          risk_factors?: string | null
          has_risk?: boolean
          ergometry_date?: string | null
          fp_completed?: boolean
          parq_completed?: boolean
          cc_completed?: boolean
          injuries_text?: string | null
          injury_active?: boolean
          injury_tags?: string[] | null
          source?: string | null
          raw_payload?: Json | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          student_id?: string
          professor_id?: string
          dni?: string | null
          birth_date?: string | null
          recorded_age?: number | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          level?: "A1" | "A2" | "A3" | "B" | "C" | null
          risk_factors?: string | null
          has_risk?: boolean
          ergometry_date?: string | null
          fp_completed?: boolean
          parq_completed?: boolean
          cc_completed?: boolean
          injuries_text?: string | null
          injury_active?: boolean
          injury_tags?: string[] | null
          source?: string | null
          raw_payload?: Json | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          id: string
          scope: "saas_professor" | "professor_student"
          subscriber_user_id: string | null
          professor_id: string
          student_id: string | null
          plan_id: string | null
          mp_subscription_id: string
          mp_account_id: string | null
          status: "pending" | "active" | "cancelled" | "paused" | "expired"
          pricing_mode: "adhoc" | "plan"
          plan_snapshot_name: string | null
          plan_snapshot_amount: number | null
          plan_snapshot_currency: string | null
          billing_cycle: "monthly" | "annual"
          payer_email: string
          external_reference: Json | null
          checkout_init_point: string | null
          current_period_end: string | null
          next_billing_date: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          scope: "saas_professor" | "professor_student"
          subscriber_user_id?: string | null
          professor_id: string
          student_id?: string | null
          plan_id?: string | null
          mp_subscription_id: string
          mp_account_id?: string | null
          status?: "pending" | "active" | "cancelled" | "paused" | "expired"
          pricing_mode?: "adhoc" | "plan"
          plan_snapshot_name?: string | null
          plan_snapshot_amount?: number | null
          plan_snapshot_currency?: string | null
          billing_cycle?: "monthly" | "annual"
          payer_email?: string
          external_reference?: Json | null
          checkout_init_point?: string | null
          current_period_end?: string | null
          next_billing_date?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          scope?: "saas_professor" | "professor_student"
          subscriber_user_id?: string | null
          professor_id?: string
          student_id?: string | null
          plan_id?: string | null
          mp_subscription_id?: string
          mp_account_id?: string | null
          status?: "pending" | "active" | "cancelled" | "paused" | "expired"
          pricing_mode?: "adhoc" | "plan"
          plan_snapshot_name?: string | null
          plan_snapshot_amount?: number | null
          plan_snapshot_currency?: string | null
          billing_cycle?: "monthly" | "annual"
          payer_email?: string
          external_reference?: Json | null
          checkout_init_point?: string | null
          current_period_end?: string | null
          next_billing_date?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      training_groups: {
        Row: {
          id: string
          professor_id: string
          name: string
          description: string | null
          active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          professor_id: string
          name: string
          description?: string | null
          active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          professor_id?: string
          name?: string
          description?: string | null
          active?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}
