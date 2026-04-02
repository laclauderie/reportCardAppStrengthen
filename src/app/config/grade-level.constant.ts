import { GradeLevelEducationSubsystem, GradeLevelStudyLevel } from './grade-level.types';

export type GradeLevelOption = {
  value: GradeLevelStudyLevel;
  label: string;
  hint: string;
};

export type CycleStageOption = {
  value: number;
  label: string;
  hint: string;
};

export const GRADE_LEVEL_SUBSYSTEMS: GradeLevelEducationSubsystem[] = [
  'Francophone',
  'Anglophone',
  'Bilingual',
];

export const GRADE_LEVEL_STUDY_LEVELS: GradeLevelStudyLevel[] = [
  'Nursery',
  'Primary',
  'Secondary',
  'Technical',
  'University',
  'Other',
];

export const GRADE_LEVEL_STUDY_LEVEL_OPTIONS_BY_SUBSYSTEM: Record<
  GradeLevelEducationSubsystem,
  GradeLevelOption[]
> = {
  Anglophone: [
    { value: 'Nursery', label: 'Nursery', hint: 'Early childhood classes' },
    { value: 'Primary', label: 'Primary', hint: 'Class 1 to Class 6' },
    { value: 'Secondary', label: 'Secondary', hint: 'Form 1 to Upper Sixth' },
    { value: 'Technical', label: 'Technical', hint: 'Technical secondary track' },
    { value: 'University', label: 'University', hint: 'Higher education structure' },
    { value: 'Other', label: 'Other', hint: 'Custom structure' },
  ],
  Francophone: [
    { value: 'Nursery', label: 'Maternelle', hint: 'Petite, Moyenne, Grande Section' },
    { value: 'Primary', label: 'Primaire', hint: 'SIL to CM2' },
    { value: 'Secondary', label: 'Secondaire', hint: '6e to Terminale' },
    { value: 'Technical', label: 'Technique', hint: 'Technical secondary track' },
    { value: 'University', label: 'Supérieur', hint: 'Higher education structure' },
    { value: 'Other', label: 'Autre', hint: 'Custom structure' },
  ],
  Bilingual: [
    { value: 'Nursery', label: 'Nursery / Maternelle', hint: 'Nursery or maternelle classes' },
    { value: 'Primary', label: 'Primary / Primaire', hint: 'Class 1–6 or SIL–CM2' },
    { value: 'Secondary', label: 'Secondary / Secondaire', hint: 'Forms or collège / lycée' },
    { value: 'Technical', label: 'Technical / Technique', hint: 'Technical secondary track' },
    { value: 'University', label: 'University / Supérieur', hint: 'Higher education structure' },
    { value: 'Other', label: 'Other / Autre', hint: 'Custom structure' },
  ],
};

export const GRADE_LEVEL_CYCLE_STAGE_OPTIONS_BY_STUDY_LEVEL: Record<
  GradeLevelStudyLevel,
  CycleStageOption[]
> = {
  Nursery: [{ value: 1, label: 'Cycle 1', hint: 'Early childhood / maternelle' }],
  Primary: [{ value: 2, label: 'Cycle 2', hint: 'Primary / basic education' }],
  Secondary: [{ value: 3, label: 'Cycle 3', hint: 'General secondary education' }],
  Technical: [{ value: 3, label: 'Cycle 3', hint: 'Technical secondary education' }],
  University: [{ value: 4, label: 'Cycle 4', hint: 'Higher education' }],
  Other: [{ value: 5, label: 'Cycle 5', hint: 'Custom or other structure' }],
  Secondary1: [{ value: 3, label: 'Cycle 3', hint: 'Legacy secondary value' }],
  Secondary2: [{ value: 3, label: 'Cycle 3', hint: 'Legacy secondary value' }],
};

export const GRADE_LEVEL_DEFAULTS = {
  education_subsystem: 'Anglophone' as GradeLevelEducationSubsystem,
  study_level: 'Primary' as GradeLevelStudyLevel,
  cycle_stage: 2,
  sort_order: 1,
  is_terminal_class: false,
  is_active: true,
} as const;
