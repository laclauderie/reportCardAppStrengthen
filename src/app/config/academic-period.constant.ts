import { EducationSubsystem, StudyLevel } from './academic-context.types';
import { AcademicPeriodType } from './academic-period.types';

export const ACADEMIC_PERIOD_TYPES: AcademicPeriodType[] = [
  'sequence',
  'trimester',
  'term',
  'semester',
  'year_total',
];

export const ACADEMIC_PERIOD_TYPE_LABELS: Record<AcademicPeriodType, string> = {
  sequence: 'Sequence',
  trimester: 'Trimester',
  term: 'Term',
  semester: 'Semester',
  year_total: 'Year Total',
};

export const ACADEMIC_PERIOD_DEFAULTS = {
  period_type: 'term' as AcademicPeriodType,
  sort_order: 1,
  is_current: false,
  is_locked: false,
  is_finalized: false,
  is_published: false,
} as const;

export type CameroonAcademicBlueprint = {
  key: string;
  label: string;
  description: string;
  educationSubsystem: EducationSubsystem;
  studyLevel: StudyLevel;
  periodModel: Exclude<AcademicPeriodType, 'year_total'>;
  items: Array<{
    name: string;
    code: string | null;
    emphasis?: string;
  }>;
};

export const CAMEROON_ACADEMIC_BLUEPRINTS: CameroonAcademicBlueprint[] = [
  {
    key: 'fr-nursery',
    label: 'Francophone Nursery',
    description: '3 trimesters, commonly used for francophone nursery and maternelle.',
    educationSubsystem: 'Francophone',
    studyLevel: 'Nursery',
    periodModel: 'trimester',
    items: [
      { name: 'Trimestre 1', code: 'TR1' },
      { name: 'Trimestre 2', code: 'TR2' },
      { name: 'Trimestre 3', code: 'TR3' },
    ],
  },
  {
    key: 'fr-primary',
    label: 'Francophone Primary',
    description: '3 trimesters with a familiar Cameroon francophone layout.',
    educationSubsystem: 'Francophone',
    studyLevel: 'Primary',
    periodModel: 'trimester',
    items: [
      { name: 'Trimestre 1', code: 'TR1' },
      { name: 'Trimestre 2', code: 'TR2' },
      { name: 'Trimestre 3', code: 'TR3' },
    ],
  },
  {
    key: 'fr-secondary',
    label: 'Francophone Secondary',
    description: '6 sequences, ideal for collège and lycée report-card workflows.',
    educationSubsystem: 'Francophone',
    studyLevel: 'Secondary',
    periodModel: 'sequence',
    items: [
      { name: 'Séquence 1', code: 'SEQ1' },
      { name: 'Séquence 2', code: 'SEQ2' },
      { name: 'Séquence 3', code: 'SEQ3' },
      { name: 'Séquence 4', code: 'SEQ4' },
      { name: 'Séquence 5', code: 'SEQ5' },
      { name: 'Séquence 6', code: 'SEQ6' },
    ],
  },
  {
    key: 'fr-technical',
    label: 'Francophone Technical',
    description: '6 sequences for CETIC and technical francophone structures.',
    educationSubsystem: 'Francophone',
    studyLevel: 'Technical',
    periodModel: 'sequence',
    items: [
      { name: 'Séquence 1', code: 'SEQ1' },
      { name: 'Séquence 2', code: 'SEQ2' },
      { name: 'Séquence 3', code: 'SEQ3' },
      { name: 'Séquence 4', code: 'SEQ4' },
      { name: 'Séquence 5', code: 'SEQ5' },
      { name: 'Séquence 6', code: 'SEQ6' },
    ],
  },
  {
    key: 'en-nursery',
    label: 'Anglophone Nursery',
    description: '3 terms, simple and intuitive for English-speaking nursery schools.',
    educationSubsystem: 'Anglophone',
    studyLevel: 'Nursery',
    periodModel: 'term',
    items: [
      { name: 'First Term', code: 'T1' },
      { name: 'Second Term', code: 'T2' },
      { name: 'Third Term', code: 'T3' },
    ],
  },
  {
    key: 'en-primary',
    label: 'Anglophone Primary',
    description: '3 terms for Cameroon primary schools following the anglophone subsystem.',
    educationSubsystem: 'Anglophone',
    studyLevel: 'Primary',
    periodModel: 'term',
    items: [
      { name: 'First Term', code: 'T1' },
      { name: 'Second Term', code: 'T2' },
      { name: 'Third Term', code: 'T3' },
    ],
  },
  {
    key: 'en-secondary',
    label: 'Anglophone Secondary',
    description: '3 terms for General Certificate / anglophone secondary organization.',
    educationSubsystem: 'Anglophone',
    studyLevel: 'Secondary',
    periodModel: 'term',
    items: [
      { name: 'First Term', code: 'T1' },
      { name: 'Second Term', code: 'T2' },
      { name: 'Third Term', code: 'T3' },
    ],
  },
  {
    key: 'en-technical',
    label: 'Anglophone Technical',
    description: '3 terms for technical colleges in the anglophone subsystem.',
    educationSubsystem: 'Anglophone',
    studyLevel: 'Technical',
    periodModel: 'term',
    items: [
      { name: 'First Term', code: 'T1' },
      { name: 'Second Term', code: 'T2' },
      { name: 'Third Term', code: 'T3' },
    ],
  },
  {
    key: 'bilingual-university',
    label: 'University / Higher Education',
    description: '2 semesters for higher education and institutes.',
    educationSubsystem: 'Bilingual',
    studyLevel: 'University',
    periodModel: 'semester',
    items: [
      { name: 'Semester 1', code: 'SEM1' },
      { name: 'Semester 2', code: 'SEM2' },
    ],
  },
  {
    key: 'bilingual-other',
    label: 'Flexible 3-Part Year',
    description: 'Safe default for bilingual or custom institutions.',
    educationSubsystem: 'Bilingual',
    studyLevel: 'Other',
    periodModel: 'term',
    items: [
      { name: 'Period 1', code: 'P1' },
      { name: 'Period 2', code: 'P2' },
      { name: 'Period 3', code: 'P3' },
    ],
  },
];

export function findCameroonBlueprint(
  educationSubsystem: EducationSubsystem,
  studyLevel: StudyLevel
): CameroonAcademicBlueprint {
  return (
    CAMEROON_ACADEMIC_BLUEPRINTS.find(
      (item) => item.educationSubsystem === educationSubsystem && item.studyLevel === studyLevel
    ) ??
    CAMEROON_ACADEMIC_BLUEPRINTS.find((item) => item.studyLevel === studyLevel) ??
    CAMEROON_ACADEMIC_BLUEPRINTS.find((item) => item.educationSubsystem === educationSubsystem) ??
    CAMEROON_ACADEMIC_BLUEPRINTS[0]
  );
}
