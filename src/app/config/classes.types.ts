export type ClassEducationSubsystem = 'Francophone' | 'Anglophone' | 'Bilingual' | string;

export type ClassStudyLevel =
  | 'Nursery'
  | 'Primary'
  | 'Secondary'
  | 'Technical'
  | 'University'
  | 'Other'
  | string;

export type ClassStatus = 'draft' | 'active' | 'locked' | 'archived' | string;

export type ClassReadinessStatus =
  | 'draft'
  | 'needs_academic_context'
  | 'needs_subjects'
  | 'needs_students'
  | 'needs_teachers'
  | 'ready'
  | 'locked'
  | 'archived'
  | string;

export type ClassFormMode = 'create' | 'edit' | 'detail';

export type ClassRow = {
  id: string;
  establishment_id: string;
  academic_year_id: string;
  grade_level_id: string | null;
  name: string;
  display_name?: string | null;
  normalized_key?: string | null;
  section: string | null;
  stream: string | null;
  education_subsystem: ClassEducationSubsystem | null;
  study_level: ClassStudyLevel | null;
  capacity: number | null;
  class_master_teacher_record_id: string | null;
  is_active: boolean;
  status?: ClassStatus | null;
  auto_subjects_applied?: boolean | null;
  archived_at?: string | null;
  metadata?: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
};

export type ClassCreateInput = {
  establishment_id?: string;
  academic_year_id: string;
  grade_level_id: string;
  section?: string | null;
  stream?: string | null;
  capacity?: number | null;
  class_master_teacher_record_id?: string | null;
  apply_default_subjects?: boolean;
  status?: ClassStatus | null;
  name_override?: string | null;
  metadata?: Record<string, unknown> | null;
  name?: string;
  education_subsystem?: ClassEducationSubsystem | null;
  study_level?: ClassStudyLevel | null;
};

export type ClassUpdatePatch = Partial<{
  academic_year_id: string;
  grade_level_id: string | null;
  section: string | null;
  stream: string | null;
  capacity: number | null;
  class_master_teacher_record_id: string | null;
  status: ClassStatus | null;
  name_override: string | null;
  display_name: string | null;
  metadata: Record<string, unknown> | null;
  education_subsystem: ClassEducationSubsystem | null;
  study_level: ClassStudyLevel | null;
  is_active: boolean;
}>;

export type ClassSummaryRow = {
  id: string;
  establishment_id: string;
  academic_year_id: string;
  academic_year_name: string | null;
  grade_level_id: string | null;
  grade_level_name: string | null;
  name: string;
  display_name?: string | null;
  section: string | null;
  stream: string | null;
  education_subsystem: ClassEducationSubsystem | null;
  study_level: ClassStudyLevel | null;
  capacity: number | null;
  class_master_teacher_record_id: string | null;
  class_master_teacher_name: string | null;
  is_active: boolean;
  status: ClassStatus | null;
  readiness_status: ClassReadinessStatus | null;
  auto_subjects_applied?: boolean | null;
  archived_at?: string | null;
  enrolled_student_count: number;
  assigned_teacher_count: number;
  attached_subject_count: number;
  created_at: string;
  updated_at: string;
};

export type ClassSubjectRow = {
  class_subject_id: string;
  class_id?: string;
  subject_id: string;
  subject_name: string;
  subject_code: string | null;
  subject_group?: string | null;
  coefficient: number | string | null;
  max_score: number | string | null;
  is_optional: boolean;
  created_at?: string | null;
};

export type ClassTeacherRow = {
  teacher_assignment_id: string;
  class_id?: string;
  subject_id: string | null;
  subject_name: string | null;
  teacher_record_id: string;
  teacher_full_name: string;
  teacher_employee_code?: string | null;
  role?: string | null;
  can_enter_grades?: boolean | null;
  is_primary_teacher?: boolean | null;
  status?: string | null;
  created_at?: string | null;
};

export type ClassStudentRow = {
  student_enrollment_id: string;
  class_id?: string;
  student_record_id: string;
  student_full_name: string;
  student_matricule: string | null;
  student_status?: string | null;
  enrolled_at?: string | null;
  enrollment_status?: string | null;
  enrollment_number?: string | null;
  enrollment_date?: string | null;
};

export type ClassDetailRow = {
  summary: ClassSummaryRow;
  subjects: ClassSubjectRow[];
  teachers: ClassTeacherRow[];
  students: ClassStudentRow[];
};

export type ClassListFilter = {
  academic_year_id?: string | null;
  grade_level_id?: string | null;
  education_subsystem?: string | null;
  study_level?: string | null;
  readiness_status?: string | null;
  search?: string | null;
  include_archived?: boolean | null;
};

export type ClassLookupOption = {
  id: string;
  label: string;
  secondary_label?: string | null;
};

export type ClassFormValue = {
  academic_year_id: string;
  grade_level_id: string;
  name_override: string;
  section: string;
  stream: string;
  education_subsystem: string;
  study_level: string;
  capacity: number | null;
  class_master_teacher_record_id: string;
  status: ClassStatus;
  apply_default_subjects: boolean;
};

export type BulkClassDraft = {
  academic_year_id: string;
  grade_level_id: string;
  section?: string | null;
  stream?: string | null;
  capacity?: number | null;
  class_master_teacher_record_id?: string | null;
  name_override?: string | null;
  status?: ClassStatus | null;
};
