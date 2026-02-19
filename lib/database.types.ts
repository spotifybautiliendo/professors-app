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
          status?: "connected" | "disconnected" | "needs_reauth"
          created_at?: string
          updated_at?: string
        }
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
      }
      students: {
        Row: {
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
        Insert: {
          id?: string
          professor_id: string
          full_name: string
          phone?: string | null
          email?: string | null
          medical_pdf_path?: string | null
          status?: 'active' | 'inactive'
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
          status?: 'active' | 'inactive'
          created_at?: string
          updated_at?: string
        }
      }
      subscriptions: {
        Row: {
          id: string
          scope: "saas_professor" | "professor_student"
          subscriber_user_id: string | null
          professor_id: string
          student_id: string | null
          plan_id: string
          mp_subscription_id: string
          mp_account_id: string | null
          status: "pending" | "active" | "cancelled" | "paused" | "expired"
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
          plan_id: string
          mp_subscription_id: string
          mp_account_id?: string | null
          status?: "pending" | "active" | "cancelled" | "paused" | "expired"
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
          plan_id?: string
          mp_subscription_id?: string
          mp_account_id?: string | null
          status?: "pending" | "active" | "cancelled" | "paused" | "expired"
          current_period_end?: string | null
          next_billing_date?: string | null
          created_at?: string
          updated_at?: string
        }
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
  }
}
