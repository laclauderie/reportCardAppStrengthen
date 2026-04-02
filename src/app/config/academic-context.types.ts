export type EducationSubsystem = 'Francophone' | 'Anglophone' | 'Bilingual';
export type StudyLevel =
  | 'Nursery'
  | 'Primary'
  | 'Secondary'
  | 'Technical'
  | 'University'
  | 'Other';

export type SmartAcademicContext = {
  educationSubsystem: EducationSubsystem;
  studyLevel: StudyLevel;
};

export type RecommendedPeriodDraft = {
  name: string;
  code: string | null;
  periodType: 'sequence' | 'trimester' | 'term' | 'semester' | 'year_total';
  sortOrder: number;
  startDate: string | null;
  endDate: string | null;
};

export type RecommendedSubjectDraft = {
  name: string;
  code: string | null;
  subjectGroup: string | null;
  coefficient: number;
  maxScore: number;
  isOptional: boolean;
};

export type SmartContextPreset = {
  key: string;
  label: string;
  context: SmartAcademicContext;
  periodModel: 'sequence' | 'trimester' | 'term' | 'semester';
  periodCount: number;
  periodLabels: Array<{ name: string; code: string | null }>;
  recommendedSubjects: RecommendedSubjectDraft[];
};
