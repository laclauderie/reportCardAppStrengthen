import { SmartContextPreset } from './academic-context.types';

const COMMON_PRIMARY_SUBJECTS = [
  { name: 'Mathematics', code: 'MATH', subjectGroup: 'Core', coefficient: 1, maxScore: 20, isOptional: false },
  { name: 'English Language', code: 'ENG', subjectGroup: 'Languages', coefficient: 1, maxScore: 20, isOptional: false },
  { name: 'French Language', code: 'FRE', subjectGroup: 'Languages', coefficient: 1, maxScore: 20, isOptional: false },
  { name: 'Science', code: 'SCI', subjectGroup: 'Core', coefficient: 1, maxScore: 20, isOptional: false },
  { name: 'Social Studies', code: 'SST', subjectGroup: 'Humanities', coefficient: 1, maxScore: 20, isOptional: false },
  { name: 'ICT', code: 'ICT', subjectGroup: 'Technology', coefficient: 1, maxScore: 20, isOptional: false },
  { name: 'Civic Education', code: 'CIV', subjectGroup: 'Humanities', coefficient: 1, maxScore: 20, isOptional: false },
];

const COMMON_SECONDARY_SUBJECTS = [
  { name: 'Mathematics', code: 'MATH', subjectGroup: 'Core', coefficient: 2, maxScore: 20, isOptional: false },
  { name: 'English Language', code: 'ENG', subjectGroup: 'Languages', coefficient: 2, maxScore: 20, isOptional: false },
  { name: 'French Language', code: 'FRE', subjectGroup: 'Languages', coefficient: 2, maxScore: 20, isOptional: false },
  { name: 'Biology', code: 'BIO', subjectGroup: 'Sciences', coefficient: 2, maxScore: 20, isOptional: false },
  { name: 'Chemistry', code: 'CHEM', subjectGroup: 'Sciences', coefficient: 2, maxScore: 20, isOptional: false },
  { name: 'Physics', code: 'PHY', subjectGroup: 'Sciences', coefficient: 2, maxScore: 20, isOptional: false },
  { name: 'History', code: 'HIST', subjectGroup: 'Humanities', coefficient: 1, maxScore: 20, isOptional: false },
  { name: 'Geography', code: 'GEO', subjectGroup: 'Humanities', coefficient: 1, maxScore: 20, isOptional: false },
  { name: 'ICT', code: 'ICT', subjectGroup: 'Technology', coefficient: 1, maxScore: 20, isOptional: false },
];

const TECHNICAL_SUBJECTS = [
  { name: 'Technical Drawing', code: 'TD', subjectGroup: 'Technical', coefficient: 2, maxScore: 20, isOptional: false },
  { name: 'Workshop Practice', code: 'WP', subjectGroup: 'Technical', coefficient: 3, maxScore: 20, isOptional: false },
  { name: 'Applied Electricity', code: 'AE', subjectGroup: 'Technical', coefficient: 2, maxScore: 20, isOptional: false },
  { name: 'Mechanics', code: 'MEC', subjectGroup: 'Technical', coefficient: 2, maxScore: 20, isOptional: false },
];

const UNIVERSITY_SUBJECTS = [
  { name: 'Continuous Assessment', code: 'CA', subjectGroup: 'Evaluation', coefficient: 2, maxScore: 20, isOptional: false },
  { name: 'Midterm Examination', code: 'MID', subjectGroup: 'Evaluation', coefficient: 2, maxScore: 20, isOptional: false },
  { name: 'Final Examination', code: 'FINAL', subjectGroup: 'Evaluation', coefficient: 3, maxScore: 20, isOptional: false },
];

export const SMART_CONTEXT_PRESETS: SmartContextPreset[] = [
  {
    key: 'fr-primary',
    label: 'Francophone Primary',
    context: { educationSubsystem: 'Francophone', studyLevel: 'Primary' },
    periodModel: 'trimester',
    periodCount: 3,
    periodLabels: [
      { name: 'Trimestre 1', code: 'TR1' },
      { name: 'Trimestre 2', code: 'TR2' },
      { name: 'Trimestre 3', code: 'TR3' },
    ],
    recommendedSubjects: COMMON_PRIMARY_SUBJECTS,
  },
  {
    key: 'fr-secondary',
    label: 'Francophone Secondary',
    context: { educationSubsystem: 'Francophone', studyLevel: 'Secondary' },
    periodModel: 'sequence',
    periodCount: 6,
    periodLabels: [
      { name: 'Séquence 1', code: 'SEQ1' },
      { name: 'Séquence 2', code: 'SEQ2' },
      { name: 'Séquence 3', code: 'SEQ3' },
      { name: 'Séquence 4', code: 'SEQ4' },
      { name: 'Séquence 5', code: 'SEQ5' },
      { name: 'Séquence 6', code: 'SEQ6' },
    ],
    recommendedSubjects: COMMON_SECONDARY_SUBJECTS,
  },
  {
    key: 'en-primary',
    label: 'Anglophone Primary',
    context: { educationSubsystem: 'Anglophone', studyLevel: 'Primary' },
    periodModel: 'term',
    periodCount: 3,
    periodLabels: [
      { name: 'Term 1', code: 'T1' },
      { name: 'Term 2', code: 'T2' },
      { name: 'Term 3', code: 'T3' },
    ],
    recommendedSubjects: COMMON_PRIMARY_SUBJECTS,
  },
  {
    key: 'en-secondary',
    label: 'Anglophone Secondary',
    context: { educationSubsystem: 'Anglophone', studyLevel: 'Secondary' },
    periodModel: 'term',
    periodCount: 3,
    periodLabels: [
      { name: 'Term 1', code: 'T1' },
      { name: 'Term 2', code: 'T2' },
      { name: 'Term 3', code: 'T3' },
    ],
    recommendedSubjects: COMMON_SECONDARY_SUBJECTS,
  },
  {
    key: 'technical',
    label: 'Technical Secondary',
    context: { educationSubsystem: 'Bilingual', studyLevel: 'Technical' },
    periodModel: 'sequence',
    periodCount: 6,
    periodLabels: [
      { name: 'Sequence 1', code: 'SEQ1' },
      { name: 'Sequence 2', code: 'SEQ2' },
      { name: 'Sequence 3', code: 'SEQ3' },
      { name: 'Sequence 4', code: 'SEQ4' },
      { name: 'Sequence 5', code: 'SEQ5' },
      { name: 'Sequence 6', code: 'SEQ6' },
    ],
    recommendedSubjects: [...COMMON_SECONDARY_SUBJECTS, ...TECHNICAL_SUBJECTS],
  },
  {
    key: 'university',
    label: 'University / Higher Education',
    context: { educationSubsystem: 'Bilingual', studyLevel: 'University' },
    periodModel: 'semester',
    periodCount: 2,
    periodLabels: [
      { name: 'Semester 1', code: 'S1' },
      { name: 'Semester 2', code: 'S2' },
    ],
    recommendedSubjects: UNIVERSITY_SUBJECTS,
  },
];