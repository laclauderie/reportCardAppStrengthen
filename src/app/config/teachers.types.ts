export type ContactChannel = 'email' | 'whatsapp' | 'phone' | 'manual_code';

export type TeacherStatus = 'active' | 'inactive' | 'suspended';

export type TeacherRow = {
  id: string;
  establishment_id: string;
  user_id: string | null;
  full_name: string;
  email: string | null;
  phone: string | null;
  whatsapp_number: string | null;
  employee_number: string | null;
  specialization: string | null;
  status: TeacherStatus;
  created_at: string;
  updated_at: string;
};

export type TeacherCreateInput = {
  establishment_id?: string;
  full_name: string;
  email?: string | null;
  phone?: string | null;
  whatsapp_number?: string | null;
  specialization?: string | null;
};

export type TeacherUpdatePatch = Partial<
  Pick<TeacherRow, 'full_name' | 'email' | 'phone' | 'whatsapp_number' | 'specialization' | 'status'>
>;

export type TeacherInviteSummary = {
  invite_id: number;
  teacher_record_id: string;
  code: string;
  email: string | null;
  expires_at: string | null;
  used_at: string | null;
  created_at: string;
  delivery_status: string | null;
};

export type TeacherImportRow = TeacherCreateInput & {
  row_number: number;
  send_invite: boolean;
};

export type TeacherImportPreviewRow = TeacherImportRow & {
  normalized_email: string | null;
  is_valid: boolean;
  errors: string[];
};

export type TeacherImportResultRow = {
  row_number: number;
  full_name: string;
  success: boolean;
  teacher_id?: string;
  invite_id?: number | null;
  invite_code?: string | null;
  invite_sent?: boolean;
  error?: string;
};

export type TeacherImportExecution = {
  created: number;
  failed: number;
  invited: number;
  rows: TeacherImportResultRow[];
};

export type TeacherManagedClassRow = {
  id: string;
  academic_year_id: string;
  name: string;
  display_name: string | null;
  class_master_teacher_record_id: string | null;
  is_active: boolean;
  status: string | null;
};

export type TeacherManagedSubjectRow = {
  class_subject_id: string;
  class_id: string;
  subject_id: string;
  subject_name: string;
  subject_code: string | null;
};

export type TeacherAssignmentRow = {
  assignment_id: string;
  academic_year_id: string;
  class_id: string;
  class_name: string;
  subject_id: string | null;
  subject_name: string | null;
  can_enter_grades: boolean | null;
  is_primary_teacher: boolean | null;
  status: string | null;
  created_at: string | null;
};

export type TeacherTimetableEntryRow = {
  timetable_entry_id: string;
  timetable_id: string;
  timetable_name: string;
  timetable_status: string | null;
  class_id: string;
  class_name: string;
  subject_id: string;
  subject_name: string;
  teacher_record_id: string | null;
  teacher_name: string | null;
  day_of_week: number;
  slot_order: number;
  start_time: string | null;
  end_time: string | null;
  label: string | null;
  room: string | null;
  notes: string | null;
};
