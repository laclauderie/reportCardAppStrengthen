import { SubjectEducationSubsystem, SubjectStudyLevel } from './subject.types';

export type SubjectStudyLevelOption = {
  value: SubjectStudyLevel;
  label: string;
  hint: string;
};

export const SUBJECT_STUDY_LEVELS: readonly SubjectStudyLevel[] = [
  'Nursery',
  'Primary',
  'Secondary',
  'Technical',
  'University',
  'Other',
] as const;

export const SUBJECT_SUBSYSTEMS: readonly SubjectEducationSubsystem[] = [
  'Francophone',
  'Anglophone',
  'Bilingual',
] as const;

export const SUBJECT_STUDY_LEVEL_OPTIONS_BY_SUBSYSTEM: Record<
  SubjectEducationSubsystem,
  SubjectStudyLevelOption[]
> = {
  Anglophone: [
    { value: 'Nursery', label: 'Nursery', hint: 'Early childhood learning areas' },
    { value: 'Primary', label: 'Primary', hint: 'Core primary-school subjects' },
    { value: 'Secondary', label: 'Secondary', hint: 'College and high-school subjects' },
    { value: 'Technical', label: 'Technical', hint: 'Technical and vocational subjects' },
    { value: 'University', label: 'University', hint: 'Higher-education modules and units' },
    { value: 'Other', label: 'Other', hint: 'Custom school structure' },
  ],
  Francophone: [
    { value: 'Nursery', label: 'Maternelle', hint: 'Domaines d’apprentissage de base' },
    { value: 'Primary', label: 'Primaire', hint: 'Matières fondamentales du primaire' },
    { value: 'Secondary', label: 'Secondaire', hint: 'Matières du collège et du lycée' },
    { value: 'Technical', label: 'Technique', hint: 'Filières techniques et professionnelles' },
    { value: 'University', label: 'Supérieur', hint: 'Unités d’enseignement du supérieur' },
    { value: 'Other', label: 'Autre', hint: 'Organisation personnalisée' },
  ],
  Bilingual: [
    { value: 'Nursery', label: 'Nursery / Maternelle', hint: 'Early learning areas in both systems' },
    { value: 'Primary', label: 'Primary / Primaire', hint: 'Core primary subjects for both systems' },
    { value: 'Secondary', label: 'Secondary / Secondaire', hint: 'Secondary subjects across both systems' },
    { value: 'Technical', label: 'Technical / Technique', hint: 'Technical and vocational subjects' },
    { value: 'University', label: 'University / Supérieur', hint: 'Higher-education modules and units' },
    { value: 'Other', label: 'Other / Autre', hint: 'Custom bilingual structure' },
  ],
};

export const SUBJECT_STUDY_LEVEL_LABELS: Record<SubjectStudyLevel, string> = {
  Nursery: 'Nursery',
  Primary: 'Primary',
  Secondary: 'Secondary',
  Technical: 'Technical',
  University: 'University',
  Other: 'Other',
};

export const SUBJECT_SUBSYSTEM_LABELS: Record<SubjectEducationSubsystem, string> = {
  Francophone: 'Francophone',
  Anglophone: 'Anglophone',
  Bilingual: 'Bilingual',
};

export const SUBJECT_DEFAULTS = {
  education_subsystem: 'Anglophone' as SubjectEducationSubsystem,
  study_level: 'Primary' as SubjectStudyLevel,
  coefficient: 1,
  max_score: 20,
  is_optional: false,
  is_active: true,
} as const;

export const SUBJECT_GROUP_PRESETS = [
  'Sciences',
  'Languages',
  'Arts',
  'Humanities',
  'Technical',
  'Sports',
] as const;

export const SUBJECT_TEMPLATE_MAP: Record<
  SubjectEducationSubsystem,
  Record<SubjectStudyLevel, string[]>
> = {
  Anglophone: {
    Nursery: ['Language Development', 'Numeracy', 'Creative Arts', 'Environmental Awareness'],
    Primary: ['English Language', 'Mathematics', 'Science', 'Social Studies', 'ICT', 'French'],
    Secondary: ['English Language', 'French', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'History', 'Geography'],
    Technical: ['Technical Drawing', 'Applied Mathematics', 'Electricity', 'Mechanics', 'ICT', 'Workshop Practice'],
    University: ['Communication Skills', 'Research Methods', 'Major Course', 'Elective Course'],
    Other: ['General Studies'],
  },
  Francophone: {
    Nursery: ['Langage', 'Pré-numération', 'Motricité', 'Éveil au monde'],
    Primary: ['Lecture', 'Expression écrite', 'Mathématiques', 'Sciences', 'Éducation civique', 'Anglais'],
    Secondary: ['Français', 'Anglais', 'Mathématiques', 'Physique', 'Chimie', 'SVT', 'Histoire', 'Géographie'],
    Technical: ['Dessin technique', 'Mathématiques appliquées', 'Électricité', 'Mécanique', 'Informatique', 'Travaux pratiques'],
    University: ['Méthodologie universitaire', 'UE majeure', 'UE mineure', 'Méthodologie de recherche'],
    Other: ['Culture générale'],
  },
  Bilingual: {
    Nursery: ['Language / Langage', 'Numeracy / Pré-numération', 'Creative Arts / Arts créatifs', 'Discovery / Éveil'],
    Primary: ['English / Anglais', 'French / Français', 'Mathematics / Mathématiques', 'Science / Sciences', 'ICT / Informatique'],
    Secondary: ['English / Anglais', 'French / Français', 'Mathematics / Mathématiques', 'Physics / Physique', 'Chemistry / Chimie', 'Biology / SVT'],
    Technical: ['Technical Drawing / Dessin technique', 'ICT / Informatique', 'Electricity / Électricité', 'Mechanics / Mécanique'],
    University: ['Communication / Communication', 'Research Methods / Méthodologie', 'Major Course / UE majeure'],
    Other: ['General Studies / Culture générale'],
  },
};
