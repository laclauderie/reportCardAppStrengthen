import { ContactChannel } from './teachers.types';
import { StudentStatus, StudentStudyLevel } from './students.types';

export const STUDENT_CONTACT_CHANNELS: ContactChannel[] = [
  'email',
  'whatsapp',
  'phone',
  'manual_code',
];

export const STUDENT_STUDY_LEVELS: StudentStudyLevel[] = [
  'Nursery',
  'Primary',
  'Secondary',
  'Technical',
  'University',
  'Other',
];

export const STUDENT_STATUSES: StudentStatus[] = [
  'active',
  'inactive',
  'transferred',
  'withdrawn',
  'graduated',
  'archived',
];

export const STUDENT_DEFAULTS = {
  preferred_contact_channel: 'manual_code' as const,
  is_repeater: false,
  status: 'active' as const,
};
