export type GradeLevelStudyLevel =
  | 'Nursery'
  | 'Primary'
  | 'Secondary'
  | 'Technical'
  | 'University'
  | 'Other'
  | 'Secondary1'
  | 'Secondary2';

export type GradeLevelEducationSubsystem = 'Francophone' | 'Anglophone' | 'Bilingual';

export type GradeLevelRow = {
  id: string;
  establishment_id: string;
  name: string;
  code: string | null;
  education_subsystem: GradeLevelEducationSubsystem;
  study_level: GradeLevelStudyLevel;
  cycle_stage: number;
  sort_order: number;
  is_terminal_class: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type GradeLevelCreateInput = {
  establishment_id?: string;
  name: string;
  code?: string | null;
  education_subsystem: GradeLevelEducationSubsystem;
  study_level: GradeLevelStudyLevel;
  cycle_stage?: number;
  sort_order?: number;
  is_terminal_class?: boolean;
  is_active?: boolean;
};

export type GradeLevelUpdatePatch = Partial<
  Pick<
    GradeLevelRow,
    | 'name'
    | 'code'
    | 'education_subsystem'
    | 'study_level'
    | 'cycle_stage'
    | 'sort_order'
    | 'is_terminal_class'
    | 'is_active'
  >
>;
