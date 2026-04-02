import { Injectable } from '@angular/core';
import { AuthService } from './auth.service';
import { SupabaseService } from './supabase.service';

export type SelfServiceReportCardListItem = {
  reportCardId: string;
  reportCardRunId: string | null;
  runName: string | null;
  runStatus: string | null;
  academicYearName: string | null;
  periodLabel: string | null;
  className: string | null;
  studentName: string;
  matricule: string | null;
  averageScore: number | null;
  totalScore: number | null;
  rankInClass: number | null;
  decision: string | null;
  publishedAt: string | null;
  createdAt: string | null;
};

export type SelfServiceReportCardSubjectRow = {
  id: string;
  subjectName: string;
  coefficient: number | null;
  averageScore: number | null;
  teacherComment: string | null;
  rankInSubject: number | null;
};

export type SelfServiceReportCardDetail = SelfServiceReportCardListItem & {
  generalComment: string | null;
  subjects: SelfServiceReportCardSubjectRow[];
};

@Injectable({ providedIn: 'root' })
export class ReportCardSelfServiceService {
  constructor(
    private readonly auth: AuthService,
    private readonly supabase: SupabaseService,
  ) {}

  async listCurrentStudentReportCards(establishmentId?: string): Promise<SelfServiceReportCardListItem[]> {
    return this.listVisibleReportCards('Student', establishmentId);
  }

  async getCurrentStudentReportCard(reportCardId: string, establishmentId?: string): Promise<SelfServiceReportCardDetail> {
    return this.getVisibleReportCard('Student', reportCardId, establishmentId);
  }

  async listCurrentParentReportCards(establishmentId?: string): Promise<SelfServiceReportCardListItem[]> {
    return this.listVisibleReportCards('Parent', establishmentId);
  }

  async getCurrentParentReportCard(reportCardId: string, establishmentId?: string): Promise<SelfServiceReportCardDetail> {
    return this.getVisibleReportCard('Parent', reportCardId, establishmentId);
  }

  private async listVisibleReportCards(
    role: 'Student' | 'Parent',
    establishmentId?: string,
  ): Promise<SelfServiceReportCardListItem[]> {
    const estId = await this.resolveEstablishmentId(role, establishmentId);

    const { data, error } = await this.supabase.client
      .from('report_cards')
      .select(
        `id,
         report_card_run_id,
         created_at,
         published_at,
         average_score,
         total_score,
         rank_in_class,
         decision,
         report_card_runs(run_name, status),
         academic_years(name),
         academic_terms(name, code),
         student_enrollments(
           id,
           class_id,
           classes(name, display_name),
           student_records(full_name, matricule)
         )`
      )
      .eq('establishment_id', estId)
      .not('published_at', 'is', null)
      .order('published_at', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false });

    if (error) throw error;

    return ((data ?? []) as Array<any>)
      .map((row) => this.mapListItem(row))
      .sort((a, b) => {
        const publishedDiff = this.toTime(b.publishedAt) - this.toTime(a.publishedAt);
        if (publishedDiff !== 0) return publishedDiff;
        return this.toTime(b.createdAt) - this.toTime(a.createdAt);
      });
  }

  private async getVisibleReportCard(
    role: 'Student' | 'Parent',
    reportCardId: string,
    establishmentId?: string,
  ): Promise<SelfServiceReportCardDetail> {
    const estId = await this.resolveEstablishmentId(role, establishmentId);

    const { data, error } = await this.supabase.client
      .from('report_cards')
      .select(
        `id,
         report_card_run_id,
         created_at,
         published_at,
         average_score,
         total_score,
         rank_in_class,
         decision,
         general_comment,
         report_card_runs(run_name, status),
         academic_years(name),
         academic_terms(name, code),
         student_enrollments(
           id,
           class_id,
           classes(name, display_name),
           student_records(full_name, matricule)
         )`
      )
      .eq('establishment_id', estId)
      .eq('id', reportCardId)
      .not('published_at', 'is', null)
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error('Report card not found or not accessible.');

    const { data: subjectRows, error: subjectRowsError } = await this.supabase.client
      .from('report_card_subject_rows')
      .select('id, subject_name_snapshot, coefficient, average_score, teacher_comment, rank_in_subject')
      .eq('establishment_id', estId)
      .eq('report_card_id', reportCardId)
      .order('subject_name_snapshot', { ascending: true });

    if (subjectRowsError) throw subjectRowsError;

    return {
      ...this.mapListItem(data),
      generalComment: this.readString((data as any).general_comment),
      subjects: ((subjectRows ?? []) as Array<any>).map((row) => ({
        id: this.readString(row.id) ?? '',
        subjectName: this.readString(row.subject_name_snapshot) ?? 'Subject',
        coefficient: this.readNumber(row.coefficient),
        averageScore: this.readNumber(row.average_score),
        teacherComment: this.readString(row.teacher_comment),
        rankInSubject: this.readNumber(row.rank_in_subject),
      })),
    };
  }

  private mapListItem(row: any): SelfServiceReportCardListItem {
    const run = Array.isArray(row.report_card_runs) ? row.report_card_runs[0] : row.report_card_runs;
    const year = Array.isArray(row.academic_years) ? row.academic_years[0] : row.academic_years;
    const term = Array.isArray(row.academic_terms) ? row.academic_terms[0] : row.academic_terms;
    const enrollment = Array.isArray(row.student_enrollments) ? row.student_enrollments[0] : row.student_enrollments;
    const student = Array.isArray(enrollment?.student_records)
      ? enrollment.student_records[0]
      : enrollment?.student_records;
    const classRow = Array.isArray(enrollment?.classes) ? enrollment.classes[0] : enrollment?.classes;

    const periodName = this.readString(term?.name);
    const periodCode = this.readString(term?.code);

    return {
      reportCardId: this.readString(row.id) ?? '',
      reportCardRunId: this.readString(row.report_card_run_id),
      runName: this.readString(run?.run_name),
      runStatus: this.readString(run?.status),
      academicYearName: this.readString(year?.name),
      periodLabel: periodName ?? periodCode,
      className: this.readString(classRow?.display_name) ?? this.readString(classRow?.name),
      studentName: this.readString(student?.full_name) ?? 'Student',
      matricule: this.readString(student?.matricule),
      averageScore: this.readNumber(row.average_score),
      totalScore: this.readNumber(row.total_score),
      rankInClass: this.readNumber(row.rank_in_class),
      decision: this.readString(row.decision),
      publishedAt: this.readString(row.published_at),
      createdAt: this.readString(row.created_at),
    };
  }

  private async resolveEstablishmentId(
    role: 'Student' | 'Parent',
    establishmentId?: string,
  ): Promise<string> {
    const explicit = this.readString(establishmentId) ?? this.readString(localStorage.getItem('rc_establishment_id'));
    if (explicit) return explicit;

    const user = await this.auth.getUser();
    if (!user) throw new Error('No authenticated user found.');

    const { data, error } = await this.supabase.client
      .from('memberships')
      .select('establishment_id')
      .eq('user_id', user.id)
      .eq('role', role)
      .not('establishment_id', 'is', null)
      .limit(1)
      .maybeSingle();

    if (error) throw error;

    const membershipEstablishmentId = this.readString((data as any)?.establishment_id);
    if (!membershipEstablishmentId) {
      throw new Error('No establishment is linked to the current account.');
    }

    localStorage.setItem('rc_establishment_id', membershipEstablishmentId);
    return membershipEstablishmentId;
  }

  private readString(value: unknown): string | null {
    const text = String(value ?? '').trim();
    return text ? text : null;
  }

  private readNumber(value: unknown): number | null {
    if (value === null || value === undefined || value === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  private toTime(value: string | null): number {
    if (!value) return 0;
    const time = new Date(value).getTime();
    return Number.isFinite(time) ? time : 0;
  }
}
