
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "admin_staff_audit_log": {
                  Row: {
                    "actor_profile_id": string,"created_at": string,"id": string,"next_state": Json | null,"operation": string,"previous_state": Json | null,"target_profile_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_profile_id": string,"created_at"?: string,"id"?: string,"next_state"?: Json | null,"operation": string,"previous_state"?: Json | null,"target_profile_id": string
                  }
                  Update: {
                    "actor_profile_id"?: string,"created_at"?: string,"id"?: string,"next_state"?: Json | null,"operation"?: string,"previous_state"?: Json | null,"target_profile_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"admin_staff_members": {
                  Row: {
                    "created_at": string,"department": string | null,"id": string,"notes": string | null,"permissions": (string)[],"profile_id": string,"status": string,"sub_role": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"department"?: string | null,"id"?: string,"notes"?: string | null,"permissions"?: (string)[],"profile_id": string,"status"?: string,"sub_role"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"department"?: string | null,"id"?: string,"notes"?: string | null,"permissions"?: (string)[],"profile_id"?: string,"status"?: string,"sub_role"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "admin_staff_members_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "candidate_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "admin_staff_members_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"application_stage_events": {
                  Row: {
                    "actor_id": string | null,"application_id": string,"company_id": string | null,"created_at": string,"id": string,"next_status": string,"previous_status": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"application_id": string,"company_id"?: string | null,"created_at"?: string,"id"?: string,"next_status": string,"previous_status"?: string | null
                  }
                  Update: {
                    "actor_id"?: string | null,"application_id"?: string,"company_id"?: string | null,"created_at"?: string,"id"?: string,"next_status"?: string,"previous_status"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "application_stage_events_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "candidate_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "application_stage_events_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "application_stage_events_application_id_fkey"
      columns: ["application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "application_stage_events_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "application_stage_events_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"applications": {
                  Row: {
                    "applied_at": string,"candidate_id": string,"company_id": string | null,"hired_at": string | null,"id": string,"interview_details": Json | null,"interview_status": string | null,"notes": string | null,"rating": number | null,"scheduled_interview_at": string | null,"status": string,"updated_at": string,"vacancy_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "applied_at"?: string,"candidate_id": string,"company_id"?: string | null,"hired_at"?: string | null,"id"?: string,"interview_details"?: Json | null,"interview_status"?: string | null,"notes"?: string | null,"rating"?: number | null,"scheduled_interview_at"?: string | null,"status"?: string,"updated_at"?: string,"vacancy_id": string
                  }
                  Update: {
                    "applied_at"?: string,"candidate_id"?: string,"company_id"?: string | null,"hired_at"?: string | null,"id"?: string,"interview_details"?: Json | null,"interview_status"?: string | null,"notes"?: string | null,"rating"?: number | null,"scheduled_interview_at"?: string | null,"status"?: string,"updated_at"?: string,"vacancy_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "applications_candidate_id_fkey"
      columns: ["candidate_id"]
isOneToOne: false
      referencedRelation: "candidate_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_vacancy_id_fkey"
      columns: ["vacancy_id"]
isOneToOne: false
      referencedRelation: "vacancies"
      referencedColumns: ["id"]
    }
                  ]
                },"arco_requests": {
                  Row: {
                    "created_at": string,"id": string,"ip_address": string | null,"metadata": Json | null,"reason": string | null,"request_type": string,"status": string,"updated_at": string,"user_agent": string | null,"user_email": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"ip_address"?: string | null,"metadata"?: Json | null,"reason"?: string | null,"request_type"?: string,"status"?: string,"updated_at"?: string,"user_agent"?: string | null,"user_email": string,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"ip_address"?: string | null,"metadata"?: Json | null,"reason"?: string | null,"request_type"?: string,"status"?: string,"updated_at"?: string,"user_agent"?: string | null,"user_email"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"candidate_certifications": {
                  Row: {
                    "candidate_id": string,"created_at": string,"credential_url": string | null,"id": string,"issue_date": string | null,"issuer": string,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "candidate_id": string,"created_at"?: string,"credential_url"?: string | null,"id"?: string,"issue_date"?: string | null,"issuer": string,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "candidate_id"?: string,"created_at"?: string,"credential_url"?: string | null,"id"?: string,"issue_date"?: string | null,"issuer"?: string,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "candidate_certifications_candidate_id_fkey"
      columns: ["candidate_id"]
isOneToOne: false
      referencedRelation: "candidate_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"candidate_educations": {
                  Row: {
                    "candidate_id": string,"created_at": string,"degree": string,"end_date": string | null,"field_of_study": string | null,"id": string,"institution": string,"is_current": boolean,"start_date": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "candidate_id": string,"created_at"?: string,"degree": string,"end_date"?: string | null,"field_of_study"?: string | null,"id"?: string,"institution": string,"is_current"?: boolean,"start_date"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "candidate_id"?: string,"created_at"?: string,"degree"?: string,"end_date"?: string | null,"field_of_study"?: string | null,"id"?: string,"institution"?: string,"is_current"?: boolean,"start_date"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "candidate_educations_candidate_id_fkey"
      columns: ["candidate_id"]
isOneToOne: false
      referencedRelation: "candidate_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"candidate_experiences": {
                  Row: {
                    "achievements": string | null,"candidate_id": string,"company_name": string,"created_at": string,"description": string | null,"end_date": string | null,"id": string,"is_current": boolean,"position": string,"start_date": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "achievements"?: string | null,"candidate_id": string,"company_name": string,"created_at"?: string,"description"?: string | null,"end_date"?: string | null,"id"?: string,"is_current"?: boolean,"position": string,"start_date": string,"updated_at"?: string
                  }
                  Update: {
                    "achievements"?: string | null,"candidate_id"?: string,"company_name"?: string,"created_at"?: string,"description"?: string | null,"end_date"?: string | null,"id"?: string,"is_current"?: boolean,"position"?: string,"start_date"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "candidate_experiences_candidate_id_fkey"
      columns: ["candidate_id"]
isOneToOne: false
      referencedRelation: "candidate_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"candidate_languages": {
                  Row: {
                    "candidate_id": string,"created_at": string,"id": string,"language": string,"level": string
                  }
                  ComputedFields: never
                  Insert: {
                    "candidate_id": string,"created_at"?: string,"id"?: string,"language": string,"level"?: string
                  }
                  Update: {
                    "candidate_id"?: string,"created_at"?: string,"id"?: string,"language"?: string,"level"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "candidate_languages_candidate_id_fkey"
      columns: ["candidate_id"]
isOneToOne: false
      referencedRelation: "candidate_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"candidate_private_profiles": {
                  Row: {
                    "address_exterior_number": string | null,"address_interior_number": string | null,"address_municipality": string | null,"address_neighborhood": string | null,"address_postal_code": string | null,"address_state": string | null,"address_street": string | null,"birth_date": string | null,"cedula_profesional": string | null,"created_at": string,"curp": string | null,"elector_key": string | null,"gender": string | null,"id": string,"ine_qr_payload": string | null,"ine_validity_year": number | null,"ine_verified_at": string | null,"rfc": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address_exterior_number"?: string | null,"address_interior_number"?: string | null,"address_municipality"?: string | null,"address_neighborhood"?: string | null,"address_postal_code"?: string | null,"address_state"?: string | null,"address_street"?: string | null,"birth_date"?: string | null,"cedula_profesional"?: string | null,"created_at"?: string,"curp"?: string | null,"elector_key"?: string | null,"gender"?: string | null,"id": string,"ine_qr_payload"?: string | null,"ine_validity_year"?: number | null,"ine_verified_at"?: string | null,"rfc"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "address_exterior_number"?: string | null,"address_interior_number"?: string | null,"address_municipality"?: string | null,"address_neighborhood"?: string | null,"address_postal_code"?: string | null,"address_state"?: string | null,"address_street"?: string | null,"birth_date"?: string | null,"cedula_profesional"?: string | null,"created_at"?: string,"curp"?: string | null,"elector_key"?: string | null,"gender"?: string | null,"id"?: string,"ine_qr_payload"?: string | null,"ine_validity_year"?: number | null,"ine_verified_at"?: string | null,"rfc"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "candidate_private_profiles_id_fkey"
      columns: ["id"]
isOneToOne: true
      referencedRelation: "candidate_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "candidate_private_profiles_id_fkey"
      columns: ["id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"candidate_profiles": {
                  Row: {
                    "bio": string | null,"candidate_type": Database["public"]['Enums']["candidate_type"],"certifications": Json | null,"created_at": string,"education": Json | null,"experience": Json | null,"headline": string | null,"id": string,"job_alerts_enabled": boolean | null,"languages": Json | null,"portfolio_links": Json | null,"preferred_zone": string | null,"skills": (string)[] | null,"social_links": Json | null,"specialization_area": string | null,"trade_description": string | null,"updated_at": string,"years_experience": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "bio"?: string | null,"candidate_type"?: Database["public"]['Enums']["candidate_type"],"certifications"?: Json | null,"created_at"?: string,"education"?: Json | null,"experience"?: Json | null,"headline"?: string | null,"id": string,"job_alerts_enabled"?: boolean | null,"languages"?: Json | null,"portfolio_links"?: Json | null,"preferred_zone"?: string | null,"skills"?: (string)[] | null,"social_links"?: Json | null,"specialization_area"?: string | null,"trade_description"?: string | null,"updated_at"?: string,"years_experience"?: number | null
                  }
                  Update: {
                    "bio"?: string | null,"candidate_type"?: Database["public"]['Enums']["candidate_type"],"certifications"?: Json | null,"created_at"?: string,"education"?: Json | null,"experience"?: Json | null,"headline"?: string | null,"id"?: string,"job_alerts_enabled"?: boolean | null,"languages"?: Json | null,"portfolio_links"?: Json | null,"preferred_zone"?: string | null,"skills"?: (string)[] | null,"social_links"?: Json | null,"specialization_area"?: string | null,"trade_description"?: string | null,"updated_at"?: string,"years_experience"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "candidate_profiles_id_fkey"
      columns: ["id"]
isOneToOne: true
      referencedRelation: "candidate_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "candidate_profiles_id_fkey"
      columns: ["id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"company_attendance": {
                  Row: {
                    "break_end_time": string | null,"break_start_time": string | null,"check_in_accuracy": number | null,"check_in_distance_meters": number | null,"check_in_lat": number | null,"check_in_lng": number | null,"check_in_method": string,"check_in_time": string | null,"check_out_time": string | null,"company_id": string,"created_at": string,"delay_minutes": number,"early_departure_minutes": number,"employee_id": string,"id": string,"justification_comments": string | null,"justification_evidence_url": string | null,"justification_label": string | null,"justification_reason_type": string | null,"justification_reviewed_at": string | null,"justification_reviewed_by": string | null,"justification_status": string | null,"justification_submitted_at": string | null,"notes": string | null,"overtime_hours": number,"overtime_notes": string | null,"overtime_rate_type": string | null,"overtime_status": string | null,"scheduled_check_in": string,"scheduled_check_out": string,"status": string,"updated_at": string,"work_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "break_end_time"?: string | null,"break_start_time"?: string | null,"check_in_accuracy"?: number | null,"check_in_distance_meters"?: number | null,"check_in_lat"?: number | null,"check_in_lng"?: number | null,"check_in_method"?: string,"check_in_time"?: string | null,"check_out_time"?: string | null,"company_id": string,"created_at"?: string,"delay_minutes"?: number,"early_departure_minutes"?: number,"employee_id": string,"id"?: string,"justification_comments"?: string | null,"justification_evidence_url"?: string | null,"justification_label"?: string | null,"justification_reason_type"?: string | null,"justification_reviewed_at"?: string | null,"justification_reviewed_by"?: string | null,"justification_status"?: string | null,"justification_submitted_at"?: string | null,"notes"?: string | null,"overtime_hours"?: number,"overtime_notes"?: string | null,"overtime_rate_type"?: string | null,"overtime_status"?: string | null,"scheduled_check_in"?: string,"scheduled_check_out"?: string,"status"?: string,"updated_at"?: string,"work_date": string
                  }
                  Update: {
                    "break_end_time"?: string | null,"break_start_time"?: string | null,"check_in_accuracy"?: number | null,"check_in_distance_meters"?: number | null,"check_in_lat"?: number | null,"check_in_lng"?: number | null,"check_in_method"?: string,"check_in_time"?: string | null,"check_out_time"?: string | null,"company_id"?: string,"created_at"?: string,"delay_minutes"?: number,"early_departure_minutes"?: number,"employee_id"?: string,"id"?: string,"justification_comments"?: string | null,"justification_evidence_url"?: string | null,"justification_label"?: string | null,"justification_reason_type"?: string | null,"justification_reviewed_at"?: string | null,"justification_reviewed_by"?: string | null,"justification_status"?: string | null,"justification_submitted_at"?: string | null,"notes"?: string | null,"overtime_hours"?: number,"overtime_notes"?: string | null,"overtime_rate_type"?: string | null,"overtime_status"?: string | null,"scheduled_check_in"?: string,"scheduled_check_out"?: string,"status"?: string,"updated_at"?: string,"work_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "company_attendance_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_attendance_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_attendance_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "company_employees"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fk_attendance_employee_tenant"
      columns: ["employee_id","company_id"]
isOneToOne: false
      referencedRelation: "company_employees"
      referencedColumns: ["id","company_id"]
    }
                  ]
                },"company_branches": {
                  Row: {
                    "address": string,"company_id": string,"created_at": string,"id": string,"is_headquarters": boolean,"lat": number | null,"lng": number | null,"name": string,"phone": string | null,"radius_meters": number,"source_hash": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address": string,"company_id": string,"created_at"?: string,"id"?: string,"is_headquarters"?: boolean,"lat"?: number | null,"lng"?: number | null,"name": string,"phone"?: string | null,"radius_meters"?: number,"source_hash"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string,"company_id"?: string,"created_at"?: string,"id"?: string,"is_headquarters"?: boolean,"lat"?: number | null,"lng"?: number | null,"name"?: string,"phone"?: string | null,"radius_meters"?: number,"source_hash"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "company_branches_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_branches_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"company_contracts": {
                  Row: {
                    "application_id": string | null,"candidate_id": string | null,"company_id": string,"company_signature_url": string | null,"company_signed": boolean,"company_signed_at": string | null,"contract_type": string,"created_at": string,"department": string,"document_sha256": string | null,"employee_id": string | null,"employee_name": string | null,"employee_signature_url": string | null,"employee_signed": boolean,"employee_signed_at": string | null,"end_date": string | null,"folio": string,"id": string,"job_title": string,"notes": string | null,"payment_frequency": string,"salary": number,"start_date": string,"status": string,"template_type": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id"?: string | null,"candidate_id"?: string | null,"company_id": string,"company_signature_url"?: string | null,"company_signed"?: boolean,"company_signed_at"?: string | null,"contract_type": string,"created_at"?: string,"department": string,"document_sha256"?: string | null,"employee_id"?: string | null,"employee_name"?: string | null,"employee_signature_url"?: string | null,"employee_signed"?: boolean,"employee_signed_at"?: string | null,"end_date"?: string | null,"folio": string,"id"?: string,"job_title": string,"notes"?: string | null,"payment_frequency"?: string,"salary": number,"start_date": string,"status"?: string,"template_type"?: string,"updated_at"?: string
                  }
                  Update: {
                    "application_id"?: string | null,"candidate_id"?: string | null,"company_id"?: string,"company_signature_url"?: string | null,"company_signed"?: boolean,"company_signed_at"?: string | null,"contract_type"?: string,"created_at"?: string,"department"?: string,"document_sha256"?: string | null,"employee_id"?: string | null,"employee_name"?: string | null,"employee_signature_url"?: string | null,"employee_signed"?: boolean,"employee_signed_at"?: string | null,"end_date"?: string | null,"folio"?: string,"id"?: string,"job_title"?: string,"notes"?: string | null,"payment_frequency"?: string,"salary"?: number,"start_date"?: string,"status"?: string,"template_type"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "company_contracts_application_id_fkey"
      columns: ["application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_contracts_candidate_id_fkey"
      columns: ["candidate_id"]
isOneToOne: false
      referencedRelation: "candidate_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_contracts_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_contracts_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_contracts_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "company_employees"
      referencedColumns: ["id"]
    }
                  ]
                },"company_departments": {
                  Row: {
                    "color": string | null,"company_id": string,"created_at": string,"description": string | null,"id": string,"is_active": boolean,"manager_name": string | null,"manager_user_id": string | null,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "color"?: string | null,"company_id": string,"created_at"?: string,"description"?: string | null,"id"?: string,"is_active"?: boolean,"manager_name"?: string | null,"manager_user_id"?: string | null,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "color"?: string | null,"company_id"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"is_active"?: boolean,"manager_name"?: string | null,"manager_user_id"?: string | null,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "company_departments_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_departments_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"company_employees": {
                  Row: {
                    "avatar_url": string | null,"bank_name": string | null,"base_salary_monthly": number | null,"clabe_account": string | null,"company_id": string,"created_at": string,"curp": string | null,"department": string | null,"department_id": string | null,"email": string | null,"emergency_contact": Json | null,"employee_code": string | null,"employee_id": string | null,"fiscal_zip": string | null,"full_name": string,"hire_date": string | null,"id": string,"infonavit_credit_number": string | null,"infonavit_discount_type": string | null,"infonavit_discount_value": number | null,"is_unionized": boolean,"job_title": string,"notes": string | null,"nss": string | null,"payment_frequency": string | null,"phone": string | null,"rfc": string | null,"sat_bank_code": string | null,"sat_contract_type": string | null,"sat_regime_type": string | null,"sat_risk_class": string | null,"sat_state_code": string | null,"sat_workday_type": string | null,"sbc_daily": number | null,"status": Database["public"]['Enums']["employee_status"],"termination_date": string | null,"termination_reason": string | null,"updated_at": string,"work_schedule": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"bank_name"?: string | null,"base_salary_monthly"?: number | null,"clabe_account"?: string | null,"company_id": string,"created_at"?: string,"curp"?: string | null,"department"?: string | null,"department_id"?: string | null,"email"?: string | null,"emergency_contact"?: Json | null,"employee_code"?: string | null,"employee_id"?: string | null,"fiscal_zip"?: string | null,"full_name"?: string,"hire_date"?: string | null,"id"?: string,"infonavit_credit_number"?: string | null,"infonavit_discount_type"?: string | null,"infonavit_discount_value"?: number | null,"is_unionized"?: boolean,"job_title": string,"notes"?: string | null,"nss"?: string | null,"payment_frequency"?: string | null,"phone"?: string | null,"rfc"?: string | null,"sat_bank_code"?: string | null,"sat_contract_type"?: string | null,"sat_regime_type"?: string | null,"sat_risk_class"?: string | null,"sat_state_code"?: string | null,"sat_workday_type"?: string | null,"sbc_daily"?: number | null,"status"?: Database["public"]['Enums']["employee_status"],"termination_date"?: string | null,"termination_reason"?: string | null,"updated_at"?: string,"work_schedule"?: string | null
                  }
                  Update: {
                    "avatar_url"?: string | null,"bank_name"?: string | null,"base_salary_monthly"?: number | null,"clabe_account"?: string | null,"company_id"?: string,"created_at"?: string,"curp"?: string | null,"department"?: string | null,"department_id"?: string | null,"email"?: string | null,"emergency_contact"?: Json | null,"employee_code"?: string | null,"employee_id"?: string | null,"fiscal_zip"?: string | null,"full_name"?: string,"hire_date"?: string | null,"id"?: string,"infonavit_credit_number"?: string | null,"infonavit_discount_type"?: string | null,"infonavit_discount_value"?: number | null,"is_unionized"?: boolean,"job_title"?: string,"notes"?: string | null,"nss"?: string | null,"payment_frequency"?: string | null,"phone"?: string | null,"rfc"?: string | null,"sat_bank_code"?: string | null,"sat_contract_type"?: string | null,"sat_regime_type"?: string | null,"sat_risk_class"?: string | null,"sat_state_code"?: string | null,"sat_workday_type"?: string | null,"sbc_daily"?: number | null,"status"?: Database["public"]['Enums']["employee_status"],"termination_date"?: string | null,"termination_reason"?: string | null,"updated_at"?: string,"work_schedule"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "company_employees_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_employees_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_employees_department_id_fkey"
      columns: ["department_id"]
isOneToOne: false
      referencedRelation: "company_departments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_employees_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "candidate_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"company_evaluations": {
                  Row: {
                    "attendance_score": number,"avatar_url": string | null,"average_score": number,"comments": string | null,"company_id": string,"created_at": string,"customer_service_score": number,"department": string | null,"development_plan": string | null,"employee_id": string | null,"employee_name": string,"evaluation_date": string,"evaluator_id": string | null,"evaluator_name": string,"evaluator_relation": string,"evaluator_role": string | null,"goals_achieved": string | null,"goals_score": number,"growth_areas": Json | null,"id": string,"job_title": string | null,"nine_box_quadrant": string | null,"period": string,"potential_score": number,"productivity_score": number,"punctuality_score": number,"status": string,"strengths": Json | null,"teamwork_score": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attendance_score"?: number,"avatar_url"?: string | null,"average_score"?: number,"comments"?: string | null,"company_id": string,"created_at"?: string,"customer_service_score"?: number,"department"?: string | null,"development_plan"?: string | null,"employee_id"?: string | null,"employee_name": string,"evaluation_date"?: string,"evaluator_id"?: string | null,"evaluator_name": string,"evaluator_relation"?: string,"evaluator_role"?: string | null,"goals_achieved"?: string | null,"goals_score"?: number,"growth_areas"?: Json | null,"id"?: string,"job_title"?: string | null,"nine_box_quadrant"?: string | null,"period": string,"potential_score"?: number,"productivity_score"?: number,"punctuality_score"?: number,"status"?: string,"strengths"?: Json | null,"teamwork_score"?: number,"updated_at"?: string
                  }
                  Update: {
                    "attendance_score"?: number,"avatar_url"?: string | null,"average_score"?: number,"comments"?: string | null,"company_id"?: string,"created_at"?: string,"customer_service_score"?: number,"department"?: string | null,"development_plan"?: string | null,"employee_id"?: string | null,"employee_name"?: string,"evaluation_date"?: string,"evaluator_id"?: string | null,"evaluator_name"?: string,"evaluator_relation"?: string,"evaluator_role"?: string | null,"goals_achieved"?: string | null,"goals_score"?: number,"growth_areas"?: Json | null,"id"?: string,"job_title"?: string | null,"nine_box_quadrant"?: string | null,"period"?: string,"potential_score"?: number,"productivity_score"?: number,"punctuality_score"?: number,"status"?: string,"strengths"?: Json | null,"teamwork_score"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "company_evaluations_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_evaluations_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_evaluations_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "company_employees"
      referencedColumns: ["id"]
    }
                  ]
                },"company_incidents": {
                  Row: {
                    "acknowledged_at": string | null,"category": string,"category_label": string | null,"clarification_deadline": string | null,"company_id": string,"complemento_empresa": number | null,"created_at": string,"department": string | null,"description": string,"dias_amparados": number | null,"employee_id": string | null,"employee_name": string,"employee_statement": string | null,"employee_statement_at": string | null,"evidence_file_name": string | null,"evidence_type": string | null,"evidence_url": string | null,"folio_imss": string | null,"id": string,"incident_date": string,"job_title": string | null,"notified_at": string | null,"ramo_imss": string | null,"resolution_notes": string | null,"responsible_supervisor": string | null,"severity": string,"status": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "acknowledged_at"?: string | null,"category": string,"category_label"?: string | null,"clarification_deadline"?: string | null,"company_id": string,"complemento_empresa"?: number | null,"created_at"?: string,"department"?: string | null,"description": string,"dias_amparados"?: number | null,"employee_id"?: string | null,"employee_name": string,"employee_statement"?: string | null,"employee_statement_at"?: string | null,"evidence_file_name"?: string | null,"evidence_type"?: string | null,"evidence_url"?: string | null,"folio_imss"?: string | null,"id"?: string,"incident_date"?: string,"job_title"?: string | null,"notified_at"?: string | null,"ramo_imss"?: string | null,"resolution_notes"?: string | null,"responsible_supervisor"?: string | null,"severity"?: string,"status"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "acknowledged_at"?: string | null,"category"?: string,"category_label"?: string | null,"clarification_deadline"?: string | null,"company_id"?: string,"complemento_empresa"?: number | null,"created_at"?: string,"department"?: string | null,"description"?: string,"dias_amparados"?: number | null,"employee_id"?: string | null,"employee_name"?: string,"employee_statement"?: string | null,"employee_statement_at"?: string | null,"evidence_file_name"?: string | null,"evidence_type"?: string | null,"evidence_url"?: string | null,"folio_imss"?: string | null,"id"?: string,"incident_date"?: string,"job_title"?: string | null,"notified_at"?: string | null,"ramo_imss"?: string | null,"resolution_notes"?: string | null,"responsible_supervisor"?: string | null,"severity"?: string,"status"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "company_incidents_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_incidents_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_incidents_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "company_employees"
      referencedColumns: ["id"]
    }
                  ]
                },"company_invoices": {
                  Row: {
                    "amount": number,"company_id": string,"created_at": string,"currency": string,"external_transaction_id": string | null,"id": string,"payment_method": string | null,"plan_name": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount"?: number,"company_id": string,"created_at"?: string,"currency"?: string,"external_transaction_id"?: string | null,"id"?: string,"payment_method"?: string | null,"plan_name": string,"status"?: string
                  }
                  Update: {
                    "amount"?: number,"company_id"?: string,"created_at"?: string,"currency"?: string,"external_transaction_id"?: string | null,"id"?: string,"payment_method"?: string | null,"plan_name"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "company_invoices_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_invoices_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"company_leaves": {
                  Row: {
                    "candidate_id": string | null,"company_id": string,"created_at": string,"employee_id": string | null,"end_date": string,"id": string,"incident_id": string | null,"reason": string | null,"rejection_reason": string | null,"request_type": string,"reviewed_at": string | null,"reviewed_by": string | null,"start_date": string,"status": string,"total_working_days": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "candidate_id"?: string | null,"company_id": string,"created_at"?: string,"employee_id"?: string | null,"end_date": string,"id"?: string,"incident_id"?: string | null,"reason"?: string | null,"rejection_reason"?: string | null,"request_type": string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"start_date": string,"status"?: string,"total_working_days": number,"updated_at"?: string
                  }
                  Update: {
                    "candidate_id"?: string | null,"company_id"?: string,"created_at"?: string,"employee_id"?: string | null,"end_date"?: string,"id"?: string,"incident_id"?: string | null,"reason"?: string | null,"rejection_reason"?: string | null,"request_type"?: string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"start_date"?: string,"status"?: string,"total_working_days"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "company_leaves_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_leaves_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_leaves_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "company_employees"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_leaves_incident_id_fkey"
      columns: ["incident_id"]
isOneToOne: false
      referencedRelation: "company_incidents"
      referencedColumns: ["id"]
    }
                  ]
                },"company_members": {
                  Row: {
                    "company_id": string,"created_at": string,"id": string,"role": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"id"?: string,"role"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"id"?: string,"role"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "company_members_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_members_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "candidate_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"company_nom035_surveys": {
                  Row: {
                    "action_plan": string | null,"activity_factors_score": number,"company_id": string,"created_at": string,"department": string | null,"employee_id": string | null,"employee_name": string,"environment_score": number,"guide_type": string,"id": string,"job_title": string | null,"leadership_relations_score": number,"organizational_climate_score": number,"risk_level": string,"status": string,"survey_date": string,"time_organization_score": number,"total_score": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action_plan"?: string | null,"activity_factors_score"?: number,"company_id": string,"created_at"?: string,"department"?: string | null,"employee_id"?: string | null,"employee_name": string,"environment_score"?: number,"guide_type"?: string,"id"?: string,"job_title"?: string | null,"leadership_relations_score"?: number,"organizational_climate_score"?: number,"risk_level"?: string,"status"?: string,"survey_date"?: string,"time_organization_score"?: number,"total_score"?: number,"updated_at"?: string
                  }
                  Update: {
                    "action_plan"?: string | null,"activity_factors_score"?: number,"company_id"?: string,"created_at"?: string,"department"?: string | null,"employee_id"?: string | null,"employee_name"?: string,"environment_score"?: number,"guide_type"?: string,"id"?: string,"job_title"?: string | null,"leadership_relations_score"?: number,"organizational_climate_score"?: number,"risk_level"?: string,"status"?: string,"survey_date"?: string,"time_organization_score"?: number,"total_score"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "company_nom035_surveys_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_nom035_surveys_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_nom035_surveys_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "company_employees"
      referencedColumns: ["id"]
    }
                  ]
                },"company_pac_configs": {
                  Row: {
                    "company_id": string,"created_at": string,"csd_status": string,"csd_valid_until": string | null,"default_payroll_series": string,"environment": string,"facturapi_organization_id": string | null,"is_active": boolean,"manifiesto_signed_at": string | null,"next_payroll_folio": number,"provider": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"csd_status"?: string,"csd_valid_until"?: string | null,"default_payroll_series"?: string,"environment"?: string,"facturapi_organization_id"?: string | null,"is_active"?: boolean,"manifiesto_signed_at"?: string | null,"next_payroll_folio"?: number,"provider"?: string,"updated_at"?: string
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"csd_status"?: string,"csd_valid_until"?: string | null,"default_payroll_series"?: string,"environment"?: string,"facturapi_organization_id"?: string | null,"is_active"?: boolean,"manifiesto_signed_at"?: string | null,"next_payroll_folio"?: number,"provider"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "company_pac_configs_company_id_fkey"
      columns: ["company_id"]
isOneToOne: true
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_pac_configs_company_id_fkey"
      columns: ["company_id"]
isOneToOne: true
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"company_pac_secrets": {
                  Row: {
                    "company_id": string,"created_at": string,"encrypted_live_api_key": string | null,"encrypted_test_api_key": string | null,"encrypted_webhook_secret": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"encrypted_live_api_key"?: string | null,"encrypted_test_api_key"?: string | null,"encrypted_webhook_secret"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"encrypted_live_api_key"?: string | null,"encrypted_test_api_key"?: string | null,"encrypted_webhook_secret"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "company_pac_secrets_company_id_fkey"
      columns: ["company_id"]
isOneToOne: true
      referencedRelation: "company_pac_configs"
      referencedColumns: ["company_id"]
    }
                  ]
                },"company_payroll_cfdi_payloads": {
                  Row: {
                    "cfdi_pac_rfc": string | null,"cfdi_qr_code": string | null,"cfdi_sat_seal": string | null,"cfdi_uuid": string | null,"cfdi_xml": string | null,"company_id": string,"created_at": string,"payroll_item_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cfdi_pac_rfc"?: string | null,"cfdi_qr_code"?: string | null,"cfdi_sat_seal"?: string | null,"cfdi_uuid"?: string | null,"cfdi_xml"?: string | null,"company_id": string,"created_at"?: string,"payroll_item_id": string
                  }
                  Update: {
                    "cfdi_pac_rfc"?: string | null,"cfdi_qr_code"?: string | null,"cfdi_sat_seal"?: string | null,"cfdi_uuid"?: string | null,"cfdi_xml"?: string | null,"company_id"?: string,"created_at"?: string,"payroll_item_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "company_payroll_cfdi_payloads_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_payroll_cfdi_payloads_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_payroll_cfdi_payloads_payroll_item_id_fkey"
      columns: ["payroll_item_id"]
isOneToOne: true
      referencedRelation: "company_payroll_items"
      referencedColumns: ["id"]
    }
                  ]
                },"company_payroll_items": {
                  Row: {
                    "absence_deductions": number,"attendance_bonus": number,"bank_name": string | null,"base_salary_period": number,"cfdi_cancellation_motive": string | null,"cfdi_cancellation_status": string | null,"cfdi_cancelled_at": string | null,"cfdi_error_code": string | null,"cfdi_error_message": string | null,"cfdi_folio_number": number | null,"cfdi_idempotency_key": string | null,"cfdi_log_id": string | null,"cfdi_pac_rfc": string | null,"cfdi_qr_code": string | null,"cfdi_replacement_uuid": string | null,"cfdi_sat_seal": string | null,"cfdi_series": string | null,"cfdi_stamp_date": string | null,"cfdi_status": string,"cfdi_uuid": string | null,"cfdi_xml": string | null,"clabe": string | null,"company_id": string,"created_at": string,"days_worked": number,"delay_deductions": number,"department": string | null,"employee_id": string,"employee_name": string,"facturapi_invoice_id": string | null,"id": string,"imss_deduction": number,"infonavit_deduction": number,"isr_estimated": number,"job_title": string | null,"late_arrivals": number,"net_pay": number,"notes": string | null,"other_recurring_deductions": number,"overtime_hours": number,"overtime_pay": number,"payroll_id": string,"performance_bonus": number,"punctuality_bonus": number,"total_deductions": number,"total_perceptions": number,"unjustified_absences": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "absence_deductions"?: number,"attendance_bonus"?: number,"bank_name"?: string | null,"base_salary_period"?: number,"cfdi_cancellation_motive"?: string | null,"cfdi_cancellation_status"?: string | null,"cfdi_cancelled_at"?: string | null,"cfdi_error_code"?: string | null,"cfdi_error_message"?: string | null,"cfdi_folio_number"?: number | null,"cfdi_idempotency_key"?: string | null,"cfdi_log_id"?: string | null,"cfdi_pac_rfc"?: string | null,"cfdi_qr_code"?: string | null,"cfdi_replacement_uuid"?: string | null,"cfdi_sat_seal"?: string | null,"cfdi_series"?: string | null,"cfdi_stamp_date"?: string | null,"cfdi_status"?: string,"cfdi_uuid"?: string | null,"cfdi_xml"?: string | null,"clabe"?: string | null,"company_id": string,"created_at"?: string,"days_worked"?: number,"delay_deductions"?: number,"department"?: string | null,"employee_id": string,"employee_name": string,"facturapi_invoice_id"?: string | null,"id"?: string,"imss_deduction"?: number,"infonavit_deduction"?: number,"isr_estimated"?: number,"job_title"?: string | null,"late_arrivals"?: number,"net_pay"?: number,"notes"?: string | null,"other_recurring_deductions"?: number,"overtime_hours"?: number,"overtime_pay"?: number,"payroll_id": string,"performance_bonus"?: number,"punctuality_bonus"?: number,"total_deductions"?: number,"total_perceptions"?: number,"unjustified_absences"?: number,"updated_at"?: string
                  }
                  Update: {
                    "absence_deductions"?: number,"attendance_bonus"?: number,"bank_name"?: string | null,"base_salary_period"?: number,"cfdi_cancellation_motive"?: string | null,"cfdi_cancellation_status"?: string | null,"cfdi_cancelled_at"?: string | null,"cfdi_error_code"?: string | null,"cfdi_error_message"?: string | null,"cfdi_folio_number"?: number | null,"cfdi_idempotency_key"?: string | null,"cfdi_log_id"?: string | null,"cfdi_pac_rfc"?: string | null,"cfdi_qr_code"?: string | null,"cfdi_replacement_uuid"?: string | null,"cfdi_sat_seal"?: string | null,"cfdi_series"?: string | null,"cfdi_stamp_date"?: string | null,"cfdi_status"?: string,"cfdi_uuid"?: string | null,"cfdi_xml"?: string | null,"clabe"?: string | null,"company_id"?: string,"created_at"?: string,"days_worked"?: number,"delay_deductions"?: number,"department"?: string | null,"employee_id"?: string,"employee_name"?: string,"facturapi_invoice_id"?: string | null,"id"?: string,"imss_deduction"?: number,"infonavit_deduction"?: number,"isr_estimated"?: number,"job_title"?: string | null,"late_arrivals"?: number,"net_pay"?: number,"notes"?: string | null,"other_recurring_deductions"?: number,"overtime_hours"?: number,"overtime_pay"?: number,"payroll_id"?: string,"performance_bonus"?: number,"punctuality_bonus"?: number,"total_deductions"?: number,"total_perceptions"?: number,"unjustified_absences"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "company_payroll_items_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_payroll_items_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_payroll_items_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "company_employees"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_payroll_items_payroll_id_fkey"
      columns: ["payroll_id"]
isOneToOne: false
      referencedRelation: "company_payrolls"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fk_payroll_items_employee_tenant"
      columns: ["employee_id","company_id"]
isOneToOne: false
      referencedRelation: "company_employees"
      referencedColumns: ["id","company_id"]
    },{
      foreignKeyName: "fk_payroll_items_payroll_tenant"
      columns: ["payroll_id","company_id"]
isOneToOne: false
      referencedRelation: "company_payrolls"
      referencedColumns: ["id","company_id"]
    }
                  ]
                },"company_payrolls": {
                  Row: {
                    "company_id": string,"created_at": string,"dispersed_at": string | null,"employees_count": number,"end_date": string,"fiscal_parameters_version": Json | null,"id": string,"notes": string | null,"payout_date": string,"payroll_kind": string,"period_name": string,"period_type": string,"start_date": string,"status": string,"timbrada_at": string | null,"total_bonuses": number,"total_deductions": number,"total_gross": number,"total_net": number,"total_overtime": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"dispersed_at"?: string | null,"employees_count"?: number,"end_date": string,"fiscal_parameters_version"?: Json | null,"id"?: string,"notes"?: string | null,"payout_date": string,"payroll_kind"?: string,"period_name": string,"period_type"?: string,"start_date": string,"status"?: string,"timbrada_at"?: string | null,"total_bonuses"?: number,"total_deductions"?: number,"total_gross"?: number,"total_net"?: number,"total_overtime"?: number,"updated_at"?: string
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"dispersed_at"?: string | null,"employees_count"?: number,"end_date"?: string,"fiscal_parameters_version"?: Json | null,"id"?: string,"notes"?: string | null,"payout_date"?: string,"payroll_kind"?: string,"period_name"?: string,"period_type"?: string,"start_date"?: string,"status"?: string,"timbrada_at"?: string | null,"total_bonuses"?: number,"total_deductions"?: number,"total_gross"?: number,"total_net"?: number,"total_overtime"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "company_payrolls_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_payrolls_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"company_profiles": {
                  Row: {
                    "address_details": string | null,"banner_url": string | null,"branch_addresses": Json | null,"company_name": string,"company_size": string | null,"contact_channel": string | null,"contact_phone": string | null,"corporate_email": string | null,"created_at": string,"credits_available": number,"description": string | null,"employer_curp": string | null,"entity_type": Database["public"]['Enums']["company_entity_type"],"featured_vacancies_allowance": number,"featured_vacancies_used": number,"fiscal_address": string,"fiscal_regime_code": string | null,"fiscal_zip": string | null,"id": string,"imss_patronal_registry": string | null,"industry": string,"leave_approval_config": Json | null,"legal_name": string | null,"legal_rep_name": string | null,"logo_url": string | null,"operation_hours": string | null,"owner_id": string | null,"payroll_impact_config": Json | null,"rating": number | null,"repse_registry": string | null,"rfc": string,"social_links": Json | null,"subscription_period_end": string | null,"subscription_plan": string,"subscription_status": string,"updated_at": string,"usage_mode": string,"verification_status": Database["public"]['Enums']["verification_status"] | null,"website_url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address_details"?: string | null,"banner_url"?: string | null,"branch_addresses"?: Json | null,"company_name": string,"company_size"?: string | null,"contact_channel"?: string | null,"contact_phone"?: string | null,"corporate_email"?: string | null,"created_at"?: string,"credits_available"?: number,"description"?: string | null,"employer_curp"?: string | null,"entity_type"?: Database["public"]['Enums']["company_entity_type"],"featured_vacancies_allowance"?: number,"featured_vacancies_used"?: number,"fiscal_address": string,"fiscal_regime_code"?: string | null,"fiscal_zip"?: string | null,"id"?: string,"imss_patronal_registry"?: string | null,"industry": string,"leave_approval_config"?: Json | null,"legal_name"?: string | null,"legal_rep_name"?: string | null,"logo_url"?: string | null,"operation_hours"?: string | null,"owner_id"?: string | null,"payroll_impact_config"?: Json | null,"rating"?: number | null,"repse_registry"?: string | null,"rfc": string,"social_links"?: Json | null,"subscription_period_end"?: string | null,"subscription_plan"?: string,"subscription_status"?: string,"updated_at"?: string,"usage_mode"?: string,"verification_status"?: Database["public"]['Enums']["verification_status"] | null,"website_url"?: string | null
                  }
                  Update: {
                    "address_details"?: string | null,"banner_url"?: string | null,"branch_addresses"?: Json | null,"company_name"?: string,"company_size"?: string | null,"contact_channel"?: string | null,"contact_phone"?: string | null,"corporate_email"?: string | null,"created_at"?: string,"credits_available"?: number,"description"?: string | null,"employer_curp"?: string | null,"entity_type"?: Database["public"]['Enums']["company_entity_type"],"featured_vacancies_allowance"?: number,"featured_vacancies_used"?: number,"fiscal_address"?: string,"fiscal_regime_code"?: string | null,"fiscal_zip"?: string | null,"id"?: string,"imss_patronal_registry"?: string | null,"industry"?: string,"leave_approval_config"?: Json | null,"legal_name"?: string | null,"legal_rep_name"?: string | null,"logo_url"?: string | null,"operation_hours"?: string | null,"owner_id"?: string | null,"payroll_impact_config"?: Json | null,"rating"?: number | null,"repse_registry"?: string | null,"rfc"?: string,"social_links"?: Json | null,"subscription_period_end"?: string | null,"subscription_plan"?: string,"subscription_status"?: string,"updated_at"?: string,"usage_mode"?: string,"verification_status"?: Database["public"]['Enums']["verification_status"] | null,"website_url"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "company_profiles_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "candidate_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_profiles_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"connections": {
                  Row: {
                    "candidate_id": string,"company_id": string | null,"created_at": string,"id": string,"initiated_by": string,"recruiter_id": string,"status": string,"updated_at": string,"vacancy_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "candidate_id": string,"company_id"?: string | null,"created_at"?: string,"id"?: string,"initiated_by"?: string,"recruiter_id": string,"status"?: string,"updated_at"?: string,"vacancy_id"?: string | null
                  }
                  Update: {
                    "candidate_id"?: string,"company_id"?: string | null,"created_at"?: string,"id"?: string,"initiated_by"?: string,"recruiter_id"?: string,"status"?: string,"updated_at"?: string,"vacancy_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "connections_candidate_id_fkey"
      columns: ["candidate_id"]
isOneToOne: false
      referencedRelation: "candidate_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "connections_candidate_id_fkey"
      columns: ["candidate_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "connections_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "connections_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "connections_recruiter_id_fkey"
      columns: ["recruiter_id"]
isOneToOne: false
      referencedRelation: "candidate_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "connections_recruiter_id_fkey"
      columns: ["recruiter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "connections_vacancy_id_fkey"
      columns: ["vacancy_id"]
isOneToOne: false
      referencedRelation: "vacancies"
      referencedColumns: ["id"]
    }
                  ]
                },"document_access_requests": {
                  Row: {
                    "application_id": string,"approved_at": string | null,"candidate_id": string,"company_id": string,"created_at": string,"id": string,"rejected_at": string | null,"requested_documents": (string)[],"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"approved_at"?: string | null,"candidate_id": string,"company_id": string,"created_at"?: string,"id"?: string,"rejected_at"?: string | null,"requested_documents"?: (string)[],"status"?: string
                  }
                  Update: {
                    "application_id"?: string,"approved_at"?: string | null,"candidate_id"?: string,"company_id"?: string,"created_at"?: string,"id"?: string,"rejected_at"?: string | null,"requested_documents"?: (string)[],"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "document_access_requests_application_id_fkey"
      columns: ["application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "document_access_requests_candidate_id_fkey"
      columns: ["candidate_id"]
isOneToOne: false
      referencedRelation: "candidate_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "document_access_requests_candidate_id_fkey"
      columns: ["candidate_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "document_access_requests_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "document_access_requests_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"employee_invitations": {
                  Row: {
                    "accepted_at": string | null,"company_id": string,"contract_type": string | null,"created_at": string,"created_by": string | null,"email": string,"employee_id": string | null,"expires_at": string,"full_name": string,"hire_date": string | null,"id": string,"position": string,"salary": number | null,"status": string,"token_hash": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"company_id": string,"contract_type"?: string | null,"created_at"?: string,"created_by"?: string | null,"email": string,"employee_id"?: string | null,"expires_at"?: string,"full_name": string,"hire_date"?: string | null,"id"?: string,"position": string,"salary"?: number | null,"status"?: string,"token_hash": string,"updated_at"?: string
                  }
                  Update: {
                    "accepted_at"?: string | null,"company_id"?: string,"contract_type"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string,"employee_id"?: string | null,"expires_at"?: string,"full_name"?: string,"hire_date"?: string | null,"id"?: string,"position"?: string,"salary"?: number | null,"status"?: string,"token_hash"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "employee_invitations_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "employee_invitations_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "employee_invitations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "candidate_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "employee_invitations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "employee_invitations_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "company_employees"
      referencedColumns: ["id"]
    }
                  ]
                },"employee_recurring_deductions": {
                  Row: {
                    "amount_or_rate": number,"calculation_mode": string,"company_id": string,"created_at": string,"deduction_type": string,"description": string,"employee_id": string,"end_date": string | null,"id": string,"is_active": boolean,"reference_number": string | null,"remaining_balance": number | null,"sat_deduction_code": string,"start_date": string,"total_amount": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_or_rate": number,"calculation_mode": string,"company_id": string,"created_at"?: string,"deduction_type": string,"description": string,"employee_id": string,"end_date"?: string | null,"id"?: string,"is_active"?: boolean,"reference_number"?: string | null,"remaining_balance"?: number | null,"sat_deduction_code"?: string,"start_date"?: string,"total_amount"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "amount_or_rate"?: number,"calculation_mode"?: string,"company_id"?: string,"created_at"?: string,"deduction_type"?: string,"description"?: string,"employee_id"?: string,"end_date"?: string | null,"id"?: string,"is_active"?: boolean,"reference_number"?: string | null,"remaining_balance"?: number | null,"sat_deduction_code"?: string,"start_date"?: string,"total_amount"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "employee_recurring_deductions_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "employee_recurring_deductions_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "employee_recurring_deductions_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "company_employees"
      referencedColumns: ["id"]
    }
                  ]
                },"fiscal_parameters": {
                  Row: {
                    "created_at": string,"fuente": string,"id": string,"parameter": string,"updated_at": string,"value": NonNullable<Json>,"version": string,"vigencia_desde": string,"vigencia_hasta": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"fuente": string,"id"?: string,"parameter": string,"updated_at"?: string,"value": NonNullable<Json>,"version"?: string,"vigencia_desde": string,"vigencia_hasta"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"fuente"?: string,"id"?: string,"parameter"?: string,"updated_at"?: string,"value"?: NonNullable<Json>,"version"?: string,"vigencia_desde"?: string,"vigencia_hasta"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"job_categories": {
                  Row: {
                    "created_at": string,"id": string,"is_active": boolean,"name": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"name": string,"slug": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"notifications": {
                  Row: {
                    "created_at": string,"description": string,"id": string,"is_read": boolean,"target_vacancy_id": string | null,"title": string,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description": string,"id"?: string,"is_read"?: boolean,"target_vacancy_id"?: string | null,"title": string,"type": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"id"?: string,"is_read"?: boolean,"target_vacancy_id"?: string | null,"title"?: string,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_target_vacancy_id_fkey"
      columns: ["target_vacancy_id"]
isOneToOne: false
      referencedRelation: "vacancies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "candidate_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications_archive": {
                  Row: {
                    "archived_at": string,"created_at": string,"description": string,"id": string,"is_read": boolean,"target_vacancy_id": string | null,"title": string,"type": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string,"created_at": string,"description": string,"id": string,"is_read"?: boolean,"target_vacancy_id"?: string | null,"title": string,"type": string,"user_id"?: string | null
                  }
                  Update: {
                    "archived_at"?: string,"created_at"?: string,"description"?: string,"id"?: string,"is_read"?: boolean,"target_vacancy_id"?: string | null,"title"?: string,"type"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_archive_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "candidate_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_archive_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payroll_item_cfdi_events": {
                  Row: {
                    "attempts": number,"company_id": string,"created_at": string,"error_code": string | null,"error_message": string | null,"event_type": string,"facturapi_event_id": string | null,"facturapi_invoice_id": string | null,"facturapi_log_id": string | null,"http_status": number | null,"id": string,"locked_until": string | null,"next_attempt_at": string | null,"payroll_item_id": string,"processed_at": string | null,"processing_status": string,"provider": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"company_id": string,"created_at"?: string,"error_code"?: string | null,"error_message"?: string | null,"event_type": string,"facturapi_event_id"?: string | null,"facturapi_invoice_id"?: string | null,"facturapi_log_id"?: string | null,"http_status"?: number | null,"id"?: string,"locked_until"?: string | null,"next_attempt_at"?: string | null,"payroll_item_id": string,"processed_at"?: string | null,"processing_status"?: string,"provider"?: string
                  }
                  Update: {
                    "attempts"?: number,"company_id"?: string,"created_at"?: string,"error_code"?: string | null,"error_message"?: string | null,"event_type"?: string,"facturapi_event_id"?: string | null,"facturapi_invoice_id"?: string | null,"facturapi_log_id"?: string | null,"http_status"?: number | null,"id"?: string,"locked_until"?: string | null,"next_attempt_at"?: string | null,"payroll_item_id"?: string,"processed_at"?: string | null,"processing_status"?: string,"provider"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "fk_payroll_item_cfdi_events_item_tenant"
      columns: ["payroll_item_id","company_id"]
isOneToOne: false
      referencedRelation: "company_payroll_items"
      referencedColumns: ["id","company_id"]
    },{
      foreignKeyName: "payroll_item_cfdi_events_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payroll_item_cfdi_events_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payroll_item_concepts": {
                  Row: {
                    "amount": number,"category": string,"company_id": string,"created_at": string,"description": string,"exempt_amount": number,"id": string,"internal_key": string,"overtime_days": number | null,"overtime_hours": number | null,"overtime_type_code": string | null,"payroll_item_id": string,"sat_type_code": string,"subsidy_caused": number | null,"taxable_amount": number
                  }
                  ComputedFields: never
                  Insert: {
                    "amount"?: number,"category": string,"company_id": string,"created_at"?: string,"description": string,"exempt_amount"?: number,"id"?: string,"internal_key": string,"overtime_days"?: number | null,"overtime_hours"?: number | null,"overtime_type_code"?: string | null,"payroll_item_id": string,"sat_type_code": string,"subsidy_caused"?: number | null,"taxable_amount"?: number
                  }
                  Update: {
                    "amount"?: number,"category"?: string,"company_id"?: string,"created_at"?: string,"description"?: string,"exempt_amount"?: number,"id"?: string,"internal_key"?: string,"overtime_days"?: number | null,"overtime_hours"?: number | null,"overtime_type_code"?: string | null,"payroll_item_id"?: string,"sat_type_code"?: string,"subsidy_caused"?: number | null,"taxable_amount"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "fk_payroll_item_concepts_item_tenant"
      columns: ["payroll_item_id","company_id"]
isOneToOne: false
      referencedRelation: "company_payroll_items"
      referencedColumns: ["id","company_id"]
    },{
      foreignKeyName: "payroll_item_concepts_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payroll_item_concepts_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payroll_item_incapacities": {
                  Row: {
                    "company_id": string,"created_at": string,"days": number,"id": string,"monetary_amount": number,"payroll_item_id": string,"sat_incapacity_type_code": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"days": number,"id"?: string,"monetary_amount"?: number,"payroll_item_id": string,"sat_incapacity_type_code": string
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"days"?: number,"id"?: string,"monetary_amount"?: number,"payroll_item_id"?: string,"sat_incapacity_type_code"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "fk_payroll_item_incapacities_item_tenant"
      columns: ["payroll_item_id","company_id"]
isOneToOne: false
      referencedRelation: "company_payroll_items"
      referencedColumns: ["id","company_id"]
    },{
      foreignKeyName: "payroll_item_incapacities_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payroll_item_incapacities_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payroll_recurring_deduction_applications": {
                  Row: {
                    "applied_amount": number,"balance_after": number | null,"balance_before": number | null,"company_id": string,"created_at": string,"id": string,"payroll_item_id": string,"recurring_deduction_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "applied_amount": number,"balance_after"?: number | null,"balance_before"?: number | null,"company_id": string,"created_at"?: string,"id"?: string,"payroll_item_id": string,"recurring_deduction_id": string
                  }
                  Update: {
                    "applied_amount"?: number,"balance_after"?: number | null,"balance_before"?: number | null,"company_id"?: string,"created_at"?: string,"id"?: string,"payroll_item_id"?: string,"recurring_deduction_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payroll_recurring_deduction_applica_recurring_deduction_id_fkey"
      columns: ["recurring_deduction_id"]
isOneToOne: false
      referencedRelation: "employee_recurring_deductions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payroll_recurring_deduction_applications_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payroll_recurring_deduction_applications_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payroll_recurring_deduction_applications_payroll_item_id_fkey"
      columns: ["payroll_item_id"]
isOneToOne: false
      referencedRelation: "company_payroll_items"
      referencedColumns: ["id"]
    }
                  ]
                },"payroll_stamping_jobs": {
                  Row: {
                    "batch_size": number,"company_id": string,"completed_at": string | null,"created_at": string,"created_by": string | null,"cursor_index": number,"errors": NonNullable<Json>,"failed_count": number,"id": string,"item_ids": NonNullable<Json>,"last_error": string | null,"payroll_id": string,"pending_count": number,"processed_items": number,"skipped_count": number,"stamped_count": number,"started_at": string | null,"status": string,"total_items": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "batch_size"?: number,"company_id": string,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"cursor_index"?: number,"errors"?: NonNullable<Json>,"failed_count"?: number,"id"?: string,"item_ids"?: NonNullable<Json>,"last_error"?: string | null,"payroll_id": string,"pending_count"?: number,"processed_items"?: number,"skipped_count"?: number,"stamped_count"?: number,"started_at"?: string | null,"status"?: string,"total_items"?: number,"updated_at"?: string
                  }
                  Update: {
                    "batch_size"?: number,"company_id"?: string,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"cursor_index"?: number,"errors"?: NonNullable<Json>,"failed_count"?: number,"id"?: string,"item_ids"?: NonNullable<Json>,"last_error"?: string | null,"payroll_id"?: string,"pending_count"?: number,"processed_items"?: number,"skipped_count"?: number,"stamped_count"?: number,"started_at"?: string | null,"status"?: string,"total_items"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payroll_stamping_jobs_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payroll_stamping_jobs_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payroll_stamping_jobs_payroll_id_fkey"
      columns: ["payroll_id"]
isOneToOne: false
      referencedRelation: "company_payrolls"
      referencedColumns: ["id"]
    }
                  ]
                },"profile_documents": {
                  Row: {
                    "company_id": string | null,"created_at": string,"doc_type": Database["public"]['Enums']["document_type"],"file_name": string,"file_size_bytes": number | null,"file_url": string,"id": string,"owner_id": string,"rejection_reason": string | null,"status": Database["public"]['Enums']["verification_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id"?: string | null,"created_at"?: string,"doc_type": Database["public"]['Enums']["document_type"],"file_name": string,"file_size_bytes"?: number | null,"file_url": string,"id"?: string,"owner_id": string,"rejection_reason"?: string | null,"status"?: Database["public"]['Enums']["verification_status"],"updated_at"?: string
                  }
                  Update: {
                    "company_id"?: string | null,"created_at"?: string,"doc_type"?: Database["public"]['Enums']["document_type"],"file_name"?: string,"file_size_bytes"?: number | null,"file_url"?: string,"id"?: string,"owner_id"?: string,"rejection_reason"?: string | null,"status"?: Database["public"]['Enums']["verification_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profile_documents_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profile_documents_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profile_documents_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "candidate_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profile_documents_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"created_at": string,"email": string,"full_name": string,"id": string,"is_early_access": boolean,"is_verified": boolean,"location": string | null,"role": Database["public"]['Enums']["user_role"],"status": string,"terms_accepted_at": string,"updated_at": string,"whatsapp_number": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"created_at"?: string,"email": string,"full_name": string,"id": string,"is_early_access"?: boolean,"is_verified"?: boolean,"location"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"status"?: string,"terms_accepted_at"?: string,"updated_at"?: string,"whatsapp_number"?: string | null
                  }
                  Update: {
                    "avatar_url"?: string | null,"created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"is_early_access"?: boolean,"is_verified"?: boolean,"location"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"status"?: string,"terms_accepted_at"?: string,"updated_at"?: string,"whatsapp_number"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"saved_vacancies": {
                  Row: {
                    "candidate_id": string,"created_at": string,"id": string,"vacancy_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "candidate_id": string,"created_at"?: string,"id"?: string,"vacancy_id": string
                  }
                  Update: {
                    "candidate_id"?: string,"created_at"?: string,"id"?: string,"vacancy_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "saved_vacancies_candidate_id_fkey"
      columns: ["candidate_id"]
isOneToOne: false
      referencedRelation: "candidate_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "saved_vacancies_vacancy_id_fkey"
      columns: ["vacancy_id"]
isOneToOne: false
      referencedRelation: "vacancies"
      referencedColumns: ["id"]
    }
                  ]
                },"skills_catalog": {
                  Row: {
                    "created_at": string,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"support_ticket_messages": {
                  Row: {
                    "created_at": string,"id": string,"is_internal_note": boolean,"message": string,"sender_id": string,"ticket_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_internal_note"?: boolean,"message": string,"sender_id": string,"ticket_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_internal_note"?: boolean,"message"?: string,"sender_id"?: string,"ticket_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_ticket_messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "candidate_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "support_ticket_messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "support_ticket_messages_ticket_id_fkey"
      columns: ["ticket_id"]
isOneToOne: false
      referencedRelation: "support_tickets"
      referencedColumns: ["id"]
    }
                  ]
                },"support_tickets": {
                  Row: {
                    "assigned_to": string | null,"category": string,"created_at": string,"description": string,"id": string,"internal_notes": string | null,"priority": string,"status": string,"subject": string,"ticket_number": string,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_to"?: string | null,"category"?: string,"created_at"?: string,"description": string,"id"?: string,"internal_notes"?: string | null,"priority"?: string,"status"?: string,"subject": string,"ticket_number": string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "assigned_to"?: string | null,"category"?: string,"created_at"?: string,"description"?: string,"id"?: string,"internal_notes"?: string | null,"priority"?: string,"status"?: string,"subject"?: string,"ticket_number"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_tickets_assigned_to_fkey"
      columns: ["assigned_to"]
isOneToOne: false
      referencedRelation: "candidate_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "support_tickets_assigned_to_fkey"
      columns: ["assigned_to"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "support_tickets_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "candidate_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "support_tickets_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"system_settings": {
                  Row: {
                    "description": string | null,"key": string,"updated_at": string | null,"updated_by": string | null,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string | null,"key": string,"updated_at"?: string | null,"updated_by"?: string | null,"value"?: NonNullable<Json>
                  }
                  Update: {
                    "description"?: string | null,"key"?: string,"updated_at"?: string | null,"updated_by"?: string | null,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"vacancies": {
                  Row: {
                    "benefits": (string)[] | null,"category": string,"category_id": string | null,"company_id": string,"contact_email": string | null,"contact_phone": string | null,"created_at": string,"currency": string | null,"description": string,"education_level": string,"employment_type": string,"experience_required": string,"expires_at": string | null,"featured_until": string | null,"id": string,"is_active": boolean,"is_featured": boolean,"is_promoted": boolean,"location": string,"modality": string,"payment_frequency": string,"positions_available": number,"preferred_contact_method": string,"recruiter_id": string | null,"requirements": string | null,"salary_max": number | null,"salary_min": number | null,"shift_schedule": string,"skills": (string)[] | null,"status": string,"tags": (string)[] | null,"title": string,"updated_at": string,"zone": string,"zone_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "benefits"?: (string)[] | null,"category": string,"category_id"?: string | null,"company_id": string,"contact_email"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"currency"?: string | null,"description": string,"education_level"?: string,"employment_type": string,"experience_required"?: string,"expires_at"?: string | null,"featured_until"?: string | null,"id"?: string,"is_active"?: boolean,"is_featured"?: boolean,"is_promoted"?: boolean,"location"?: string,"modality"?: string,"payment_frequency"?: string,"positions_available"?: number,"preferred_contact_method"?: string,"recruiter_id"?: string | null,"requirements"?: string | null,"salary_max"?: number | null,"salary_min"?: number | null,"shift_schedule"?: string,"skills"?: (string)[] | null,"status"?: string,"tags"?: (string)[] | null,"title": string,"updated_at"?: string,"zone": string,"zone_id"?: string | null
                  }
                  Update: {
                    "benefits"?: (string)[] | null,"category"?: string,"category_id"?: string | null,"company_id"?: string,"contact_email"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"currency"?: string | null,"description"?: string,"education_level"?: string,"employment_type"?: string,"experience_required"?: string,"expires_at"?: string | null,"featured_until"?: string | null,"id"?: string,"is_active"?: boolean,"is_featured"?: boolean,"is_promoted"?: boolean,"location"?: string,"modality"?: string,"payment_frequency"?: string,"positions_available"?: number,"preferred_contact_method"?: string,"recruiter_id"?: string | null,"requirements"?: string | null,"salary_max"?: number | null,"salary_min"?: number | null,"shift_schedule"?: string,"skills"?: (string)[] | null,"status"?: string,"tags"?: (string)[] | null,"title"?: string,"updated_at"?: string,"zone"?: string,"zone_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "vacancies_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "job_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vacancies_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vacancies_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "company_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vacancies_recruiter_id_fkey"
      columns: ["recruiter_id"]
isOneToOne: false
      referencedRelation: "candidate_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vacancies_recruiter_id_fkey"
      columns: ["recruiter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vacancies_zone_id_fkey"
      columns: ["zone_id"]
isOneToOne: false
      referencedRelation: "work_zones"
      referencedColumns: ["id"]
    }
                  ]
                },"vacancy_reports": {
                  Row: {
                    "action_taken": string | null,"created_at": string,"details": string | null,"id": string,"reason": string,"reporter_id": string | null,"status": string,"updated_at": string,"vacancy_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action_taken"?: string | null,"created_at"?: string,"details"?: string | null,"id"?: string,"reason"?: string,"reporter_id"?: string | null,"status"?: string,"updated_at"?: string,"vacancy_id"?: string | null
                  }
                  Update: {
                    "action_taken"?: string | null,"created_at"?: string,"details"?: string | null,"id"?: string,"reason"?: string,"reporter_id"?: string | null,"status"?: string,"updated_at"?: string,"vacancy_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "vacancy_reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "candidate_directory"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vacancy_reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vacancy_reports_vacancy_id_fkey"
      columns: ["vacancy_id"]
isOneToOne: false
      referencedRelation: "vacancies"
      referencedColumns: ["id"]
    }
                  ]
                },"work_zones": {
                  Row: {
                    "city": string,"created_at": string,"id": string,"name": string,"state": string
                  }
                  ComputedFields: never
                  Insert: {
                    "city"?: string,"created_at"?: string,"id"?: string,"name": string,"state"?: string
                  }
                  Update: {
                    "city"?: string,"created_at"?: string,"id"?: string,"name"?: string,"state"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "candidate_directory": {
                  Row: {
                    "avatar_url": string | null,"bio": string | null,"candidate_type": Database["public"]['Enums']["candidate_type"],"education": Json | null,"experience": Json | null,"full_name": string,"headline": string | null,"id": string,"is_early_access": boolean,"is_verified": boolean,"location": string | null,"preferred_zone": string | null,"skills": (string)[] | null,"specialization_area": string | null,"trade_description": string | null,"years_experience": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"company_directory": {
                  Row: {
                    "banner_url": string | null,"company_name": string,"company_size": string | null,"contact_phone": string | null,"description": string | null,"id": string,"industry": string,"is_early_access": boolean | null,"logo_url": string | null,"social_links": Json | null,"verification_status": Database["public"]['Enums']["verification_status"] | null,"website_url": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "adjust_company_credits":
{ Args: { "p_amount": number,"p_company_id": string }; Returns: number
                           },
"admin_manage_staff":
{ Args: { "p_actor_profile_id": string,"p_data"?: Json,"p_operation": string,"p_target_profile_id": string }; Returns: undefined
                           },
"apply_payroll_recurring_deductions_atomic":
{ Args: { "p_applications": Json,"p_company_id": string,"p_payroll_item_id": string }; Returns: number
                           },
"disperse_company_payroll_atomic":
{ Args: { "p_company_id": string,"p_end_date": string,"p_fiscal_parameters_version"?: Json,"p_items": Json,"p_payout_date": string,"p_period_name": string,"p_period_type": string,"p_start_date": string,"p_total_bonuses": number,"p_total_deductions": number,"p_total_gross": number,"p_total_net": number,"p_total_overtime": number }; Returns: string
                           },
"downgrade_company_to_basic":
{ Args: { "p_company_id": string }; Returns: undefined
                           },
"employee_respond_to_incident":
{ Args: { "p_acknowledge": boolean,"p_incident_id": string,"p_statement": string }; Returns: {
              "acknowledged_at": string | null,
"category": string,
"category_label": string | null,
"clarification_deadline": string | null,
"company_id": string,
"complemento_empresa": number | null,
"created_at": string,
"department": string | null,
"description": string,
"dias_amparados": number | null,
"employee_id": string | null,
"employee_name": string,
"employee_statement": string | null,
"employee_statement_at": string | null,
"evidence_file_name": string | null,
"evidence_type": string | null,
"evidence_url": string | null,
"folio_imss": string | null,
"id": string,
"incident_date": string,
"job_title": string | null,
"notified_at": string | null,
"ramo_imss": string | null,
"resolution_notes": string | null,
"responsible_supervisor": string | null,
"severity": string,
"status": string,
"title": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "company_incidents"
        isOneToOne: true
        isSetofReturn: false
      } },
"expire_overdue_clarification_incidents":
{ Args: { "p_company_id": string }; Returns: {
              "acknowledged_at": string | null,
"category": string,
"category_label": string | null,
"clarification_deadline": string | null,
"company_id": string,
"complemento_empresa": number | null,
"created_at": string,
"department": string | null,
"description": string,
"dias_amparados": number | null,
"employee_id": string | null,
"employee_name": string,
"employee_statement": string | null,
"employee_statement_at": string | null,
"evidence_file_name": string | null,
"evidence_type": string | null,
"evidence_url": string | null,
"folio_imss": string | null,
"id": string,
"incident_date": string,
"job_title": string | null,
"notified_at": string | null,
"ramo_imss": string | null,
"resolution_notes": string | null,
"responsible_supervisor": string | null,
"severity": string,
"status": string,
"title": string,
"updated_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "company_incidents"
        isOneToOne: false
        isSetofReturn: true
      } },
"get_user_company_ids":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           },
"hire_candidate_atomic":
{ Args: { "p_application_id": string,"p_candidate_id": string,"p_company_id": string,"p_contract_type": string,"p_department": string,"p_document_sha256"?: string,"p_folio": string,"p_job_title": string,"p_monthly_salary": number,"p_notes"?: string,"p_payment_frequency": string,"p_salary": number,"p_signature_url"?: string,"p_start_date": string,"p_template_type": string }; Returns: Json
                           },
"lft_vacation_days_for_year":
{ Args: { "p_year": number }; Returns: number
                           },
"notify_candidate_contact":
{ Args: { "p_candidate_id": string,"p_company_name": string,"p_vacancy_title": string }; Returns: undefined
                           },
"respond_candidate_interview":
{ Args: { "p_application_id": string,"p_details"?: Json,"p_status": string }; Returns: Json
                           },
"sign_employee_contract":
{ Args: { "p_contract_id": string,"p_notes"?: string,"p_signature_url": string }; Returns: Json
                           },
"user_has_company_access":
{ Args: { "cid": string,"required_roles"?: (string)[] }; Returns: boolean
                           }
          }
          Enums: {
            "candidate_type": "trabajador"|"oficio"|"profesionista","company_entity_type": "persona_fisica"|"persona_moral","document_type": "ine_passport"|"curp"|"constancia_situacion_fiscal"|"proof_of_address"|"cv"|"cedula_profesional"|"titulo_profesional"|"acta_constitutiva"|"legal_power"|"legal_rep_id"|"imss_registry"|"repse"|"operating_license"|"work_certificate"|"recommendation_letter"|"course_certificate"|"work_photo","employee_status": "pending"|"onboarding"|"active"|"suspended"|"terminated","user_role": "candidate"|"company"|"admin","verification_status": "pending"|"approved"|"rejected"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "candidate_type": ["trabajador", "oficio", "profesionista"],"company_entity_type": ["persona_fisica", "persona_moral"],"document_type": ["ine_passport", "curp", "constancia_situacion_fiscal", "proof_of_address", "cv", "cedula_profesional", "titulo_profesional", "acta_constitutiva", "legal_power", "legal_rep_id", "imss_registry", "repse", "operating_license", "work_certificate", "recommendation_letter", "course_certificate", "work_photo"],"employee_status": ["pending", "onboarding", "active", "suspended", "terminated"],"user_role": ["candidate", "company", "admin"],"verification_status": ["pending", "approved", "rejected"]
          }
        }
} as const
