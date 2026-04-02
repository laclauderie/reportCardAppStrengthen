import { GradeLevelCreateInput } from './grade-level.types';

export type SetupWizardEducationSubsystem = 'Francophone' | 'Anglophone' | 'Bilingual';
export type SetupWizardStudyLevel = 'Nursery' | 'Primary' | 'Secondary' | 'Technical';

export interface SetupWizardStudyLevelOption {
  value: SetupWizardStudyLevel;
  label: string;
  help: string;
}

export interface SetupWizardFormValue {
  educationSubsystem: SetupWizardEducationSubsystem;
  studyLevels: SetupWizardStudyLevel[];
  academicYearId: string | null;
  replaceExisting: boolean;
}

export interface SetupWizardGradeLevelTemplateRow {
  id?: string;
  education_subsystem: SetupWizardEducationSubsystem;
  study_level: SetupWizardStudyLevel;
  code: string;
  label_fr: string;
  label_en: string;
  cycle_stage: number;
  sort_order: number;
  is_terminal_class: boolean;
  is_active: boolean;
}

export interface SetupWizardPreviewGradeLevel {
  code: string;
  label: string;
  cycleStage: number;
  isTerminalClass: boolean;
}

export interface SetupWizardPreviewBlock {
  studyLevel: SetupWizardStudyLevel;
  studyLevelLabel: string;
  gradeLevels: SetupWizardPreviewGradeLevel[];
}

export interface SetupWizardGenerationResult {
  createdCount: number;
  usedRpc: boolean;
  usedTemplateTable: boolean;
}

export interface SetupWizardTreeDefinition {
  subsystem: SetupWizardEducationSubsystem;
  studyLevel: SetupWizardStudyLevel;
  studyLevelLabel: string;
  help: string;
  rows: SetupWizardGradeLevelTemplateRow[];
}

export type SetupWizardBulkGradeLevelInput = Omit<GradeLevelCreateInput, 'study_level' | 'education_subsystem'> & {
  study_level: SetupWizardStudyLevel;
  education_subsystem: SetupWizardEducationSubsystem;
};
