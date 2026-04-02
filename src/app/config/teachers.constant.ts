import { TeacherStatus } from './teachers.types';

export const TEACHER_STATUSES: TeacherStatus[] = ['active', 'inactive', 'suspended'];

export const TEACHER_DEFAULTS = {
  status: 'active' as const,
};

export const TEACHER_IMPORT_COLUMNS = [
  'full_name',
  'email',
  'phone',
  'whatsapp_number',
  'employee_number',
  'specialization',
  'send_invite',
] as const;
