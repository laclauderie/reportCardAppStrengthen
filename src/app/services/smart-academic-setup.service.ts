import { Injectable } from '@angular/core';
import { AcademicPeriodService } from './academic-period.service';
import { AcademicYearService } from './academic-year.service';
import { SubjectsService } from './subjects.service';
import { ClassesService } from './classes.service';
import { GradeLevelsService } from './grade-levels.service';
import { GradeLevelSubjectsService } from './grade-level-subjects.service';
import { SupabaseService } from './supabase.service';
import {
  RecommendedPeriodDraft,
  RecommendedSubjectDraft,
  SmartAcademicContext,
} from '../config/academic-context.types';
import { AcademicYearRow } from '../config/academic-year.types';
import { GradeLevelCreateInput, GradeLevelRow } from '../config/grade-level.types';

@Injectable({ providedIn: 'root' })
export class SmartAcademicSetupService {
  constructor(
    private readonly academicPeriodService: AcademicPeriodService,
    private readonly academicYearService: AcademicYearService,
    private readonly subjectsService: SubjectsService,
    private readonly classesService: ClassesService,
    private readonly gradeLevelsService: GradeLevelsService,
    private readonly gradeLevelSubjectsService: GradeLevelSubjectsService,
    private readonly supabase: SupabaseService
  ) {}

  normalizeStudyLevel(value: string | null | undefined): SmartAcademicContext['studyLevel'] {
    const raw = String(value ?? '').trim();
    if (
      raw === 'Nursery' ||
      raw === 'Primary' ||
      raw === 'Secondary' ||
      raw === 'Technical' ||
      raw === 'University' ||
      raw === 'Other'
    ) {
      return raw;
    }

    return 'Secondary';
  }

  normalizeSubsystem(value: string | null | undefined): SmartAcademicContext['educationSubsystem'] {
    const raw = String(value ?? '').trim();
    if (raw === 'Francophone' || raw === 'Anglophone' || raw === 'Bilingual') return raw;
    return 'Bilingual';
  }

  getStudyLevelsForSubsystem(subsystem: string | null | undefined): SmartAcademicContext['studyLevel'][] {
    const normalized = this.normalizeSubsystem(subsystem);

    if (normalized === 'Francophone') {
      return ['Nursery', 'Primary', 'Secondary', 'Technical'];
    }

    return ['Nursery', 'Primary', 'Secondary', 'Technical', 'University', 'Other'];
  }

  normalizeContext(context: SmartAcademicContext): SmartAcademicContext {
    const educationSubsystem = this.normalizeSubsystem(context.educationSubsystem);
    const allowedStudyLevels = this.getStudyLevelsForSubsystem(educationSubsystem);
    const studyLevel = this.normalizeStudyLevel(context.studyLevel);

    return {
      educationSubsystem,
      studyLevel: allowedStudyLevels.includes(studyLevel) ? studyLevel : allowedStudyLevels[0],
    };
  }

  buildRecommendedPeriods(
    academicYear: Pick<AcademicYearRow, 'start_date' | 'end_date'>,
    context: SmartAcademicContext
  ): RecommendedPeriodDraft[] {
    const normalized = this.normalizeContext(context);
    const labels = this.getPeriodLabels(normalized);
    const start = new Date(academicYear.start_date);
    const end = new Date(academicYear.end_date);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
      return labels.map((item, index) => ({
        name: item.name,
        code: item.code,
        periodType: item.periodType,
        sortOrder: index + 1,
        startDate: null,
        endDate: null,
      }));
    }

    const totalDays = Math.max(1, Math.floor((end.getTime() - start.getTime()) / 86400000) + 1);

    return labels.map((item, index) => {
      const chunkStart = new Date(start);
      chunkStart.setDate(start.getDate() + Math.floor((index * totalDays) / labels.length));

      const chunkEnd = new Date(
        index === labels.length - 1
          ? end
          : new Date(
              start.getFullYear(),
              start.getMonth(),
              start.getDate() + Math.floor(((index + 1) * totalDays) / labels.length) - 1
            )
      );

      return {
        name: item.name,
        code: item.code,
        periodType: item.periodType,
        sortOrder: index + 1,
        startDate: this.toIsoDate(chunkStart),
        endDate: this.toIsoDate(chunkEnd),
      };
    });
  }

  buildRecommendedSubjects(context: SmartAcademicContext): RecommendedSubjectDraft[] {
    const normalized = this.normalizeContext(context);

    if (normalized.educationSubsystem === 'Bilingual') {
      return this.getBilingualSubjects(normalized.studyLevel).map((subject) => ({ ...subject }));
    }

    if (normalized.educationSubsystem === 'Francophone') {
      return this.getFrancophoneSubjects(normalized.studyLevel).map((subject) => ({ ...subject }));
    }

    return this.getAnglophoneSubjects(normalized.studyLevel).map((subject) => ({ ...subject }));
  }

  buildRecommendedGradeLevels(context: SmartAcademicContext): GradeLevelCreateInput[] {
    const normalized = this.normalizeContext(context);
    const definitions = this.getRecommendedGradeLevelDefinitions(normalized);

    return definitions.map((definition, index) => ({
      name: definition.name,
      code: definition.code,
      education_subsystem: normalized.educationSubsystem,
      study_level: normalized.studyLevel,
      cycle_stage: definition.cycleStage,
      sort_order: index + 1,
      is_terminal_class: definition.isTerminalClass,
      is_active: true,
    }));
  }

  async getCurrentAcademicYearOrThrow(): Promise<AcademicYearRow> {
    const current = await this.academicYearService.getCurrent();
    if (!current) throw new Error('No current academic year found. Please create or activate one first.');
    return current;
  }

  async createRecommendedPeriods(context: SmartAcademicContext, academicYearId?: string): Promise<number> {
    const normalized = this.normalizeContext(context);
    const academicYear = academicYearId
      ? await this.academicYearService.getById(academicYearId)
      : await this.getCurrentAcademicYearOrThrow();

    if (!academicYear) throw new Error('Academic year not found.');

    const periods = this.buildRecommendedPeriods(academicYear, normalized);

    try {
      const establishmentId = localStorage.getItem('rc_establishment_id') ?? '';
      const { data, error } = await this.supabase.client.rpc('generate_academic_terms_from_context', {
        p_establishment_id: establishmentId,
        p_academic_year_id: academicYear.id,
        p_education_subsystem: normalized.educationSubsystem,
        p_study_level: normalized.studyLevel,
        p_replace_existing: false,
      });

      if (!error && typeof data === 'number') {
        return data;
      }
    } catch {
      // fallback below
    }

    let created = 0;
    for (const period of periods) {
      await this.academicPeriodService.create({
        academic_year_id: academicYear.id,
        name: period.name,
        period_type: period.periodType,
        sort_order: period.sortOrder,
        start_date: period.startDate,
        end_date: period.endDate,
        is_current: period.sortOrder === 1,
      });
      created += 1;
    }

    return created;
  }

  async createRecommendedGradeLevels(context: SmartAcademicContext): Promise<number> {
    const payloads = this.buildRecommendedGradeLevels(context);

    if (!payloads.length) {
      return 0;
    }

    return this.gradeLevelsService.bulkCreate(payloads);
  }

  async createRecommendedSubjects(context: SmartAcademicContext): Promise<number> {
    const normalized = this.normalizeContext(context);
    const subjects = this.buildRecommendedSubjects(normalized);

    if (!subjects.length) {
      return 0;
    }

    return this.subjectsService.bulkCreate(
      subjects.map((subject) => ({
        name: subject.name,
        code: subject.code,
        education_subsystem: normalized.educationSubsystem,
        study_level: normalized.studyLevel,
        subject_group: subject.subjectGroup,
        coefficient: subject.coefficient,
        max_score: subject.maxScore,
        is_optional: subject.isOptional,
        is_active: true,
      }))
    );
  }

  async assignRecommendedSubjectsToClasses(
    context: SmartAcademicContext,
    academicYearId: string,
    classIds: string[]
  ): Promise<number> {
    if (!classIds.length) throw new Error('Select at least one class.');

    const normalized = this.normalizeContext(context);
    const subjects = await this.subjectsService.list();
    const recommendedNames = new Set(this.buildRecommendedSubjects(normalized).map((s) => s.name.toLowerCase()));
    const matchingSubjects = subjects.filter((subject) => recommendedNames.has(subject.name.toLowerCase()));

    if (!matchingSubjects.length) {
      throw new Error('No matching subjects found yet. Create the recommended subjects first.');
    }

    try {
      const establishmentId = localStorage.getItem('rc_establishment_id') ?? '';
      const assignments = classIds.reduce<Array<{
        class_id: string;
        subject_id: string;
        coefficient_override: number;
      }>>((acc, classId: string) => {
        const rows = matchingSubjects.map((subject) => ({
          class_id: classId,
          subject_id: subject.id,
          coefficient_override: Number(subject.coefficient),
        }));
        return acc.concat(rows);
      }, []);

      const { data, error } = await this.supabase.client.rpc('bulk_assign_subjects_matrix', {
        p_establishment_id: establishmentId,
        p_academic_year_id: academicYearId,
        p_assignments: assignments,
        p_skip_existing: true,
      });

      if (error) throw error;
      return Number(data ?? assignments.length);
    } catch {
      let count = 0;
      for (const classId of classIds) {
        for (const subject of matchingSubjects) {
          await this.classesService.attachSubject(classId, subject.id);
          count += 1;
        }
      }
      return count;
    }
  }

  async assignRecommendedSubjectsToGradeLevels(
    context: SmartAcademicContext,
    gradeLevels: GradeLevelRow[]
  ): Promise<number> {
    const normalized = this.normalizeContext(context);
    const matchingGradeLevels = gradeLevels.filter(
      (gradeLevel) =>
        gradeLevel.education_subsystem === normalized.educationSubsystem &&
        gradeLevel.study_level === normalized.studyLevel
    );

    if (!matchingGradeLevels.length) {
      return 0;
    }

    const subjects = await this.subjectsService.list();
    const recommendedNames = new Set(
      this.buildRecommendedSubjects(normalized).map((subject) => subject.name.trim().toLowerCase())
    );
    const matchingSubjects = subjects.filter(
      (subject) =>
        subject.education_subsystem === normalized.educationSubsystem &&
        subject.study_level === normalized.studyLevel &&
        recommendedNames.has(subject.name.trim().toLowerCase())
    );

    if (!matchingSubjects.length) {
      throw new Error('No matching subjects found yet. Create the recommended subjects first.');
    }

    let created = 0;
    for (const gradeLevel of matchingGradeLevels) {
      const existingSubjects = await this.gradeLevelSubjectsService.listAssignedSubjects(gradeLevel.id);
      if (existingSubjects.length) continue;

      await this.gradeLevelSubjectsService.assignManySubjects(
        gradeLevel.id,
        matchingSubjects.map((subject) => subject.id)
      );
      created += matchingSubjects.length;
    }

    return created;
  }

  private getPeriodLabels(context: SmartAcademicContext): Array<{
    name: string;
    code: string | null;
    periodType: RecommendedPeriodDraft['periodType'];
  }> {
    if (context.educationSubsystem === 'Bilingual') {
      switch (context.studyLevel) {
        case 'Nursery':
        case 'Primary':
          return [
            { name: 'Term 1 / Trimestre 1', code: 'T1-TR1', periodType: 'term' },
            { name: 'Term 2 / Trimestre 2', code: 'T2-TR2', periodType: 'term' },
            { name: 'Term 3 / Trimestre 3', code: 'T3-TR3', periodType: 'term' },
          ];
        case 'Secondary':
        case 'Technical':
          return [
            { name: 'Sequence 1 / Séquence 1', code: 'SEQ1', periodType: 'sequence' },
            { name: 'Sequence 2 / Séquence 2', code: 'SEQ2', periodType: 'sequence' },
            { name: 'Sequence 3 / Séquence 3', code: 'SEQ3', periodType: 'sequence' },
            { name: 'Sequence 4 / Séquence 4', code: 'SEQ4', periodType: 'sequence' },
            { name: 'Sequence 5 / Séquence 5', code: 'SEQ5', periodType: 'sequence' },
            { name: 'Sequence 6 / Séquence 6', code: 'SEQ6', periodType: 'sequence' },
          ];
        case 'University':
          return [
            { name: 'Semester 1 / Semestre 1', code: 'S1', periodType: 'semester' },
            { name: 'Semester 2 / Semestre 2', code: 'S2', periodType: 'semester' },
          ];
        default:
          return [
            { name: 'Period 1 / Période 1', code: 'P1', periodType: 'term' },
            { name: 'Period 2 / Période 2', code: 'P2', periodType: 'term' },
            { name: 'Period 3 / Période 3', code: 'P3', periodType: 'term' },
          ];
      }
    }

    if (context.educationSubsystem === 'Francophone') {
      switch (context.studyLevel) {
        case 'Nursery':
        case 'Primary':
          return [
            { name: 'Trimestre 1', code: 'TR1', periodType: 'trimester' },
            { name: 'Trimestre 2', code: 'TR2', periodType: 'trimester' },
            { name: 'Trimestre 3', code: 'TR3', periodType: 'trimester' },
          ];
        case 'Secondary':
        case 'Technical':
          return [
            { name: 'Séquence 1', code: 'SEQ1', periodType: 'sequence' },
            { name: 'Séquence 2', code: 'SEQ2', periodType: 'sequence' },
            { name: 'Séquence 3', code: 'SEQ3', periodType: 'sequence' },
            { name: 'Séquence 4', code: 'SEQ4', periodType: 'sequence' },
            { name: 'Séquence 5', code: 'SEQ5', periodType: 'sequence' },
            { name: 'Séquence 6', code: 'SEQ6', periodType: 'sequence' },
          ];
        default:
          return [
            { name: 'Trimestre 1', code: 'TR1', periodType: 'trimester' },
            { name: 'Trimestre 2', code: 'TR2', periodType: 'trimester' },
            { name: 'Trimestre 3', code: 'TR3', periodType: 'trimester' },
          ];
      }
    }

    switch (context.studyLevel) {
      case 'Nursery':
      case 'Primary':
      case 'Secondary':
        return [
          { name: 'Term 1', code: 'T1', periodType: 'term' },
          { name: 'Term 2', code: 'T2', periodType: 'term' },
          { name: 'Term 3', code: 'T3', periodType: 'term' },
        ];
      case 'Technical':
        return [
          { name: 'Sequence 1', code: 'SEQ1', periodType: 'sequence' },
          { name: 'Sequence 2', code: 'SEQ2', periodType: 'sequence' },
          { name: 'Sequence 3', code: 'SEQ3', periodType: 'sequence' },
          { name: 'Sequence 4', code: 'SEQ4', periodType: 'sequence' },
          { name: 'Sequence 5', code: 'SEQ5', periodType: 'sequence' },
          { name: 'Sequence 6', code: 'SEQ6', periodType: 'sequence' },
        ];
      case 'University':
        return [
          { name: 'Semester 1', code: 'S1', periodType: 'semester' },
          { name: 'Semester 2', code: 'S2', periodType: 'semester' },
        ];
      default:
        return [
          { name: 'Term 1', code: 'T1', periodType: 'term' },
          { name: 'Term 2', code: 'T2', periodType: 'term' },
          { name: 'Term 3', code: 'T3', periodType: 'term' },
        ];
    }
  }

  private getAnglophoneSubjects(studyLevel: SmartAcademicContext['studyLevel']): RecommendedSubjectDraft[] {
    switch (studyLevel) {
      case 'Nursery':
        return [
          { name: 'Language Development', code: 'LANG', subjectGroup: 'Core', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'Number Work', code: 'NUM', subjectGroup: 'Core', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'Creative Activities', code: 'CREA', subjectGroup: 'Arts', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'Environmental Studies', code: 'ENV', subjectGroup: 'Core', coefficient: 1, maxScore: 20, isOptional: false },
        ];
      case 'Primary':
        return [
          { name: 'Mathematics', code: 'MATH', subjectGroup: 'Core', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'English Language', code: 'ENG', subjectGroup: 'Languages', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'French Language', code: 'FRE', subjectGroup: 'Languages', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'Science', code: 'SCI', subjectGroup: 'Core', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'Social Studies', code: 'SST', subjectGroup: 'Humanities', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'ICT', code: 'ICT', subjectGroup: 'Technology', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'Civic Education', code: 'CIV', subjectGroup: 'Humanities', coefficient: 1, maxScore: 20, isOptional: false },
        ];
      case 'Secondary':
        return [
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
      case 'Technical':
        return [
          { name: 'Mathematics', code: 'MATH', subjectGroup: 'Core', coefficient: 2, maxScore: 20, isOptional: false },
          { name: 'Technical Drawing', code: 'TD', subjectGroup: 'Technical', coefficient: 2, maxScore: 20, isOptional: false },
          { name: 'Workshop Practice', code: 'WP', subjectGroup: 'Technical', coefficient: 3, maxScore: 20, isOptional: false },
          { name: 'Applied Electricity', code: 'AE', subjectGroup: 'Technical', coefficient: 2, maxScore: 20, isOptional: false },
          { name: 'Mechanics', code: 'MEC', subjectGroup: 'Technical', coefficient: 2, maxScore: 20, isOptional: false },
        ];
      case 'University':
        return [
          { name: 'Continuous Assessment', code: 'CA', subjectGroup: 'Evaluation', coefficient: 2, maxScore: 20, isOptional: false },
          { name: 'Midterm Examination', code: 'MID', subjectGroup: 'Evaluation', coefficient: 2, maxScore: 20, isOptional: false },
          { name: 'Final Examination', code: 'FINAL', subjectGroup: 'Evaluation', coefficient: 3, maxScore: 20, isOptional: false },
        ];
      default:
        return [
          { name: 'General Evaluation', code: 'GEN', subjectGroup: 'General', coefficient: 1, maxScore: 20, isOptional: false },
        ];
    }
  }

  private getFrancophoneSubjects(studyLevel: SmartAcademicContext['studyLevel']): RecommendedSubjectDraft[] {
    switch (studyLevel) {
      case 'Nursery':
        return [
          { name: 'Langage', code: 'LANG', subjectGroup: 'Fondamental', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'Pré-mathématiques', code: 'PMATH', subjectGroup: 'Fondamental', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'Motricité', code: 'MOT', subjectGroup: 'Développement', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'Découverte du monde', code: 'DDM', subjectGroup: 'Éveil', coefficient: 1, maxScore: 20, isOptional: false },
        ];
      case 'Primary':
        return [
          { name: 'Mathématiques', code: 'MATH', subjectGroup: 'Fondamental', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'Français', code: 'FR', subjectGroup: 'Langues', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'Anglais', code: 'ANG', subjectGroup: 'Langues', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'Sciences', code: 'SCI', subjectGroup: 'Fondamental', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'Étude du milieu', code: 'EDM', subjectGroup: 'Humanités', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'Informatique', code: 'INFO', subjectGroup: 'Technologie', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'Éducation civique', code: 'ECIV', subjectGroup: 'Humanités', coefficient: 1, maxScore: 20, isOptional: false },
        ];
      case 'Secondary':
        return [
          { name: 'Mathématiques', code: 'MATH', subjectGroup: 'Fondamental', coefficient: 2, maxScore: 20, isOptional: false },
          { name: 'Français', code: 'FR', subjectGroup: 'Langues', coefficient: 2, maxScore: 20, isOptional: false },
          { name: 'Anglais', code: 'ANG', subjectGroup: 'Langues', coefficient: 2, maxScore: 20, isOptional: false },
          { name: 'Biologie', code: 'BIO', subjectGroup: 'Sciences', coefficient: 2, maxScore: 20, isOptional: false },
          { name: 'Chimie', code: 'CHIM', subjectGroup: 'Sciences', coefficient: 2, maxScore: 20, isOptional: false },
          { name: 'Physique', code: 'PHY', subjectGroup: 'Sciences', coefficient: 2, maxScore: 20, isOptional: false },
          { name: 'Histoire', code: 'HIST', subjectGroup: 'Humanités', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'Géographie', code: 'GEO', subjectGroup: 'Humanités', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'Informatique', code: 'INFO', subjectGroup: 'Technologie', coefficient: 1, maxScore: 20, isOptional: false },
        ];
      case 'Technical':
        return [
          { name: 'Mathématiques', code: 'MATH', subjectGroup: 'Fondamental', coefficient: 2, maxScore: 20, isOptional: false },
          { name: 'Dessin technique', code: 'DT', subjectGroup: 'Technique', coefficient: 2, maxScore: 20, isOptional: false },
          { name: 'Atelier', code: 'ATEL', subjectGroup: 'Technique', coefficient: 3, maxScore: 20, isOptional: false },
          { name: 'Électricité appliquée', code: 'EA', subjectGroup: 'Technique', coefficient: 2, maxScore: 20, isOptional: false },
          { name: 'Mécanique', code: 'MEC', subjectGroup: 'Technique', coefficient: 2, maxScore: 20, isOptional: false },
        ];
      default:
        return this.getAnglophoneSubjects(studyLevel);
    }
  }

  private getBilingualSubjects(studyLevel: SmartAcademicContext['studyLevel']): RecommendedSubjectDraft[] {
    switch (studyLevel) {
      case 'Nursery':
        return [
          { name: 'Language Development / Langage', code: 'LANG', subjectGroup: 'Core', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'Number Work / Pré-mathématiques', code: 'NUM', subjectGroup: 'Core', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'Creative Activities / Motricité', code: 'CREA', subjectGroup: 'Development', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'Environmental Studies / Découverte du monde', code: 'ENV', subjectGroup: 'Discovery', coefficient: 1, maxScore: 20, isOptional: false },
        ];
      case 'Primary':
        return [
          { name: 'Mathematics / Mathématiques', code: 'MATH', subjectGroup: 'Core', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'English Language', code: 'ENG', subjectGroup: 'Languages', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'French Language / Français', code: 'FRE', subjectGroup: 'Languages', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'Science / Sciences', code: 'SCI', subjectGroup: 'Core', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'Social Studies / Étude du milieu', code: 'SST', subjectGroup: 'Humanities', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'ICT / Informatique', code: 'ICT', subjectGroup: 'Technology', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'Civic Education / Éducation civique', code: 'CIV', subjectGroup: 'Humanities', coefficient: 1, maxScore: 20, isOptional: false },
        ];
      case 'Secondary':
        return [
          { name: 'Mathematics / Mathématiques', code: 'MATH', subjectGroup: 'Core', coefficient: 2, maxScore: 20, isOptional: false },
          { name: 'English Language', code: 'ENG', subjectGroup: 'Languages', coefficient: 2, maxScore: 20, isOptional: false },
          { name: 'French Language / Français', code: 'FRE', subjectGroup: 'Languages', coefficient: 2, maxScore: 20, isOptional: false },
          { name: 'Biology / Biologie', code: 'BIO', subjectGroup: 'Sciences', coefficient: 2, maxScore: 20, isOptional: false },
          { name: 'Chemistry / Chimie', code: 'CHEM', subjectGroup: 'Sciences', coefficient: 2, maxScore: 20, isOptional: false },
          { name: 'Physics / Physique', code: 'PHY', subjectGroup: 'Sciences', coefficient: 2, maxScore: 20, isOptional: false },
          { name: 'History / Histoire', code: 'HIST', subjectGroup: 'Humanities', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'Geography / Géographie', code: 'GEO', subjectGroup: 'Humanities', coefficient: 1, maxScore: 20, isOptional: false },
          { name: 'ICT / Informatique', code: 'ICT', subjectGroup: 'Technology', coefficient: 1, maxScore: 20, isOptional: false },
        ];
      case 'Technical':
        return [
          { name: 'Mathematics / Mathématiques', code: 'MATH', subjectGroup: 'Core', coefficient: 2, maxScore: 20, isOptional: false },
          { name: 'Technical Drawing / Dessin technique', code: 'TD', subjectGroup: 'Technical', coefficient: 2, maxScore: 20, isOptional: false },
          { name: 'Workshop Practice / Atelier', code: 'WP', subjectGroup: 'Technical', coefficient: 3, maxScore: 20, isOptional: false },
          { name: 'Applied Electricity / Électricité appliquée', code: 'AE', subjectGroup: 'Technical', coefficient: 2, maxScore: 20, isOptional: false },
          { name: 'Mechanics / Mécanique', code: 'MEC', subjectGroup: 'Technical', coefficient: 2, maxScore: 20, isOptional: false },
        ];
      case 'University':
        return [
          { name: 'Continuous Assessment / Contrôle continu', code: 'CA', subjectGroup: 'Evaluation', coefficient: 2, maxScore: 20, isOptional: false },
          { name: 'Midterm Examination / Examen mi-session', code: 'MID', subjectGroup: 'Evaluation', coefficient: 2, maxScore: 20, isOptional: false },
          { name: 'Final Examination / Examen final', code: 'FINAL', subjectGroup: 'Evaluation', coefficient: 3, maxScore: 20, isOptional: false },
        ];
      default:
        return [
          { name: 'General Evaluation / Évaluation générale', code: 'GEN', subjectGroup: 'General', coefficient: 1, maxScore: 20, isOptional: false },
        ];
    }
  }

  private getRecommendedGradeLevelDefinitions(context: SmartAcademicContext): Array<{
    name: string;
    code: string | null;
    cycleStage: number;
    isTerminalClass: boolean;
  }> {
    const key = `${context.educationSubsystem}:${context.studyLevel}`;

    switch (key) {
      case 'Francophone:Nursery':
        return [
          { name: 'Petite Section', code: 'PS', cycleStage: 1, isTerminalClass: false },
          { name: 'Moyenne Section', code: 'MS', cycleStage: 2, isTerminalClass: false },
          { name: 'Grande Section', code: 'GS', cycleStage: 3, isTerminalClass: true },
        ];
      case 'Francophone:Primary':
        return [
          { name: 'SIL', code: 'SIL', cycleStage: 1, isTerminalClass: false },
          { name: 'CP', code: 'CP', cycleStage: 2, isTerminalClass: false },
          { name: 'CE1', code: 'CE1', cycleStage: 3, isTerminalClass: false },
          { name: 'CE2', code: 'CE2', cycleStage: 4, isTerminalClass: false },
          { name: 'CM1', code: 'CM1', cycleStage: 5, isTerminalClass: false },
          { name: 'CM2', code: 'CM2', cycleStage: 6, isTerminalClass: true },
        ];
      case 'Francophone:Secondary':
        return [
          { name: '6e', code: '6E', cycleStage: 1, isTerminalClass: false },
          { name: '5e', code: '5E', cycleStage: 2, isTerminalClass: false },
          { name: '4e', code: '4E', cycleStage: 3, isTerminalClass: false },
          { name: '3e', code: '3E', cycleStage: 4, isTerminalClass: false },
          { name: '2nde', code: '2NDE', cycleStage: 5, isTerminalClass: false },
          { name: '1ère', code: '1ERE', cycleStage: 6, isTerminalClass: false },
          { name: 'Tle', code: 'TLE', cycleStage: 7, isTerminalClass: true },
        ];
      case 'Francophone:Technical':
        return [
          { name: 'Technique 1', code: 'TEC1', cycleStage: 1, isTerminalClass: false },
          { name: 'Technique 2', code: 'TEC2', cycleStage: 2, isTerminalClass: false },
          { name: 'Technique 3', code: 'TEC3', cycleStage: 3, isTerminalClass: false },
          { name: 'Technique 4', code: 'TEC4', cycleStage: 4, isTerminalClass: true },
        ];
      case 'Anglophone:Nursery':
        return [
          { name: 'Nursery 1', code: 'N1', cycleStage: 1, isTerminalClass: false },
          { name: 'Nursery 2', code: 'N2', cycleStage: 2, isTerminalClass: false },
          { name: 'Reception', code: 'REC', cycleStage: 3, isTerminalClass: true },
        ];
      case 'Anglophone:Primary':
        return [
          { name: 'Class 1', code: 'C1', cycleStage: 1, isTerminalClass: false },
          { name: 'Class 2', code: 'C2', cycleStage: 2, isTerminalClass: false },
          { name: 'Class 3', code: 'C3', cycleStage: 3, isTerminalClass: false },
          { name: 'Class 4', code: 'C4', cycleStage: 4, isTerminalClass: false },
          { name: 'Class 5', code: 'C5', cycleStage: 5, isTerminalClass: false },
          { name: 'Class 6', code: 'C6', cycleStage: 6, isTerminalClass: true },
        ];
      case 'Anglophone:Secondary':
        return [
          { name: 'Form 1', code: 'F1', cycleStage: 1, isTerminalClass: false },
          { name: 'Form 2', code: 'F2', cycleStage: 2, isTerminalClass: false },
          { name: 'Form 3', code: 'F3', cycleStage: 3, isTerminalClass: false },
          { name: 'Form 4', code: 'F4', cycleStage: 4, isTerminalClass: false },
          { name: 'Form 5', code: 'F5', cycleStage: 5, isTerminalClass: false },
          { name: 'Lower Sixth', code: 'L6', cycleStage: 6, isTerminalClass: false },
          { name: 'Upper Sixth', code: 'U6', cycleStage: 7, isTerminalClass: true },
        ];
      case 'Anglophone:Technical':
        return [
          { name: 'Technical Year 1', code: 'TY1', cycleStage: 1, isTerminalClass: false },
          { name: 'Technical Year 2', code: 'TY2', cycleStage: 2, isTerminalClass: false },
          { name: 'Technical Year 3', code: 'TY3', cycleStage: 3, isTerminalClass: false },
          { name: 'Technical Year 4', code: 'TY4', cycleStage: 4, isTerminalClass: true },
        ];
      case 'Bilingual:Nursery':
        return [
          { name: 'Nursery 1 / Petite Section', code: 'N1-PS', cycleStage: 1, isTerminalClass: false },
          { name: 'Nursery 2 / Moyenne Section', code: 'N2-MS', cycleStage: 2, isTerminalClass: false },
          { name: 'Reception / Grande Section', code: 'REC-GS', cycleStage: 3, isTerminalClass: true },
        ];
      case 'Bilingual:Primary':
        return [
          { name: 'Class 1 / SIL', code: 'C1-SIL', cycleStage: 1, isTerminalClass: false },
          { name: 'Class 2 / CP', code: 'C2-CP', cycleStage: 2, isTerminalClass: false },
          { name: 'Class 3 / CE1', code: 'C3-CE1', cycleStage: 3, isTerminalClass: false },
          { name: 'Class 4 / CE2', code: 'C4-CE2', cycleStage: 4, isTerminalClass: false },
          { name: 'Class 5 / CM1', code: 'C5-CM1', cycleStage: 5, isTerminalClass: false },
          { name: 'Class 6 / CM2', code: 'C6-CM2', cycleStage: 6, isTerminalClass: true },
        ];
      case 'Bilingual:Secondary':
        return [
          { name: 'Form 1 / 6e', code: 'F1-6E', cycleStage: 1, isTerminalClass: false },
          { name: 'Form 2 / 5e', code: 'F2-5E', cycleStage: 2, isTerminalClass: false },
          { name: 'Form 3 / 4e', code: 'F3-4E', cycleStage: 3, isTerminalClass: false },
          { name: 'Form 4 / 3e', code: 'F4-3E', cycleStage: 4, isTerminalClass: false },
          { name: 'Form 5 / 2nde', code: 'F5-2NDE', cycleStage: 5, isTerminalClass: false },
          { name: 'Lower Sixth / 1ère', code: 'L6-1ERE', cycleStage: 6, isTerminalClass: false },
          { name: 'Upper Sixth / Tle', code: 'U6-TLE', cycleStage: 7, isTerminalClass: true },
        ];
      case 'Bilingual:Technical':
        return [
          { name: 'Technical Year 1 / Technique 1', code: 'TY1-TEC1', cycleStage: 1, isTerminalClass: false },
          { name: 'Technical Year 2 / Technique 2', code: 'TY2-TEC2', cycleStage: 2, isTerminalClass: false },
          { name: 'Technical Year 3 / Technique 3', code: 'TY3-TEC3', cycleStage: 3, isTerminalClass: false },
          { name: 'Technical Year 4 / Technique 4', code: 'TY4-TEC4', cycleStage: 4, isTerminalClass: true },
        ];
      case 'Bilingual:University':
        return [
          { name: 'Level 100 / Licence 1', code: 'L100-L1', cycleStage: 1, isTerminalClass: false },
          { name: 'Level 200 / Licence 2', code: 'L200-L2', cycleStage: 2, isTerminalClass: false },
          { name: 'Level 300 / Licence 3', code: 'L300-L3', cycleStage: 3, isTerminalClass: false },
          { name: 'Level 400 / Master 1', code: 'L400-M1', cycleStage: 4, isTerminalClass: true },
        ];
      case 'Bilingual:Other':
        return [
          { name: 'Stage 1 / Étape 1', code: 'S1', cycleStage: 1, isTerminalClass: false },
          { name: 'Stage 2 / Étape 2', code: 'S2', cycleStage: 2, isTerminalClass: false },
          { name: 'Stage 3 / Étape 3', code: 'S3', cycleStage: 3, isTerminalClass: true },
        ];
      default:
        return [];
    }
  }

  private toIsoDate(date: Date): string {
    const year = date.getFullYear();
    const month = `${date.getMonth() + 1}`.padStart(2, '0');
    const day = `${date.getDate()}`.padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
