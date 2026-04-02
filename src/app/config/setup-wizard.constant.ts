import {
  SetupWizardEducationSubsystem,
  SetupWizardStudyLevel,
  SetupWizardStudyLevelOption,
  SetupWizardTreeDefinition,
} from './setup-wizard.types';

export const SETUP_WIZARD_DEFAULT_SUBSYSTEM: SetupWizardEducationSubsystem = 'Francophone';
export const SETUP_WIZARD_DEFAULT_STUDY_LEVEL: SetupWizardStudyLevel = 'Primary';

export const SETUP_WIZARD_STUDY_LEVEL_ORDER: SetupWizardStudyLevel[] = [
  'Nursery',
  'Primary',
  'Secondary',
  'Technical',
];

const FR_STUDY_LEVEL_OPTIONS: SetupWizardStudyLevelOption[] = [
  { value: 'Nursery', label: 'Maternelle', help: 'Petite, moyenne et grande section.' },
  { value: 'Primary', label: 'Primaire', help: 'SIL, CP, CE1, CE2, CM1 et CM2.' },
  { value: 'Secondary', label: 'Secondaire', help: '6e jusqu’à la Terminale.' },
  { value: 'Technical', label: 'Technique', help: 'Cycle technique de base pour établissement technique.' },
];

const EN_STUDY_LEVEL_OPTIONS: SetupWizardStudyLevelOption[] = [
  { value: 'Nursery', label: 'Nursery', help: 'Nursery 1, Nursery 2 and Reception.' },
  { value: 'Primary', label: 'Primary', help: 'Class 1 to Class 6.' },
  { value: 'Secondary', label: 'Secondary', help: 'Form 1 to Upper Sixth.' },
  { value: 'Technical', label: 'Technical', help: 'Technical Year 1 to Technical Year 4.' },
];

const BI_STUDY_LEVEL_OPTIONS: SetupWizardStudyLevelOption[] = [
  { value: 'Nursery', label: 'Maternelle / Nursery', help: 'Dual-label nursery structure.' },
  { value: 'Primary', label: 'Primaire / Primary', help: 'Dual-label primary structure.' },
  { value: 'Secondary', label: 'Secondaire / Secondary', help: 'Dual-label secondary structure.' },
  { value: 'Technical', label: 'Technique / Technical', help: 'Dual-label technical structure.' },
];

export const SETUP_WIZARD_SUBSYSTEM_OPTIONS: Array<{
  value: SetupWizardEducationSubsystem;
  label: string;
  help: string;
}> = [
  { value: 'Francophone', label: 'Francophone', help: 'French labels only.' },
  { value: 'Anglophone', label: 'Anglophone', help: 'English labels only.' },
  { value: 'Bilingual', label: 'Bilingual', help: 'French and English labels together.' },
];

export const SETUP_WIZARD_STUDY_LEVEL_OPTIONS: Record<
  SetupWizardEducationSubsystem,
  SetupWizardStudyLevelOption[]
> = {
  Francophone: FR_STUDY_LEVEL_OPTIONS,
  Anglophone: EN_STUDY_LEVEL_OPTIONS,
  Bilingual: BI_STUDY_LEVEL_OPTIONS,
};

export const SETUP_WIZARD_TREE: SetupWizardTreeDefinition[] = [
  {
    subsystem: 'Francophone',
    studyLevel: 'Nursery',
    studyLevelLabel: 'Maternelle',
    help: 'Structure maternelle francophone.',
    rows: [
      { education_subsystem: 'Francophone', study_level: 'Nursery', code: 'ps', label_fr: 'Petite Section', label_en: 'Nursery 1', cycle_stage: 1, sort_order: 1, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Francophone', study_level: 'Nursery', code: 'ms', label_fr: 'Moyenne Section', label_en: 'Nursery 2', cycle_stage: 1, sort_order: 2, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Francophone', study_level: 'Nursery', code: 'gs', label_fr: 'Grande Section', label_en: 'Reception', cycle_stage: 1, sort_order: 3, is_terminal_class: true, is_active: true },
    ],
  },
  {
    subsystem: 'Francophone',
    studyLevel: 'Primary',
    studyLevelLabel: 'Primaire',
    help: 'Structure primaire francophone.',
    rows: [
      { education_subsystem: 'Francophone', study_level: 'Primary', code: 'sil', label_fr: 'SIL', label_en: 'Class 1', cycle_stage: 1, sort_order: 1, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Francophone', study_level: 'Primary', code: 'cp', label_fr: 'CP', label_en: 'Class 2', cycle_stage: 1, sort_order: 2, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Francophone', study_level: 'Primary', code: 'ce1', label_fr: 'CE1', label_en: 'Class 3', cycle_stage: 1, sort_order: 3, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Francophone', study_level: 'Primary', code: 'ce2', label_fr: 'CE2', label_en: 'Class 4', cycle_stage: 1, sort_order: 4, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Francophone', study_level: 'Primary', code: 'cm1', label_fr: 'CM1', label_en: 'Class 5', cycle_stage: 1, sort_order: 5, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Francophone', study_level: 'Primary', code: 'cm2', label_fr: 'CM2', label_en: 'Class 6', cycle_stage: 1, sort_order: 6, is_terminal_class: true, is_active: true },
    ],
  },
  {
    subsystem: 'Francophone',
    studyLevel: 'Secondary',
    studyLevelLabel: 'Secondaire',
    help: 'Structure secondaire francophone.',
    rows: [
      { education_subsystem: 'Francophone', study_level: 'Secondary', code: '6e', label_fr: '6e', label_en: 'Form 1', cycle_stage: 1, sort_order: 1, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Francophone', study_level: 'Secondary', code: '5e', label_fr: '5e', label_en: 'Form 2', cycle_stage: 1, sort_order: 2, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Francophone', study_level: 'Secondary', code: '4e', label_fr: '4e', label_en: 'Form 3', cycle_stage: 1, sort_order: 3, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Francophone', study_level: 'Secondary', code: '3e', label_fr: '3e', label_en: 'Form 4', cycle_stage: 1, sort_order: 4, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Francophone', study_level: 'Secondary', code: '2nde', label_fr: '2nde', label_en: 'Form 5', cycle_stage: 2, sort_order: 5, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Francophone', study_level: 'Secondary', code: '1ere', label_fr: '1ère', label_en: 'Lower Sixth', cycle_stage: 2, sort_order: 6, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Francophone', study_level: 'Secondary', code: 'term', label_fr: 'Terminale', label_en: 'Upper Sixth', cycle_stage: 2, sort_order: 7, is_terminal_class: true, is_active: true },
    ],
  },
  {
    subsystem: 'Francophone',
    studyLevel: 'Technical',
    studyLevelLabel: 'Technique',
    help: 'Structure technique francophone simplifiée.',
    rows: [
      { education_subsystem: 'Francophone', study_level: 'Technical', code: 'tech1', label_fr: 'Technique 1', label_en: 'Technical Year 1', cycle_stage: 1, sort_order: 1, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Francophone', study_level: 'Technical', code: 'tech2', label_fr: 'Technique 2', label_en: 'Technical Year 2', cycle_stage: 1, sort_order: 2, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Francophone', study_level: 'Technical', code: 'tech3', label_fr: 'Technique 3', label_en: 'Technical Year 3', cycle_stage: 1, sort_order: 3, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Francophone', study_level: 'Technical', code: 'tech4', label_fr: 'Technique 4', label_en: 'Technical Year 4', cycle_stage: 1, sort_order: 4, is_terminal_class: true, is_active: true },
    ],
  },
  {
    subsystem: 'Anglophone',
    studyLevel: 'Nursery',
    studyLevelLabel: 'Nursery',
    help: 'Standard anglophone nursery ladder.',
    rows: [
      { education_subsystem: 'Anglophone', study_level: 'Nursery', code: 'n1', label_fr: 'Petite Section', label_en: 'Nursery 1', cycle_stage: 1, sort_order: 1, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Anglophone', study_level: 'Nursery', code: 'n2', label_fr: 'Moyenne Section', label_en: 'Nursery 2', cycle_stage: 1, sort_order: 2, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Anglophone', study_level: 'Nursery', code: 'rec', label_fr: 'Grande Section', label_en: 'Reception', cycle_stage: 1, sort_order: 3, is_terminal_class: true, is_active: true },
    ],
  },
  {
    subsystem: 'Anglophone',
    studyLevel: 'Primary',
    studyLevelLabel: 'Primary',
    help: 'Standard anglophone primary ladder.',
    rows: [
      { education_subsystem: 'Anglophone', study_level: 'Primary', code: 'class1', label_fr: 'SIL', label_en: 'Class 1', cycle_stage: 1, sort_order: 1, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Anglophone', study_level: 'Primary', code: 'class2', label_fr: 'CP', label_en: 'Class 2', cycle_stage: 1, sort_order: 2, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Anglophone', study_level: 'Primary', code: 'class3', label_fr: 'CE1', label_en: 'Class 3', cycle_stage: 1, sort_order: 3, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Anglophone', study_level: 'Primary', code: 'class4', label_fr: 'CE2', label_en: 'Class 4', cycle_stage: 1, sort_order: 4, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Anglophone', study_level: 'Primary', code: 'class5', label_fr: 'CM1', label_en: 'Class 5', cycle_stage: 1, sort_order: 5, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Anglophone', study_level: 'Primary', code: 'class6', label_fr: 'CM2', label_en: 'Class 6', cycle_stage: 1, sort_order: 6, is_terminal_class: true, is_active: true },
    ],
  },
  {
    subsystem: 'Anglophone',
    studyLevel: 'Secondary',
    studyLevelLabel: 'Secondary',
    help: 'Standard anglophone secondary ladder.',
    rows: [
      { education_subsystem: 'Anglophone', study_level: 'Secondary', code: 'form1', label_fr: '6e', label_en: 'Form 1', cycle_stage: 1, sort_order: 1, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Anglophone', study_level: 'Secondary', code: 'form2', label_fr: '5e', label_en: 'Form 2', cycle_stage: 1, sort_order: 2, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Anglophone', study_level: 'Secondary', code: 'form3', label_fr: '4e', label_en: 'Form 3', cycle_stage: 1, sort_order: 3, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Anglophone', study_level: 'Secondary', code: 'form4', label_fr: '3e', label_en: 'Form 4', cycle_stage: 1, sort_order: 4, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Anglophone', study_level: 'Secondary', code: 'form5', label_fr: '2nde', label_en: 'Form 5', cycle_stage: 2, sort_order: 5, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Anglophone', study_level: 'Secondary', code: 'lower6', label_fr: '1ère', label_en: 'Lower Sixth', cycle_stage: 2, sort_order: 6, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Anglophone', study_level: 'Secondary', code: 'upper6', label_fr: 'Terminale', label_en: 'Upper Sixth', cycle_stage: 2, sort_order: 7, is_terminal_class: true, is_active: true },
    ],
  },
  {
    subsystem: 'Anglophone',
    studyLevel: 'Technical',
    studyLevelLabel: 'Technical',
    help: 'Standard anglophone technical ladder.',
    rows: [
      { education_subsystem: 'Anglophone', study_level: 'Technical', code: 'tech1', label_fr: 'Technique 1', label_en: 'Technical Year 1', cycle_stage: 1, sort_order: 1, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Anglophone', study_level: 'Technical', code: 'tech2', label_fr: 'Technique 2', label_en: 'Technical Year 2', cycle_stage: 1, sort_order: 2, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Anglophone', study_level: 'Technical', code: 'tech3', label_fr: 'Technique 3', label_en: 'Technical Year 3', cycle_stage: 1, sort_order: 3, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Anglophone', study_level: 'Technical', code: 'tech4', label_fr: 'Technique 4', label_en: 'Technical Year 4', cycle_stage: 1, sort_order: 4, is_terminal_class: true, is_active: true },
    ],
  },
  {
    subsystem: 'Bilingual',
    studyLevel: 'Nursery',
    studyLevelLabel: 'Maternelle / Nursery',
    help: 'Dual-label nursery ladder.',
    rows: [
      { education_subsystem: 'Bilingual', study_level: 'Nursery', code: 'ps_n1', label_fr: 'Petite Section', label_en: 'Nursery 1', cycle_stage: 1, sort_order: 1, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Bilingual', study_level: 'Nursery', code: 'ms_n2', label_fr: 'Moyenne Section', label_en: 'Nursery 2', cycle_stage: 1, sort_order: 2, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Bilingual', study_level: 'Nursery', code: 'gs_rec', label_fr: 'Grande Section', label_en: 'Reception', cycle_stage: 1, sort_order: 3, is_terminal_class: true, is_active: true },
    ],
  },
  {
    subsystem: 'Bilingual',
    studyLevel: 'Primary',
    studyLevelLabel: 'Primaire / Primary',
    help: 'Dual-label primary ladder.',
    rows: [
      { education_subsystem: 'Bilingual', study_level: 'Primary', code: 'sil_class1', label_fr: 'SIL', label_en: 'Class 1', cycle_stage: 1, sort_order: 1, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Bilingual', study_level: 'Primary', code: 'cp_class2', label_fr: 'CP', label_en: 'Class 2', cycle_stage: 1, sort_order: 2, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Bilingual', study_level: 'Primary', code: 'ce1_class3', label_fr: 'CE1', label_en: 'Class 3', cycle_stage: 1, sort_order: 3, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Bilingual', study_level: 'Primary', code: 'ce2_class4', label_fr: 'CE2', label_en: 'Class 4', cycle_stage: 1, sort_order: 4, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Bilingual', study_level: 'Primary', code: 'cm1_class5', label_fr: 'CM1', label_en: 'Class 5', cycle_stage: 1, sort_order: 5, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Bilingual', study_level: 'Primary', code: 'cm2_class6', label_fr: 'CM2', label_en: 'Class 6', cycle_stage: 1, sort_order: 6, is_terminal_class: true, is_active: true },
    ],
  },
  {
    subsystem: 'Bilingual',
    studyLevel: 'Secondary',
    studyLevelLabel: 'Secondaire / Secondary',
    help: 'Dual-label secondary ladder.',
    rows: [
      { education_subsystem: 'Bilingual', study_level: 'Secondary', code: '6e_form1', label_fr: '6e', label_en: 'Form 1', cycle_stage: 1, sort_order: 1, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Bilingual', study_level: 'Secondary', code: '5e_form2', label_fr: '5e', label_en: 'Form 2', cycle_stage: 1, sort_order: 2, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Bilingual', study_level: 'Secondary', code: '4e_form3', label_fr: '4e', label_en: 'Form 3', cycle_stage: 1, sort_order: 3, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Bilingual', study_level: 'Secondary', code: '3e_form4', label_fr: '3e', label_en: 'Form 4', cycle_stage: 1, sort_order: 4, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Bilingual', study_level: 'Secondary', code: '2nde_form5', label_fr: '2nde', label_en: 'Form 5', cycle_stage: 2, sort_order: 5, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Bilingual', study_level: 'Secondary', code: '1ere_lower6', label_fr: '1ère', label_en: 'Lower Sixth', cycle_stage: 2, sort_order: 6, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Bilingual', study_level: 'Secondary', code: 'term_upper6', label_fr: 'Terminale', label_en: 'Upper Sixth', cycle_stage: 2, sort_order: 7, is_terminal_class: true, is_active: true },
    ],
  },
  {
    subsystem: 'Bilingual',
    studyLevel: 'Technical',
    studyLevelLabel: 'Technique / Technical',
    help: 'Dual-label technical ladder.',
    rows: [
      { education_subsystem: 'Bilingual', study_level: 'Technical', code: 'tech1', label_fr: 'Technique 1', label_en: 'Technical Year 1', cycle_stage: 1, sort_order: 1, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Bilingual', study_level: 'Technical', code: 'tech2', label_fr: 'Technique 2', label_en: 'Technical Year 2', cycle_stage: 1, sort_order: 2, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Bilingual', study_level: 'Technical', code: 'tech3', label_fr: 'Technique 3', label_en: 'Technical Year 3', cycle_stage: 1, sort_order: 3, is_terminal_class: false, is_active: true },
      { education_subsystem: 'Bilingual', study_level: 'Technical', code: 'tech4', label_fr: 'Technique 4', label_en: 'Technical Year 4', cycle_stage: 1, sort_order: 4, is_terminal_class: true, is_active: true },
    ],
  },
];

export function getSetupWizardStudyLevelOptions(
  subsystem: SetupWizardEducationSubsystem
): SetupWizardStudyLevelOption[] {
  return SETUP_WIZARD_STUDY_LEVEL_OPTIONS[subsystem] ?? SETUP_WIZARD_STUDY_LEVEL_OPTIONS.Francophone;
}

export function getSetupWizardStudyLevelLabel(
  subsystem: SetupWizardEducationSubsystem,
  level: SetupWizardStudyLevel
): string {
  return getSetupWizardStudyLevelOptions(subsystem).find((item) => item.value === level)?.label ?? level;
}
