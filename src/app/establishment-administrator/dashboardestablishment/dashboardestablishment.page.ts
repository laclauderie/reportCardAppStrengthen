import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, ToastController } from '@ionic/angular';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { EstablishmentsService, EstablishmentRow } from '../../services/establishments.service';
import {
  ReportCardDashboardData,
  ReportCardFlowService,
} from '../../services/report-card-flow.service';
import { SupabaseService } from '../../services/supabase.service';

type DashboardCard = {
  title: string;
  description: string;
  icon: string;
  route: string;
  countLabel: string;
  count: number;
  badge?: string;
  tone: 'primary' | 'success' | 'warning' | 'tertiary' | 'medium';
};

type FlowStep = {
  step: number;
  title: string;
  description: string;
  status: 'done' | 'in-progress' | 'todo';
  actionLabel: string;
  route: string;
};

type ExtraSummary = {
  gradeLevels: number;
  subjects: number;
  gradeSubjects: number;
  classes: number;
  classSubjects: number;
  studentEnrollments: number;
  parentLinks: number;
  teacherAssignments: number;
  gradeEnabledAssignments: number;
  activeTimetables: number;
  timetableEntries: number;
  draftTimetableEntries: number;
  assignedTimetableEntries: number;
  reportCardDraftRuns: number;
  reportCardGeneratedRuns: number;
  reportCardPublishedRuns: number;
  classesWithStudents: number;
  classesWithSubjects: number;
  classesWithTeacherAssignments: number;
  classesEligibleForDraftDocs: number;
  classesReadyForReportCards: number;
  studentsCoveredByParentLinks: number;
};

@Component({
  selector: 'app-dashboardestablishment',
  templateUrl: './dashboardestablishment.page.html',
  styleUrls: ['./dashboardestablishment.page.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule],
})
export class DashboardestablishmentPage {
  loading = false;
  adminName = 'Administrator';
  adminEmail = '—';
  establishment: EstablishmentRow | null = null;
  dashboard: ReportCardDashboardData | null = null;
  extraSummary: ExtraSummary = {
    gradeLevels: 0,
    subjects: 0,
    gradeSubjects: 0,
    classes: 0,
    classSubjects: 0,
    studentEnrollments: 0,
    parentLinks: 0,
    teacherAssignments: 0,
    gradeEnabledAssignments: 0,
    activeTimetables: 0,
    timetableEntries: 0,
    draftTimetableEntries: 0,
    assignedTimetableEntries: 0,
    reportCardDraftRuns: 0,
    reportCardGeneratedRuns: 0,
    reportCardPublishedRuns: 0,
    classesWithStudents: 0,
    classesWithSubjects: 0,
    classesWithTeacherAssignments: 0,
    classesEligibleForDraftDocs: 0,
    classesReadyForReportCards: 0,
    studentsCoveredByParentLinks: 0,
  };

  constructor(
    private readonly auth: AuthService,
    private readonly establishmentsService: EstablishmentsService,
    private readonly reportCardFlow: ReportCardFlowService,
    private readonly supabase: SupabaseService,
    private readonly router: Router,
    private readonly toastCtrl: ToastController,
  ) {}

  ionViewWillEnter(): void {
    void this.loadDashboard();
  }

  private get client() {
    return this.supabase.client;
  }

  async loadDashboard(): Promise<void> {
    this.loading = true;

    try {
      const user = await this.auth.getUser();
      if (!user) {
        throw new Error('No authenticated user found.');
      }

      this.adminEmail = user.email ?? '—';
      this.adminName =
        String(user.user_metadata?.['full_name'] ?? user.user_metadata?.['name'] ?? '').trim() ||
        user.email ||
        'Administrator';

      const establishment = await this.establishmentsService.getCurrentScopedEstablishment(
        localStorage.getItem('rc_establishment_id')
      );

      if (!establishment) {
        throw new Error('No establishment is available for the current administrator.');
      }

      this.establishment = establishment;
      localStorage.setItem('rc_establishment_id', establishment.id);
      this.dashboard = await this.reportCardFlow.loadDashboard(establishment.id);
      await this.loadExtraSummary(establishment.id, this.dashboard.currentAcademicYear?.id ?? null);
    } catch (error: any) {
      const toast = await this.toastCtrl.create({
        message: error?.message ?? 'Failed to load the establishment dashboard.',
        color: 'danger',
        duration: 3500,
      });
      await toast.present();
    } finally {
      this.loading = false;
    }
  }

  private async loadExtraSummary(establishmentId: string, academicYearId: string | null): Promise<void> {
    let timetableIds: string[] = [];

    if (academicYearId) {
      const { data: timetableRows, error: timetableRowsError } = await this.client
        .from('timetables')
        .select('id')
        .eq('establishment_id', establishmentId)
        .eq('academic_year_id', academicYearId);

      if (timetableRowsError) throw timetableRowsError;
      timetableIds = ((timetableRows ?? []) as Array<Record<string, unknown>>)
        .map((row) => String(row['id'] ?? ''))
        .filter(Boolean);
    }

    const gradeLevelsQuery = this.client
      .from('grade_levels')
      .select('id', { head: true, count: 'exact' })
      .eq('establishment_id', establishmentId);

    const subjectsQuery = this.client
      .from('subjects')
      .select('id', { head: true, count: 'exact' })
      .eq('establishment_id', establishmentId);

    const classesQuery = this.client
      .from('classes')
      .select('id, academic_year_id')
      .eq('establishment_id', establishmentId);

    const gradeSubjectsQuery = this.client
      .from('grade_level_subjects')
      .select('id', { head: true, count: 'exact' })
      .eq('establishment_id', establishmentId);

    let studentEnrollmentsQuery = this.client
      .from('student_enrollments')
      .select('id, class_id, student_record_id', { count: 'exact' })
      .eq('establishment_id', establishmentId);

    const parentLinksQuery = this.client
      .from('parent_student_links')
      .select('student_record_id, parent_record_id')
      .eq('establishment_id', establishmentId);

    let teacherAssignmentsQuery = this.client
      .from('teacher_assignments')
      .select('id, class_id, can_enter_grades', { count: 'exact' })
      .eq('establishment_id', establishmentId);

    let activeTimetablesQuery = this.client
      .from('timetables')
      .select('id', { head: true, count: 'exact' })
      .eq('establishment_id', establishmentId)
      .eq('is_active', true);

    let reportCardRunsQuery = this.client
      .from('report_card_runs')
      .select('id, status')
      .eq('establishment_id', establishmentId);

    let classSubjectsQuery = this.client
      .from('class_subjects')
      .select('id, class_id')
      .eq('establishment_id', establishmentId);

    let timetableEntriesPromise: Promise<{ data: any[]; count: number; error: any }> = Promise.resolve({
      data: [],
      count: 0,
      error: null,
    });

    if (academicYearId) {
      studentEnrollmentsQuery = studentEnrollmentsQuery.eq('academic_year_id', academicYearId);
      teacherAssignmentsQuery = teacherAssignmentsQuery.eq('academic_year_id', academicYearId);
      activeTimetablesQuery = activeTimetablesQuery.eq('academic_year_id', academicYearId);
      reportCardRunsQuery = reportCardRunsQuery.eq('academic_year_id', academicYearId);
      classSubjectsQuery = classSubjectsQuery.eq('academic_year_id', academicYearId);
    }

    if (timetableIds.length) {
      timetableEntriesPromise = this.client
        .from('timetable_entries')
        .select('id, class_id, teacher_record_id', { count: 'exact' })
        .eq('establishment_id', establishmentId)
        .in('timetable_id', timetableIds) as unknown as Promise<{ data: any[]; count: number; error: any }>;
    }

    const [
      gradeLevelsRes,
      subjectsRes,
      classesRes,
      gradeSubjectsRes,
      studentEnrollmentsRes,
      parentLinksRes,
      teacherAssignmentsRes,
      activeTimetablesRes,
      timetableEntriesRes,
      reportCardRunsRes,
      classSubjectsRes,
    ] = await Promise.all([
      gradeLevelsQuery,
      subjectsQuery,
      classesQuery,
      gradeSubjectsQuery,
      studentEnrollmentsQuery,
      parentLinksQuery,
      teacherAssignmentsQuery,
      activeTimetablesQuery,
      timetableEntriesPromise,
      reportCardRunsQuery,
      classSubjectsQuery,
    ]);

    for (const res of [
      gradeLevelsRes,
      subjectsRes,
      classesRes,
      gradeSubjectsRes,
      studentEnrollmentsRes,
      parentLinksRes,
      teacherAssignmentsRes,
      activeTimetablesRes,
      timetableEntriesRes,
      reportCardRunsRes,
      classSubjectsRes,
    ]) {
      if ((res as any).error) throw (res as any).error;
    }

    const classRows = ((classesRes.data ?? []) as Array<Record<string, unknown>>).filter((row) => {
      if (!academicYearId) return true;
      return String(row['academic_year_id'] ?? '') === academicYearId;
    });
    const teacherAssignmentsRows = (teacherAssignmentsRes.data ?? []) as Array<Record<string, unknown>>;
    const timetableEntryRows = (timetableEntriesRes.data ?? []) as Array<Record<string, unknown>>;
    const reportCardRunRows = (reportCardRunsRes.data ?? []) as Array<Record<string, unknown>>;
    const classSubjectRows = (classSubjectsRes.data ?? []) as Array<Record<string, unknown>>;
    const studentEnrollmentRows = (studentEnrollmentsRes.data ?? []) as Array<Record<string, unknown>>;
    const parentLinkRows = (parentLinksRes.data ?? []) as Array<Record<string, unknown>>;

    const classIds = new Set(classRows.map((row) => String(row['id'] ?? '')).filter(Boolean));
    const classesWithStudents = new Set(
      studentEnrollmentRows.map((row) => String(row['class_id'] ?? '')).filter((value) => classIds.has(value))
    );
    const classesWithSubjects = new Set(
      classSubjectRows.map((row) => String(row['class_id'] ?? '')).filter((value) => classIds.has(value))
    );
    const classesWithTeacherAssignments = new Set(
      teacherAssignmentsRows.map((row) => String(row['class_id'] ?? '')).filter((value) => classIds.has(value))
    );
    const studentsCoveredByParentLinks = new Set(
      parentLinkRows.map((row) => String(row['student_record_id'] ?? '')).filter(Boolean)
    );

    const classesEligibleForDraftDocs = Array.from(classIds).filter((classId) => classesWithSubjects.has(classId));
    const classesReadyForReportCards = Array.from(classIds).filter(
      (classId) =>
        classesWithStudents.has(classId) &&
        classesWithSubjects.has(classId) &&
        classesWithTeacherAssignments.has(classId)
    );

    this.extraSummary = {
      gradeLevels: gradeLevelsRes.count ?? 0,
      subjects: subjectsRes.count ?? 0,
      gradeSubjects: gradeSubjectsRes.count ?? 0,
      classes: classRows.length,
      classSubjects: classSubjectRows.length,
      studentEnrollments: studentEnrollmentsRes.count ?? studentEnrollmentRows.length,
      parentLinks: parentLinkRows.length,
      teacherAssignments: teacherAssignmentsRes.count ?? teacherAssignmentsRows.length,
      gradeEnabledAssignments: teacherAssignmentsRows.filter((row) => Boolean(row['can_enter_grades'])).length,
      activeTimetables: activeTimetablesRes.count ?? 0,
      timetableEntries: timetableEntriesRes.count ?? timetableEntryRows.length,
      draftTimetableEntries: timetableEntryRows.filter((row) => !String(row['teacher_record_id'] ?? '').trim()).length,
      assignedTimetableEntries: timetableEntryRows.filter((row) => String(row['teacher_record_id'] ?? '').trim()).length,
      reportCardDraftRuns: reportCardRunRows.filter((row) => String(row['status'] ?? '').trim() === 'draft').length,
      reportCardGeneratedRuns: reportCardRunRows.filter((row) => String(row['status'] ?? '').trim() === 'generated').length,
      reportCardPublishedRuns: reportCardRunRows.filter((row) => String(row['status'] ?? '').trim() === 'published').length,
      classesWithStudents: classesWithStudents.size,
      classesWithSubjects: classesWithSubjects.size,
      classesWithTeacherAssignments: classesWithTeacherAssignments.size,
      classesEligibleForDraftDocs: classesEligibleForDraftDocs.length,
      classesReadyForReportCards: classesReadyForReportCards.length,
      studentsCoveredByParentLinks: studentsCoveredByParentLinks.size,
    };
  }

  get setupCompletionPercent(): number {
    const steps = [
      this.hasAcademicFrame,
      this.hasCoreStructure,
      this.hasClasses,
      this.hasPeople,
      this.hasTeacherAssignments,
      this.hasDraftDocsAvailable,
      this.hasPublishedReportCards,
    ];
    const done = steps.filter(Boolean).length;
    return Math.round((done / steps.length) * 100);
  }

  get hasAcademicFrame(): boolean {
    return (this.dashboard?.academicYears.length ?? 0) > 0 && (this.dashboard?.periods.length ?? 0) > 0;
  }

  get hasCoreStructure(): boolean {
    return this.extraSummary.gradeLevels > 0 && this.extraSummary.subjects > 0 && this.extraSummary.gradeSubjects > 0;
  }

  get hasClasses(): boolean {
    return this.extraSummary.classes > 0;
  }

  get hasPeople(): boolean {
    return (this.dashboard?.summary.teachers ?? 0) > 0 && (this.dashboard?.summary.students ?? 0) > 0;
  }

  get hasTeacherAssignments(): boolean {
    return this.extraSummary.teacherAssignments > 0;
  }

  get hasDraftDocsAvailable(): boolean {
    return this.extraSummary.classesEligibleForDraftDocs > 0;
  }

  get hasPublishedReportCards(): boolean {
    return this.extraSummary.reportCardPublishedRuns > 0;
  }

  get primaryStats(): DashboardCard[] {
    return [
      {
        title: 'Classes',
        description: 'Teaching groups already created.',
        icon: 'school-outline',
        route: '/establishment-admin/classes',
        countLabel: 'configured',
        count: this.extraSummary.classes,
        badge: this.extraSummary.classes > 0 ? 'Ready' : 'Missing',
        tone: this.extraSummary.classes > 0 ? 'primary' : 'warning',
      },
      {
        title: 'Teachers',
        description: 'Teacher records available in the establishment.',
        icon: 'person-workspace-outline',
        route: '/establishment-admin/teachers',
        countLabel: 'registered',
        count: this.dashboard?.summary.teachers ?? 0,
        badge: this.extraSummary.teacherAssignments > 0 ? 'Assignments started' : 'No assignment yet',
        tone: (this.dashboard?.summary.teachers ?? 0) > 0 ? 'primary' : 'warning',
      },
      {
        title: 'Students',
        description: 'Students enrolled or ready to enroll.',
        icon: 'people-outline',
        route: '/establishment-admin/students',
        countLabel: 'registered',
        count: this.dashboard?.summary.students ?? 0,
        badge: this.extraSummary.studentEnrollments > 0 ? 'Enrollments present' : 'No enrollment yet',
        tone: (this.dashboard?.summary.students ?? 0) > 0 ? 'primary' : 'warning',
      },
      {
        title: 'Published report cards',
        description: 'Final documents already visible to families.',
        icon: 'document-text-outline',
        route: '/establishment-admin/report-cards',
        countLabel: 'published run(s)',
        count: this.extraSummary.reportCardPublishedRuns,
        badge: this.extraSummary.reportCardDraftRuns > 0 ? 'Drafts exist' : 'No draft yet',
        tone: this.extraSummary.reportCardPublishedRuns > 0 ? 'success' : 'medium',
      },
    ];
  }

  get actionCards(): DashboardCard[] {
    return [
      {
        title: 'Academic setup',
        description: 'Finish years, periods, levels, subjects, and mappings before scaling operations.',
        icon: 'library-outline',
        route: '/establishment-admin/academic-years',
        countLabel: 'configured items',
        count: (this.dashboard?.academicYears.length ?? 0) + (this.dashboard?.periods.length ?? 0) + this.extraSummary.gradeSubjects,
        badge: this.hasCoreStructure ? 'Mostly ready' : 'Needs setup',
        tone: this.hasCoreStructure ? 'success' : 'warning',
      },
      {
        title: 'Timetable setup',
        description: 'Build timetable slots first, then assign teachers progressively.',
        icon: 'calendar-outline',
        route: '/establishment-admin/timetable-setup',
        countLabel: 'slot(s)',
        count: this.extraSummary.timetableEntries,
        badge: this.extraSummary.draftTimetableEntries > 0
          ? this.extraSummary.draftTimetableEntries + ' draft slot(s)'
          : 'No draft slot',
        tone: this.extraSummary.timetableEntries > 0 ? 'primary' : 'warning',
      },
      {
        title: 'Grade entry control',
        description: 'Open or close grade entry only where teachers should work.',
        icon: 'create-outline',
        route: '/establishment-admin/grade-entry-control',
        countLabel: 'enabled assignment(s)',
        count: this.extraSummary.gradeEnabledAssignments,
        badge: this.extraSummary.teacherAssignments > 0 ? 'Assignments available' : 'No assignment yet',
        tone: this.extraSummary.gradeEnabledAssignments > 0 ? 'success' : 'warning',
      },
      {
        title: 'Report card workspace',
        description: 'Prepare drafts, preview, finalize, then publish safely.',
        icon: 'reader-outline',
        route: '/establishment-admin/report-cards',
        countLabel: 'ready class(es)',
        count: this.extraSummary.classesReadyForReportCards,
        badge: this.hasDraftDocsAvailable ? 'Drafts possible' : 'Prepare class subjects',
        tone: this.hasDraftDocsAvailable ? 'success' : 'warning',
      },
    ];
  }

  get peopleCards(): DashboardCard[] {
    return [
      {
        title: 'Teachers',
        description: 'Manage teacher records and teaching load.',
        icon: 'person-workspace-outline',
        route: '/establishment-admin/teachers',
        countLabel: 'teacher(s)',
        count: this.dashboard?.summary.teachers ?? 0,
        badge: this.extraSummary.teacherAssignments + ' assignment(s)',
        tone: (this.dashboard?.summary.teachers ?? 0) > 0 ? 'primary' : 'warning',
      },
      {
        title: 'Students',
        description: 'Enroll learners in classes for grade and report card scope.',
        icon: 'person-outline',
        route: '/establishment-admin/students',
        countLabel: 'student(s)',
        count: this.dashboard?.summary.students ?? 0,
        badge: this.extraSummary.studentEnrollments + ' enrollment(s)',
        tone: (this.dashboard?.summary.students ?? 0) > 0 ? 'primary' : 'warning',
      },
      {
        title: 'Parents',
        description: 'Link parents to children only for family-facing access.',
        icon: 'people-circle-outline',
        route: '/establishment-admin/parents',
        countLabel: 'parent(s)',
        count: this.dashboard?.summary.parents ?? 0,
        badge: this.extraSummary.parentLinks + ' link(s)',
        tone: (this.dashboard?.summary.parents ?? 0) > 0 ? 'tertiary' : 'medium',
      },
    ];
  }

  get publishingCards(): DashboardCard[] {
    return [
      {
        title: 'Draft report cards',
        description: 'Internal draft runs for admin review.',
        icon: 'document-outline',
        route: '/establishment-admin/report-cards',
        countLabel: 'draft run(s)',
        count: this.extraSummary.reportCardDraftRuns,
        badge: this.hasDraftDocsAvailable ? 'Internal only' : 'Locked',
        tone: this.hasDraftDocsAvailable ? 'primary' : 'warning',
      },
      {
        title: 'Generated runs',
        description: 'Runs prepared after generation and checks.',
        icon: 'document-attach-outline',
        route: '/establishment-admin/report-cards',
        countLabel: 'generated run(s)',
        count: this.extraSummary.reportCardGeneratedRuns,
        badge: this.extraSummary.reportCardGeneratedRuns > 0 ? 'Awaiting publish or review' : 'None yet',
        tone: this.extraSummary.reportCardGeneratedRuns > 0 ? 'tertiary' : 'medium',
      },
      {
        title: 'Family access safety',
        description: 'Students linked to parents for final visibility.',
        icon: 'eye-outline',
        route: '/establishment-admin/parents',
        countLabel: 'linked student(s)',
        count: this.extraSummary.studentsCoveredByParentLinks,
        badge: this.hasPublishedReportCards ? 'Families can consult finals' : 'Drafts remain internal',
        tone: this.hasPublishedReportCards ? 'success' : 'medium',
      },
    ];
  }

  get nextActions(): FlowStep[] {
    const pending = this.flowSteps.filter((step) => step.status !== 'done');
    return pending.slice(0, 3).length ? pending.slice(0, 3) : this.flowSteps.slice(-2);
  }

  get flowSteps(): FlowStep[] {
    return [
      {
        step: 1,
        title: 'Open the academic frame',
        description: 'Create the current academic year and active periods.',
        status: this.hasAcademicFrame ? 'done' : 'todo',
        actionLabel: 'Open setup',
        route: '/establishment-admin/academic-years',
      },
      {
        step: 2,
        title: 'Prepare curriculum and classes',
        description: 'Add levels, subjects, curriculum links, and classes.',
        status: this.hasDraftDocsAvailable ? 'done' : this.hasCoreStructure || this.hasClasses ? 'in-progress' : 'todo',
        actionLabel: 'Open academic tools',
        route: '/establishment-admin/grades-subjects',
      },
      {
        step: 3,
        title: 'Register people',
        description: 'Add teachers, students, and parents.',
        status: this.hasPeople ? 'done' : (this.dashboard?.summary.teachers ?? 0) > 0 || (this.dashboard?.summary.students ?? 0) > 0 ? 'in-progress' : 'todo',
        actionLabel: 'Open people',
        route: '/establishment-admin/teachers',
      },
      {
        step: 4,
        title: 'Control grades and timetable',
        description: 'Authorize grade entry and complete timetable assignment.',
        status:
          this.extraSummary.teacherAssignments > 0 && this.extraSummary.timetableEntries > 0
            ? 'done'
            : this.extraSummary.teacherAssignments > 0 || this.extraSummary.timetableEntries > 0
              ? 'in-progress'
              : 'todo',
        actionLabel: 'Open operations',
        route: '/establishment-admin/timetable-setup',
      },
      {
        step: 5,
        title: 'Review drafts and publish finals',
        description: 'Preview draft report cards, finalize, and publish only validated records.',
        status: this.hasPublishedReportCards
          ? 'done'
          : this.extraSummary.reportCardDraftRuns > 0 || this.extraSummary.reportCardGeneratedRuns > 0
            ? 'in-progress'
            : 'todo',
        actionLabel: 'Open report cards',
        route: '/establishment-admin/report-cards',
      },
    ];
  }

  get completionHeadline(): string {
    if (!this.hasAcademicFrame) return 'Start by creating the academic year and periods.';
    if (!this.hasCoreStructure) return 'Complete levels, subjects, and curriculum mapping.';
    if (!this.hasClasses) return 'Create classes to unlock school operations.';
    if (!this.hasDraftDocsAvailable) return 'Link class subjects to enable report card draft work.';
    if (!this.hasPublishedReportCards) return 'Drafts are ready for internal review. Publish only when checked.';
    return 'The establishment workspace is operational for both daily work and final publication.';
  }

  get adminOnlyDraftMessage(): string {
    if (this.hasDraftDocsAvailable) {
      return 'Draft report cards stay inside the establishment admin workspace until you publish final versions.';
    }
    return 'Draft report cards will unlock after classes and class-subject links are ready.';
  }

  get establishmentName(): string {
    return this.establishment?.name?.trim() || 'Establishment';
  }

  get establishmentSystem(): string {
    return this.establishment?.education_system?.trim() || 'Not defined';
  }

  get locationLabel(): string {
    const city = this.establishment?.city?.trim();
    const country = this.establishment?.country?.trim();
    return [city, country].filter(Boolean).join(', ') || 'Location not yet completed';
  }

  async openRoute(route: string): Promise<void> {
    await this.router.navigateByUrl(route);
  }

  trackByTitle = (_: number, item: { title: string }): string => item.title;
  trackByStep = (_: number, item: FlowStep): number => item.step;
}
