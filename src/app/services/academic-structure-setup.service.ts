import { Injectable } from '@angular/core';
import { GradeLevelsService } from './grade-levels.service';
import { SetupContextService } from './setup-context.service';
import { SupabaseService } from './supabase.service';
import { SmartAcademicSetupService } from './smart-academic-setup.service';
import {
  getSetupWizardStudyLevelLabel,
  SETUP_WIZARD_STUDY_LEVEL_ORDER,
  SETUP_WIZARD_TREE,
} from '../config/setup-wizard.constant';
import {
  SetupWizardEducationSubsystem,
  SetupWizardFormValue,
  SetupWizardGenerationResult,
  SetupWizardGradeLevelTemplateRow,
  SetupWizardPreviewBlock,
  SetupWizardStudyLevel,
  SetupWizardTreeDefinition,
} from '../config/setup-wizard.types';

@Injectable({ providedIn: 'root' })
export class AcademicStructureSetupService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly gradeLevelsService: GradeLevelsService,
    private readonly setupContextService: SetupContextService,
    private readonly smartAcademicSetupService: SmartAcademicSetupService
  ) {}

  listStudyLevels(subsystem: SetupWizardEducationSubsystem): SetupWizardStudyLevel[] {
    return SETUP_WIZARD_STUDY_LEVEL_ORDER.filter((level) =>
      SETUP_WIZARD_TREE.some((row) => row.subsystem === subsystem && row.studyLevel === level)
    );
  }

  getStudyLevelLabel(subsystem: SetupWizardEducationSubsystem, level: SetupWizardStudyLevel): string {
    return getSetupWizardStudyLevelLabel(subsystem, level);
  }

  buildDisplayLabel(
    subsystem: SetupWizardEducationSubsystem,
    row: Pick<SetupWizardGradeLevelTemplateRow, 'label_fr' | 'label_en'>
  ): string {
    if (subsystem === 'Francophone') return row.label_fr;
    if (subsystem === 'Anglophone') return row.label_en;
    return `${row.label_fr} / ${row.label_en}`;
  }

  private getStaticTemplates(
    subsystem: SetupWizardEducationSubsystem,
    studyLevels: SetupWizardStudyLevel[]
  ): SetupWizardGradeLevelTemplateRow[] {
    const matchingTrees: SetupWizardTreeDefinition[] = SETUP_WIZARD_TREE.filter(
      (row: SetupWizardTreeDefinition) => row.subsystem === subsystem && studyLevels.includes(row.studyLevel)
    );

    const rows: SetupWizardGradeLevelTemplateRow[] = [];
    matchingTrees.forEach((tree: SetupWizardTreeDefinition) => {
      tree.rows.forEach((row: SetupWizardGradeLevelTemplateRow) => rows.push(row));
    });

    rows.sort((a: SetupWizardGradeLevelTemplateRow, b: SetupWizardGradeLevelTemplateRow) => {
      if (a.study_level === b.study_level) return a.sort_order - b.sort_order;
      return (
        SETUP_WIZARD_STUDY_LEVEL_ORDER.indexOf(a.study_level) -
        SETUP_WIZARD_STUDY_LEVEL_ORDER.indexOf(b.study_level)
      );
    });

    return rows;
  }

  async listTemplates(
    subsystem: SetupWizardEducationSubsystem,
    studyLevels: SetupWizardStudyLevel[]
  ): Promise<{ rows: SetupWizardGradeLevelTemplateRow[]; usedTemplateTable: boolean }> {
    if (!studyLevels.length) {
      return { rows: [], usedTemplateTable: false };
    }

    try {
      const { data, error } = await this.supabase.client
        .from('grade_level_templates')
        .select('*')
        .eq('education_subsystem', subsystem)
        .in('study_level', studyLevels)
        .eq('is_active', true)
        .order('study_level', { ascending: true })
        .order('sort_order', { ascending: true });

      if (error) throw error;

      const rows = (data ?? []) as SetupWizardGradeLevelTemplateRow[];
      if (rows.length) {
        return { rows, usedTemplateTable: true };
      }
    } catch {
      // fall back to constants below
    }

    return {
      rows: this.getStaticTemplates(subsystem, studyLevels),
      usedTemplateTable: false,
    };
  }

  async preview(
    subsystem: SetupWizardEducationSubsystem,
    studyLevels: SetupWizardStudyLevel[]
  ): Promise<{ blocks: SetupWizardPreviewBlock[]; usedTemplateTable: boolean }> {
    const { rows, usedTemplateTable } = await this.listTemplates(subsystem, studyLevels);

    const blocks: SetupWizardPreviewBlock[] = studyLevels.map((studyLevel: SetupWizardStudyLevel) => ({
      studyLevel,
      studyLevelLabel: this.getStudyLevelLabel(subsystem, studyLevel),
      gradeLevels: rows
        .filter((row: SetupWizardGradeLevelTemplateRow) => row.study_level === studyLevel)
        .map((row: SetupWizardGradeLevelTemplateRow) => ({
          code: row.code,
          label: this.buildDisplayLabel(subsystem, row),
          cycleStage: row.cycle_stage,
          isTerminalClass: row.is_terminal_class,
        })),
    }));

    return {
      blocks,
      usedTemplateTable,
    };
  }

  async generate(form: SetupWizardFormValue, establishmentId?: string): Promise<SetupWizardGenerationResult> {
    const subsystem = form.educationSubsystem;
    const studyLevels = Array.from(new Set(form.studyLevels));
    if (!studyLevels.length) {
      throw new Error('Select at least one study level.');
    }

    const estId = String(establishmentId ?? localStorage.getItem('rc_establishment_id') ?? '').trim();
    if (!estId) {
      throw new Error('No establishment selected.');
    }

    try {
      const { data, error } = await this.supabase.client.rpc('rpc_generate_grade_levels_from_templates', {
        p_establishment_id: estId,
        p_education_subsystem: subsystem,
        p_study_levels: studyLevels,
        p_replace_existing: Boolean(form.replaceExisting),
      });

      if (error) throw error;

      this.setupContextService.setContext({
        academicYearId: form.academicYearId,
        educationSubsystem: subsystem,
        studyLevel: studyLevels[0],
      });

      return {
        createdCount: Number(data ?? 0),
        usedRpc: true,
        usedTemplateTable: true,
      };
    } catch {
      const { rows, usedTemplateTable } = await this.listTemplates(subsystem, studyLevels);

      const payloads = rows.map((row: SetupWizardGradeLevelTemplateRow) => ({
        establishment_id: estId,
        name: this.buildDisplayLabel(subsystem, row),
        code: row.code,
        education_subsystem: subsystem,
        study_level: row.study_level,
        cycle_stage: row.cycle_stage,
        sort_order: row.sort_order,
        is_terminal_class: row.is_terminal_class,
        is_active: row.is_active,
      }));

      let createdCount = 0;

      if (form.replaceExisting) {
        for (const level of studyLevels) {
          try {
            await this.gradeLevelsService.deleteLadder(subsystem, level, estId);
          } catch {
            // keep going; we can still attempt inserts
          }
        }
      }

      if (payloads.length) {
        try {
          createdCount = await this.gradeLevelsService.bulkCreate(payloads, estId);
        } catch {
          createdCount = 0;
          for (const level of studyLevels) {
            const count = await this.smartAcademicSetupService.createRecommendedGradeLevels({
              educationSubsystem: subsystem,
              studyLevel: level,
            });
            createdCount += Number(count ?? 0);
          }
        }
      }

      this.setupContextService.setContext({
        academicYearId: form.academicYearId,
        educationSubsystem: subsystem,
        studyLevel: studyLevels[0],
      });

      return {
        createdCount,
        usedRpc: false,
        usedTemplateTable,
      };
    }
  }
}
