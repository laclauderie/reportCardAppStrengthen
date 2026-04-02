import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';

export type ReportCardPeriodOption = {
  id: string;
  label: string;
  code: string | null;
  position: number | null;
  source: 'academic_terms' | 'academic_periods';
  is_current: boolean;
};

export type ReportCardClassOption = {
  id: string;
  name: string;
  academic_year_id: string;
};

export type ReportCardGenerationMode = 'strict' | 'prototype';

export type ReportCardRunSummary = {
  id: string;
  run_name: string;
  status: string;
  academic_year_id: string;
  academic_term_id: string | null;
  created_at: string;
  updated_at: string;
  generated_at: string | null;
  notes: string | null;
};

export type ReportCardRunDetails = {
  run: ReportCardRunSummary | null;
  cardsCount: number;
  publishedCount: number;
  subjectRowsCount: number;
  scoredSubjectRowsCount: number;
  rankedSubjectRowsCount: number;
  cardsWithAverageCount: number;
  cardsRankedCount: number;
};

export type ReportCardStudentPreview = {
  reportCardId: string;
  studentEnrollmentId: string;
  studentName: string;
  matricule: string | null;
  classId: string | null;
  decision: string | null;
  generalComment: string | null;
  totalScore: number | null;
  averageScore: number | null;
  rankInClass: number | null;
  publishedAt: string | null;
  subjects: Array<{
    id: string;
    subjectName: string;
    coefficient: number | null;
    averageScore: number | null;
    teacherComment: string | null;
    rankInSubject: number | null;
  }>;
};

export type ReportCardDashboardData = {
  establishmentId: string;
  currentAcademicYear: { id: string; name: string } | null;
  academicYears: Array<{ id: string; name: string; is_current?: boolean | null }>;
  periods: ReportCardPeriodOption[];
  classes: ReportCardClassOption[];
  summary: {
    teachers: number;
    students: number;
    parents: number;
    classes: number;
    reportCardRuns: number;
  };
};

export type ReportCardClassReadiness = {
  classId: string;
  className: string;
  academicYearId: string;
  studentsCount: number;
  subjectsCount: number;
  teacherAssignmentsCount: number;
  linkedParentsCount: number;
  unlinkedStudentsCount: number;
  missingTeacherSubjectsCount: number;
  hasAllTeacherAssignments: boolean;
  canGeneratePrototype: boolean;
  subjectCoverage: Array<{
    classSubjectId: string;
    subjectName: string;
    coefficient: number | null;
    teacherCount: number;
  }>;
  students: Array<{
    studentEnrollmentId: string;
    studentRecordId: string;
    studentName: string;
    matricule: string | null;
    linkedParentsCount: number;
  }>;
};

@Injectable({ providedIn: 'root' })
export class ReportCardFlowService {
  constructor(private readonly supabase: SupabaseService) {}

  private get client() {
    return this.supabase.client;
  }

  private resolveEstablishmentId(establishmentId?: string): string {
    const value = String(establishmentId ?? localStorage.getItem('rc_establishment_id') ?? '').trim();
    if (!value) throw new Error('No establishment selected. Please pick or sign into an establishment first.');
    return value;
  }

  private isMissingFunctionError(error: unknown): boolean {
    const candidate = error as { code?: string; message?: string; details?: string; hint?: string } | null | undefined;
    const text = `${candidate?.message ?? ''} ${candidate?.details ?? ''} ${candidate?.hint ?? ''}`.toLowerCase();
    return candidate?.code === 'PGRST202'
      || (text.includes('function') && text.includes('not found'))
      || text.includes('could not find the function')
      || text.includes('schema cache');
  }

  async loadDashboard(establishmentId?: string): Promise<ReportCardDashboardData> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const [yearsRes, teachersRes, studentsRes, parentsRes, classesRes, runsRes] = await Promise.all([
      this.client
        .from('academic_years')
        .select('id, name, is_current')
        .eq('establishment_id', estId)
        .order('start_date', { ascending: false }),
      this.client.from('teacher_records').select('id', { head: true, count: 'exact' }).eq('establishment_id', estId),
      this.client.from('student_records').select('id', { head: true, count: 'exact' }).eq('establishment_id', estId),
      this.client.from('parent_records').select('id', { head: true, count: 'exact' }).eq('establishment_id', estId),
      this.client.from('classes').select('id', { head: true, count: 'exact' }).eq('establishment_id', estId),
      this.client.from('report_card_runs').select('id', { head: true, count: 'exact' }).eq('establishment_id', estId),
    ]);

    for (const res of [yearsRes, teachersRes, studentsRes, parentsRes, classesRes, runsRes]) {
      if (res.error) throw res.error;
    }

    const academicYears = (yearsRes.data ?? []) as Array<{ id: string; name: string; is_current?: boolean | null }>;
    const currentAcademicYear = academicYears.find((row) => row.is_current) ?? academicYears[0] ?? null;

    const [periods, classes] = currentAcademicYear
      ? await Promise.all([
          this.listPeriods(currentAcademicYear.id, estId),
          this.listClasses(currentAcademicYear.id, estId),
        ])
      : [[], []];

    return {
      establishmentId: estId,
      currentAcademicYear: currentAcademicYear ? { id: currentAcademicYear.id, name: currentAcademicYear.name } : null,
      academicYears,
      periods,
      classes,
      summary: {
        teachers: teachersRes.count ?? 0,
        students: studentsRes.count ?? 0,
        parents: parentsRes.count ?? 0,
        classes: classesRes.count ?? 0,
        reportCardRuns: runsRes.count ?? 0,
      },
    };
  }

  async listPeriods(academicYearId: string, establishmentId?: string): Promise<ReportCardPeriodOption[]> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const [termsRes, periodsRes] = await Promise.all([
      this.client
        .from('academic_terms')
        .select('id, name, code, position, is_current')
        .eq('establishment_id', estId)
        .eq('academic_year_id', academicYearId)
        .order('position', { ascending: true }),
      this.client
        .from('academic_periods')
        .select('id, name, code, sort_order, is_current')
        .eq('establishment_id', estId)
        .eq('academic_year_id', academicYearId)
        .order('sort_order', { ascending: true }),
    ]);

    if (termsRes.error && periodsRes.error) throw termsRes.error ?? periodsRes.error;

    const merged = new Map<string, ReportCardPeriodOption>();

    for (const row of ((termsRes.data ?? []) as Array<any>)) {
      merged.set(String(row.id), {
        id: String(row.id),
        label: String(row.name ?? 'Term'),
        code: row.code ? String(row.code) : null,
        position: typeof row.position === 'number' ? row.position : Number(row.position ?? 0) || null,
        source: 'academic_terms',
        is_current: Boolean(row.is_current),
      });
    }

    for (const row of ((periodsRes.data ?? []) as Array<any>)) {
      const id = String(row.id);
      if (merged.has(id)) continue;
      merged.set(id, {
        id,
        label: String(row.name ?? 'Period'),
        code: row.code ? String(row.code) : null,
        position: typeof row.sort_order === 'number' ? row.sort_order : Number(row.sort_order ?? 0) || null,
        source: 'academic_periods',
        is_current: Boolean(row.is_current),
      });
    }

    return [...merged.values()].sort((a, b) => {
      const pa = a.position ?? Number.MAX_SAFE_INTEGER;
      const pb = b.position ?? Number.MAX_SAFE_INTEGER;
      return pa - pb || a.label.localeCompare(b.label);
    });
  }

  async listClasses(academicYearId: string, establishmentId?: string): Promise<ReportCardClassOption[]> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.client
      .from('classes')
      .select('id, name, display_name, academic_year_id')
      .eq('establishment_id', estId)
      .eq('academic_year_id', academicYearId)
      .order('display_name', { ascending: true });

    if (error) throw error;

    return ((data ?? []) as Array<any>).map((row) => ({
      id: String(row.id),
      name: String(row.display_name ?? row.name ?? 'Class'),
      academic_year_id: String(row.academic_year_id ?? academicYearId),
    }));
  }

  async getClassReadiness(classId: string, academicYearId: string, establishmentId?: string): Promise<ReportCardClassReadiness> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const [classRes, enrollmentsRes, classSubjectsRes, assignmentsRes] = await Promise.all([
      this.client
        .from('classes')
        .select('id, name, display_name')
        .eq('establishment_id', estId)
        .eq('academic_year_id', academicYearId)
        .eq('id', classId)
        .maybeSingle(),
      this.client
        .from('student_enrollments')
        .select('id, student_record_id, student_records(id, full_name, matricule)')
        .eq('establishment_id', estId)
        .eq('academic_year_id', academicYearId)
        .eq('class_id', classId),
      this.client
        .from('class_subjects')
        .select('id, subject_id, coefficient_override, subjects(id, name, coefficient)')
        .eq('establishment_id', estId)
        .eq('academic_year_id', academicYearId)
        .eq('class_id', classId),
      this.client
        .from('teacher_assignments')
        .select('id, subject_id, teacher_record_id')
        .eq('establishment_id', estId)
        .eq('academic_year_id', academicYearId)
        .eq('class_id', classId),
    ]);

    for (const res of [classRes, enrollmentsRes, classSubjectsRes, assignmentsRes]) {
      if (res.error) throw res.error;
    }

    const classRow = classRes.data as any;
    if (!classRow) throw new Error('Class not found for the selected academic year.');

    const enrollments = (enrollmentsRes.data ?? []) as Array<any>;
    const studentRecordIds = Array.from(
      new Set(enrollments.map((row) => String(row.student_record_id ?? '')).filter(Boolean))
    );

    const parentLinksRes = studentRecordIds.length
      ? await this.client
          .from('parent_student_links')
          .select('student_record_id, parent_record_id')
          .eq('establishment_id', estId)
          .in('student_record_id', studentRecordIds)
      : { data: [], error: null as any };

    if (parentLinksRes.error) throw parentLinksRes.error;

    const parentLinks = (parentLinksRes.data ?? []) as Array<any>;
    const parentCountByStudent = new Map<string, number>();
    for (const link of parentLinks) {
      const key = String(link.student_record_id ?? '');
      parentCountByStudent.set(key, (parentCountByStudent.get(key) ?? 0) + 1);
    }

    const classSubjects = (classSubjectsRes.data ?? []) as Array<any>;
    const assignments = (assignmentsRes.data ?? []) as Array<any>;

    const assignmentCountBySubject = new Map<string, number>();
    for (const row of assignments) {
      const key = String(row.subject_id ?? '');
      if (!key) continue;
      assignmentCountBySubject.set(key, (assignmentCountBySubject.get(key) ?? 0) + 1);
    }

    const students = enrollments.map((row) => {
      const studentRecord = Array.isArray(row.student_records) ? row.student_records[0] : row.student_records;
      const studentRecordId = String(row.student_record_id ?? '');
      return {
        studentEnrollmentId: String(row.id ?? ''),
        studentRecordId,
        studentName: String(studentRecord?.full_name ?? 'Student'),
        matricule: studentRecord?.matricule ? String(studentRecord.matricule) : null,
        linkedParentsCount: parentCountByStudent.get(studentRecordId) ?? 0,
      };
    });

    const subjectCoverage = classSubjects.map((row) => {
      const subject = Array.isArray(row.subjects) ? row.subjects[0] : row.subjects;
      const classSubjectId = String(row.id ?? '');
      return {
        classSubjectId,
        subjectName: String(subject?.name ?? 'Subject'),
        coefficient:
          row.coefficient_override !== null && row.coefficient_override !== undefined
            ? Number(row.coefficient_override)
            : subject?.coefficient !== null && subject?.coefficient !== undefined
            ? Number(subject.coefficient)
            : null,
        teacherCount: assignmentCountBySubject.get(String(row.subject_id ?? '')) ?? 0,
      };
    });

    const missingTeacherSubjectsCount = subjectCoverage.filter((row) => row.teacherCount === 0).length;

    return {
      classId,
      className: String(classRow.display_name ?? classRow.name ?? 'Class'),
      academicYearId,
      studentsCount: students.length,
      subjectsCount: subjectCoverage.length,
      teacherAssignmentsCount: assignments.length,
      linkedParentsCount: [...parentCountByStudent.values()].reduce((sum, value) => sum + value, 0),
      unlinkedStudentsCount: students.filter((row) => row.linkedParentsCount === 0).length,
      missingTeacherSubjectsCount,
      hasAllTeacherAssignments: missingTeacherSubjectsCount === 0,
      canGeneratePrototype: students.length > 0 && subjectCoverage.length > 0,
      subjectCoverage,
      students,
    };
  }

  async listRuns(academicYearId: string, establishmentId?: string): Promise<ReportCardRunSummary[]> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.client
      .from('report_card_runs')
      .select('id, run_name, status, academic_year_id, academic_term_id, created_at, updated_at, generated_at, notes')
      .eq('establishment_id', estId)
      .eq('academic_year_id', academicYearId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data ?? []) as ReportCardRunSummary[];
  }

  async getRunDetails(runId: string, establishmentId?: string): Promise<ReportCardRunDetails> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const [runRes, cardsRes] = await Promise.all([
      this.client
        .from('report_card_runs')
        .select('id, run_name, status, academic_year_id, academic_term_id, created_at, updated_at, generated_at, notes')
        .eq('establishment_id', estId)
        .eq('id', runId)
        .maybeSingle(),
      this.client
        .from('report_cards')
        .select('id, published_at, average_score, rank_in_class')
        .eq('establishment_id', estId)
        .eq('report_card_run_id', runId),
    ]);

    if (runRes.error) throw runRes.error;
    if (cardsRes.error) throw cardsRes.error;

    const cards = (cardsRes.data ?? []) as Array<any>;
    const reportCardIds = cards.map((row) => String(row.id ?? '')).filter(Boolean);

    const subjectRowsRes = reportCardIds.length
      ? await this.client
          .from('report_card_subject_rows')
          .select('id, average_score, rank_in_subject')
          .eq('establishment_id', estId)
          .in('report_card_id', reportCardIds)
      : { data: [], error: null as any };

    if (subjectRowsRes.error) throw subjectRowsRes.error;

    const subjectRows = ((subjectRowsRes.data ?? []) as Array<any>);

    return {
      run: (runRes.data as ReportCardRunSummary | null) ?? null,
      cardsCount: cards.length,
      publishedCount: cards.filter((row) => !!row.published_at).length,
      subjectRowsCount: subjectRows.length,
      scoredSubjectRowsCount: subjectRows.filter((row) => row.average_score !== null && row.average_score !== undefined).length,
      rankedSubjectRowsCount: subjectRows.filter((row) => row.rank_in_subject !== null && row.rank_in_subject !== undefined).length,
      cardsWithAverageCount: cards.filter((row) => row.average_score !== null && row.average_score !== undefined).length,
      cardsRankedCount: cards.filter((row) => row.rank_in_class !== null && row.rank_in_class !== undefined).length,
    };
  }

  async createDraftRun(input: {
    academicYearId: string;
    classId: string;
    periodId?: string | null;
    generationMode?: ReportCardGenerationMode;
    notes?: string | null;
    runName?: string | null;
    establishmentId?: string;
  }): Promise<{ runId: string; reportCardsCreated: number; subjectRowsCreated: number }> {
    const estId = this.resolveEstablishmentId(input.establishmentId);
    const readiness = await this.getClassReadiness(input.classId, input.academicYearId, estId);
    const generationMode: ReportCardGenerationMode = input.generationMode ?? 'strict';

    if (!readiness.studentsCount) {
      throw new Error('This class has no enrolled students for the selected academic year.');
    }

    if (!readiness.subjectsCount) {
      throw new Error('This class has no subjects. Add subjects before generating report cards.');
    }

    const unresolvedSubjects = readiness.subjectCoverage.filter((item) => item.teacherCount === 0);
    if (generationMode === 'strict' && unresolvedSubjects.length) {
      throw new Error(
        `The class still has subjects without teacher assignment: ${unresolvedSubjects
          .map((item) => item.subjectName)
          .slice(0, 5)
          .join(', ')}.`
      );
    }

    const runName =
      String(input.runName ?? '').trim() ||
      `Report cards - ${readiness.className}${input.periodId ? ' - selected period' : ''}`;

    try {
      const { data, error } = await this.client.rpc('generate_report_card_run_atomic', {
        p_establishment_id: estId,
        p_academic_year_id: input.academicYearId,
        p_class_id: input.classId,
        p_selected_period_id: input.periodId ?? null,
        p_generation_mode: generationMode,
        p_notes: input.notes ?? null,
        p_run_name: runName,
      });

      if (error) throw error;

      const payload = (data ?? {}) as Record<string, unknown>;
      const runId = String(payload['run_id'] ?? '').trim();
      if (!runId) {
        throw new Error('The report card run was generated without an id.');
      }

      return {
        runId,
        reportCardsCreated: Number(payload['report_cards_created'] ?? 0) || 0,
        subjectRowsCreated: Number(payload['subject_rows_created'] ?? 0) || 0,
      };
    } catch (error: any) {
      if (!this.isMissingFunctionError(error)) throw error;
    }

    const termId = await this.resolveAcademicTermId(input.academicYearId, input.periodId ?? null, estId);

    const { data: runId, error: runError } = await this.client.rpc('create_report_card_run', {
      p_establishment_id: estId,
      p_academic_year_id: input.academicYearId,
      p_run_name: runName,
      p_academic_term_id: termId,
      p_notes: input.notes ?? null,
    });

    if (runError) throw runError;
    const createdRunId = String(runId ?? '');
    if (!createdRunId) throw new Error('The report card run was created without an id.');

    const { data: classSubjectsData, error: classSubjectsError } = await this.client
      .from('class_subjects')
      .select('id, coefficient_override, subjects(name, coefficient)')
      .eq('establishment_id', estId)
      .eq('academic_year_id', input.academicYearId)
      .eq('class_id', input.classId);

    if (classSubjectsError) throw classSubjectsError;
    const classSubjects = (classSubjectsData ?? []) as Array<any>;
    const subjectCoverageById = new Map(readiness.subjectCoverage.map((item) => [item.classSubjectId, item] as const));

    let reportCardsCreated = 0;
    let subjectRowsCreated = 0;

    for (const student of readiness.students) {
      const { data: reportCardId, error: reportCardError } = await this.client.rpc('create_report_card', {
        p_establishment_id: estId,
        p_report_card_run_id: createdRunId,
        p_academic_year_id: input.academicYearId,
        p_student_enrollment_id: student.studentEnrollmentId,
        p_academic_term_id: termId,
        p_total_score: null,
        p_average_score: null,
        p_rank_in_class: null,
        p_decision: null,
        p_general_comment: student.linkedParentsCount > 0 ? null : 'Parent account/link still missing.',
      });

      if (reportCardError) throw reportCardError;
      const createdReportCardId = String(reportCardId ?? '');
      if (!createdReportCardId) throw new Error(`Failed to create report card for ${student.studentName}.`);
      reportCardsCreated += 1;

      for (const row of classSubjects) {
        const subject = Array.isArray(row.subjects) ? row.subjects[0] : row.subjects;
        const { error: subjectRowError } = await this.client.rpc('add_report_card_subject_row', {
          p_establishment_id: estId,
          p_report_card_id: createdReportCardId,
          p_student_enrollment_id: student.studentEnrollmentId,
          p_class_subject_id: row.id,
          p_subject_name_snapshot: String(subject?.name ?? 'Subject'),
          p_coefficient:
            row.coefficient_override !== null && row.coefficient_override !== undefined
              ? Number(row.coefficient_override)
              : subject?.coefficient !== null && subject?.coefficient !== undefined
              ? Number(subject.coefficient)
              : 1,
          p_average_score: null,
          p_rank_in_subject: null,
          p_teacher_comment:
            generationMode === 'prototype' && (subjectCoverageById.get(String(row.id ?? ''))?.teacherCount ?? 0) === 0
              ? 'Prototype row created before teacher assignment.'
              : null,
        });

        if (subjectRowError) throw subjectRowError;
        subjectRowsCreated += 1;
      }
    }

    return {
      runId: createdRunId,
      reportCardsCreated,
      subjectRowsCreated,
    };
  }

  async finalizeRun(runId: string, establishmentId?: string): Promise<void> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { error } = await this.client.rpc('finalize_report_card_run', {
      p_establishment_id: estId,
      p_report_card_run_id: runId,
    });

    if (error) throw error;
  }

  async publishRun(
    runId: string,
    options?: { notifyStudents?: boolean; notifyParents?: boolean; sentVia?: string; establishmentId?: string }
  ): Promise<{ notifications_created?: number }> {
    const estId = this.resolveEstablishmentId(options?.establishmentId);
    const { data, error } = await this.client.rpc('publish_report_card_run', {
      p_establishment_id: estId,
      p_report_card_run_id: runId,
      p_notify_students: options?.notifyStudents ?? true,
      p_notify_parents: options?.notifyParents ?? true,
      p_sent_via: options?.sentVia ?? 'mixed',
    });

    if (error) throw error;
    return (data as { notifications_created?: number }) ?? {};
  }


  async recomputeRunGrades(
    runId: string,
    options?: {
      includeUnpublishedAssessments?: boolean;
      missingScorePolicy?: 'skip' | 'zero';
      establishmentId?: string;
    }
  ): Promise<{
    report_card_run_id?: string;
    report_cards_updated?: number;
    subject_rows_updated?: number;
    subject_ranks_updated?: number;
    class_ranks_updated?: number;
    missing_score_policy?: string;
  }> {
    const estId = this.resolveEstablishmentId(options?.establishmentId);
    const { data, error } = await this.client.rpc('compute_report_card_run_grades', {
      p_establishment_id: estId,
      p_report_card_run_id: runId,
      p_include_unpublished_assessments: options?.includeUnpublishedAssessments ?? false,
      p_missing_score_policy: options?.missingScorePolicy ?? 'skip',
    });

    if (error) throw error;
    return (data as {
      report_card_run_id?: string;
      report_cards_updated?: number;
      subject_rows_updated?: number;
      subject_ranks_updated?: number;
      class_ranks_updated?: number;
      missing_score_policy?: string;
    }) ?? {};
  }

  async getStudentPreview(runId: string, classId?: string | null, establishmentId?: string): Promise<ReportCardStudentPreview[]> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.client
      .from('report_cards')
      .select(
        'id, student_enrollment_id, decision, general_comment, total_score, average_score, rank_in_class, published_at, student_enrollments(id, class_id, student_record_id, student_records(full_name, matricule))'
      )
      .eq('establishment_id', estId)
      .eq('report_card_run_id', runId);

    if (error) throw error;

    const cards = ((data ?? []) as Array<any>)
      .map((row) => {
        const enrollment = Array.isArray(row.student_enrollments) ? row.student_enrollments[0] : row.student_enrollments;
        const studentRecord = Array.isArray(enrollment?.student_records)
          ? enrollment.student_records[0]
          : enrollment?.student_records;
        return {
          reportCardId: String(row.id ?? ''),
          studentEnrollmentId: String(row.student_enrollment_id ?? ''),
          studentName: String(studentRecord?.full_name ?? 'Student'),
          matricule: studentRecord?.matricule ? String(studentRecord.matricule) : null,
          classId: enrollment?.class_id ? String(enrollment.class_id) : null,
          decision: row.decision ? String(row.decision) : null,
          generalComment: row.general_comment ? String(row.general_comment) : null,
          totalScore: row.total_score !== null && row.total_score !== undefined ? Number(row.total_score) : null,
          averageScore: row.average_score !== null && row.average_score !== undefined ? Number(row.average_score) : null,
          rankInClass: row.rank_in_class !== null && row.rank_in_class !== undefined ? Number(row.rank_in_class) : null,
          publishedAt: row.published_at ? String(row.published_at) : null,
        };
      })
      .filter((row) => !classId || row.classId === classId);

    if (!cards.length) return [];

    const { data: rows, error: rowsError } = await this.client
      .from('report_card_subject_rows')
      .select('id, report_card_id, subject_name_snapshot, coefficient, average_score, teacher_comment, rank_in_subject')
      .eq('establishment_id', estId)
      .in('report_card_id', cards.map((card) => card.reportCardId));

    if (rowsError) throw rowsError;

    const byReportCard = new Map<string, ReportCardStudentPreview['subjects']>();
    for (const row of ((rows ?? []) as Array<any>)) {
      const key = String(row.report_card_id ?? '');
      const bucket = byReportCard.get(key) ?? [];
      bucket.push({
        id: String(row.id ?? ''),
        subjectName: String(row.subject_name_snapshot ?? 'Subject'),
        coefficient: row.coefficient !== null && row.coefficient !== undefined ? Number(row.coefficient) : null,
        averageScore: row.average_score !== null && row.average_score !== undefined ? Number(row.average_score) : null,
        teacherComment: row.teacher_comment ? String(row.teacher_comment) : null,
        rankInSubject: row.rank_in_subject !== null && row.rank_in_subject !== undefined ? Number(row.rank_in_subject) : null,
      });
      byReportCard.set(key, bucket);
    }

    return cards
      .map((card) => ({ ...card, subjects: byReportCard.get(card.reportCardId) ?? [] }))
      .sort((a, b) => a.studentName.localeCompare(b.studentName));
  }

  private async resolveAcademicTermId(
    academicYearId: string,
    selectedPeriodId: string | null,
    establishmentId?: string
  ): Promise<string | null> {
    const estId = this.resolveEstablishmentId(establishmentId);
    if (!selectedPeriodId) return null;

    const termLookup = await this.client
      .from('academic_terms')
      .select('id')
      .eq('establishment_id', estId)
      .eq('academic_year_id', academicYearId)
      .eq('id', selectedPeriodId)
      .maybeSingle();

    if (termLookup.error) throw termLookup.error;
    if (termLookup.data?.id) return String(termLookup.data.id);

    const periodLookup = await this.client
      .from('academic_periods')
      .select('id, name, code, sort_order')
      .eq('establishment_id', estId)
      .eq('academic_year_id', academicYearId)
      .eq('id', selectedPeriodId)
      .maybeSingle();

    if (periodLookup.error) throw periodLookup.error;
    if (!periodLookup.data) return null;

    const period = periodLookup.data as any;
    const termsRes = await this.client
      .from('academic_terms')
      .select('id, name, code, position')
      .eq('establishment_id', estId)
      .eq('academic_year_id', academicYearId);

    if (termsRes.error) throw termsRes.error;
    const terms = (termsRes.data ?? []) as Array<any>;

    const matched =
      terms.find((row) => row.code && period.code && String(row.code).toLowerCase() === String(period.code).toLowerCase()) ??
      terms.find((row) => String(row.name ?? '').trim().toLowerCase() === String(period.name ?? '').trim().toLowerCase()) ??
      terms.find((row) => Number(row.position ?? 0) === Number(period.sort_order ?? -1));

    return matched?.id ? String(matched.id) : null;
  }
}
