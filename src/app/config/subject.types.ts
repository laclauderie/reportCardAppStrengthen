export type SubjectStudyLevel =
  | 'Nursery'
  | 'Primary'
  | 'Secondary'
  | 'Technical'
  | 'University'
  | 'Other';
export type SubjectEducationSubsystem = 'Francophone' | 'Anglophone' | 'Bilingual';

export type SubjectRow = {
  id: string;
  establishment_id: string;
  name: string;
  code: string | null;
  education_subsystem: SubjectEducationSubsystem;
  study_level: SubjectStudyLevel;
  subject_group: string | null;
  coefficient: string;
  max_score: string;
  is_optional: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type SubjectCreateInput = {
  establishment_id?: string;
  name: string;
  code?: string | null;
  education_subsystem: SubjectEducationSubsystem;
  study_level: SubjectStudyLevel;
  subject_group?: string | null;
  coefficient?: number;
  max_score?: number;
  is_optional?: boolean;
  is_active?: boolean;
};

export type SubjectUpdatePatch = Partial<
  Pick<
    SubjectRow,
    | 'name'
    | 'code'
    | 'education_subsystem'
    | 'study_level'
    | 'subject_group'
    | 'coefficient'
    | 'max_score'
    | 'is_optional'
    | 'is_active'
  >
>;
