import {
  ClassEducationSubsystem,
  ClassFormValue,
  ClassFormMode,
  ClassReadinessStatus,
  ClassStatus,
  ClassStudyLevel,
} from './classes.types';

export const CLASS_EDUCATION_SUBSYSTEM_OPTIONS: ClassEducationSubsystem[] = [
  'Francophone',
  'Anglophone',
  'Bilingual',
];

export const CLASS_STUDY_LEVEL_OPTIONS: ClassStudyLevel[] = [
  'Nursery',
  'Primary',
  'Secondary',
  'Technical',
  'University',
  'Other',
];

export const CLASS_STATUS_OPTIONS: Array<{ value: ClassStatus; label: string }> = [
  { value: 'draft', label: 'Draft' },
  { value: 'active', label: 'Active' },
  { value: 'locked', label: 'Locked' },
  { value: 'archived', label: 'Archived' },
];

export const CLASS_STUDY_LEVEL_BY_SUBSYSTEM: Record<string, ClassStudyLevel[]> = {
  Anglophone: ['Nursery', 'Primary', 'Secondary', 'Technical'],
  Francophone: ['Nursery', 'Primary', 'Secondary', 'Technical'],
  Bilingual: ['Nursery', 'Primary', 'Secondary', 'Technical'],
};

export const CLASS_STUDY_LEVEL_LABELS_BY_SUBSYSTEM: Record<string, Record<string, string>> = {
  Anglophone: {
    Nursery: 'Nursery',
    Primary: 'Primary',
    Secondary: 'Secondary',
    Technical: 'Technical',
    University: 'University',
    Other: 'Other',
  },
  Francophone: {
    Nursery: 'Maternelle',
    Primary: 'Primaire',
    Secondary: 'Secondaire',
    Technical: 'Technique',
    University: 'Supérieur',
    Other: 'Autre',
  },
  Bilingual: {
    Nursery: 'Nursery / Maternelle',
    Primary: 'Primary / Primaire',
    Secondary: 'Secondary / Secondaire',
    Technical: 'Technical / Technique',
    University: 'University / Supérieur',
    Other: 'Other / Autre',
  },
};

export const CLASS_SECTION_STYLE_OPTIONS = [
  { value: 'letters', label: 'Sections A, B, C…' },
  { value: 'numbers', label: 'Sections 1, 2, 3…' },
  { value: 'manual', label: 'Manual labels' },
] as const;

export const CLASS_DEFAULTS: ClassFormValue = {
  academic_year_id: '',
  grade_level_id: '',
  name_override: '',
  section: '',
  stream: '',
  education_subsystem: '',
  study_level: '',
  capacity: null,
  class_master_teacher_record_id: '',
  status: 'draft',
  apply_default_subjects: true,
};

export const CLASS_CAPACITY = {
  min: 0,
  softRecommendedMax: 120,
} as const;

export const CLASS_LABELS = {
  entity: 'Class',
  entities: 'Classes',
  createTitle: 'Create Class',
  editTitle: 'Edit Class',
  detailTitle: 'Class Details',
  listTitle: 'Classes',
  academicYear: 'Academic Year',
  gradeLevel: 'Grade Level',
  className: 'Class Name',
  section: 'Section',
  stream: 'Stream / Series',
  educationSubsystem: 'Education System',
  studyLevel: 'Study Level',
  capacity: 'Capacity',
  classMasterTeacher: 'Class Master Teacher',
  isActive: 'Active',
  attachedSubjects: 'Subjects',
  assignedTeachers: 'Teachers',
  enrolledStudents: 'Students',
} as const;

export const CLASS_PLACEHOLDERS = {
  name: 'Optional custom label',
  section: 'A',
  stream: 'Science / Arts / D / C',
  educationSubsystem: 'Anglophone',
  studyLevel: 'Secondary',
  capacity: '40',
  bulkManual: 'A, B, C or Science A, Science B',
} as const;

export const CLASS_EMPTY_STATE = {
  title: 'No class yet',
  description:
    'Create classes after setting up academic years, grade levels and subjects. Teachers can be assigned later.',
  ctaLabel: 'Create class',
} as const;

export const CLASS_FORM_MESSAGES = {
  academicYearRequired: 'Academic year is required.',
  gradeLevelRequired: 'Grade level is required.',
  sectionOrNameRequired: 'Provide a section or a custom name.',
  capacityInvalid: 'Capacity must be greater than or equal to 0.',
  saveSuccess: 'Class saved successfully.',
  updateSuccess: 'Class updated successfully.',
  bulkSuccess: 'Classes created successfully.',
} as const;

export const CLASS_ROUTES = {
  list: '/establishment-admin/classes',
  create: '/establishment-admin/classes/create',
  detail: (id: string) => `/establishment-admin/classes/${id}`,
  edit: (id: string) => `/establishment-admin/classes/${id}/edit`,
  academicManagement: '/establishment-admin/academic-management',
} as const;

export const CLASS_SEGMENTS = [
  { value: 'overview', label: 'Overview' },
  { value: 'subjects', label: 'Subjects' },
  { value: 'teachers', label: 'Teachers' },
  { value: 'students', label: 'Students' },
] as const;

export const CLASS_FORM_MODES: ClassFormMode[] = ['create', 'edit', 'detail'];

export const CLASS_READINESS_META: Record<
  string,
  { label: string; color: 'medium' | 'warning' | 'success' | 'primary' | 'danger' }
> = {
  draft: { label: 'Draft', color: 'medium' },
  needs_academic_context: { label: 'Needs academic context', color: 'warning' },
  needs_subjects: { label: 'Needs subjects', color: 'warning' },
  needs_students: { label: 'Needs students', color: 'warning' },
  needs_teachers: { label: 'Needs teachers', color: 'primary' },
  ready: { label: 'Ready', color: 'success' },
  locked: { label: 'Locked', color: 'primary' },
  archived: { label: 'Archived', color: 'medium' },
};

export function getClassReadinessMeta(value: ClassReadinessStatus | null | undefined) {
  return CLASS_READINESS_META[String(value ?? 'draft')] ?? { label: String(value ?? 'Draft'), color: 'medium' as const };
}
