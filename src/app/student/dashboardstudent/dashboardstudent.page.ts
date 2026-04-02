import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, ToastController } from '@ionic/angular';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { SupabaseService } from '../../services/supabase.service';
import { EstablishmentsService, EstablishmentRow } from '../../services/establishments.service';
import { ReportCardSelfServiceService, SelfServiceReportCardListItem } from '../../services/report-card-self-service.service';
import type { StudentRow } from '../../config/students.types';

type DashboardStat = {
  label: string;
  value: string;
  icon: string;
  helper: string;
};

type ActionCard = {
  title: string;
  description: string;
  icon: string;
  route?: string;
  emphasis?: 'primary' | 'secondary' | 'success';
};

type MembershipRow = {
  establishment_id: string | null;
  created_at: string | null;
};

type ProfileRow = {
  id: string;
  full_name: string | null;
};

type TimetableEntryView = {
  id: string;
  dayOfWeek: number;
  dayLabel: string;
  slotLabel: string;
  startTime: string | null;
  endTime: string | null;
  subjectName: string;
  teacherName: string;
  room: string | null;
  timetableName: string;
  isToday: boolean;
};

type EnrollmentSummary = {
  enrollmentId: string;
  classId: string | null;
  className: string;
  academicYearId: string | null;
  academicYearName: string;
  status: string | null;
};

@Component({
  selector: 'app-dashboardstudent',
  templateUrl: './dashboardstudent.page.html',
  styleUrls: ['./dashboardstudent.page.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule],
})
export class DashboardstudentPage {
  loading = false;
  userName = 'Student';
  userEmail = '—';
  establishment: EstablishmentRow | null = null;
  membershipCreatedAt: string | null = null;
  record: StudentRow | null = null;
  enrollment: EnrollmentSummary | null = null;
  stats: DashboardStat[] = [];
  reportCards: SelfServiceReportCardListItem[] = [];
  timetablePreview: TimetableEntryView[] = [];
  nextLesson: TimetableEntryView | null = null;

  readonly actions: ActionCard[] = [
    {
      title: 'View report cards',
      description: 'Open your published report cards and subject-by-subject results.',
      icon: 'document-text-outline',
      route: '/student/report-cards',
      emphasis: 'primary',
    },
    {
      title: 'Refresh dashboard',
      description: 'Reload classes, timetable, and report-card information after recent updates.',
      icon: 'refresh-outline',
      route: '/student/dashboard',
      emphasis: 'secondary',
    },
    {
      title: 'My timetable',
      description: 'Open the published weekly timetable for your class.',
      icon: 'calendar-outline',
      route: '/student/timetable',
      emphasis: 'success',
    },
    {
      title: 'Pending approval',
      description: 'Open this page only when your account is still waiting for activation.',
      icon: 'hourglass-outline',
      route: '/student/pending-approval',
      emphasis: 'success',
    },
  ];

  constructor(
    private readonly auth: AuthService,
    private readonly supabase: SupabaseService,
    private readonly establishments: EstablishmentsService,
    private readonly reportCardsService: ReportCardSelfServiceService,
    private readonly toastCtrl: ToastController,
    private readonly router: Router,
  ) {}

  ionViewWillEnter(): void {
    void this.loadDashboard();
  }

  async loadDashboard(): Promise<void> {
    this.loading = true;
    try {
      const user = await this.auth.getUser();
      if (!user) throw new Error('No authenticated user found');

      this.userEmail = user.email ?? '—';
      this.userName = await this.resolveUserName(user.id, user.email ?? null, user.user_metadata ?? {});

      const membership = await this.resolveMembership(user.id);
      this.membershipCreatedAt = membership?.created_at ?? null;

      const establishmentId = this.readString(membership?.establishment_id) ?? this.readString(localStorage.getItem('rc_establishment_id'));
      if (establishmentId) localStorage.setItem('rc_establishment_id', establishmentId);

      this.establishment = establishmentId
        ? await this.establishments.getCurrentScopedEstablishment(establishmentId)
        : null;

      this.record = await this.loadRoleRecord(user.id, establishmentId);
      this.enrollment = this.record ? await this.loadCurrentEnrollment(this.record.id) : null;
      this.reportCards = establishmentId
        ? await this.reportCardsService.listCurrentStudentReportCards(establishmentId)
        : [];
      this.timetablePreview = this.enrollment?.classId
        ? await this.loadTimetablePreview(this.enrollment.classId)
        : [];
      this.nextLesson = this.pickNextLesson(this.timetablePreview);
      this.stats = this.buildStats();
    } catch (error: any) {
      console.error('[DashboardstudentPage] loadDashboard failed', error);
      const toast = await this.toastCtrl.create({
        message: error?.message ?? 'Failed to load Student dashboard',
        color: 'danger',
        duration: 3200,
      });
      await toast.present();
    } finally {
      this.loading = false;
    }
  }

  async openRoute(route?: string): Promise<void> {
    if (!route) return;
    await this.router.navigateByUrl(route);
  }

  displayEstablishmentName(): string {
    return this.readString(this.establishment?.name) ?? 'No establishment linked yet';
  }

  displayEducationSystem(): string {
    return this.readString(this.establishment?.education_system) ?? 'Not available';
  }

  displayLocation(): string {
    const city = this.readString(this.establishment?.city);
    const country = this.readString(this.establishment?.country);
    return [city, country].filter(Boolean).join(', ') || 'Not available';
  }

  displayStatus(): string {
    const status = this.readString((this.record as any)?.status);
    if (status) return this.toTitleCase(status.replace(/_/g, ' '));
    if (this.record) return 'Linked';
    return 'Pending setup';
  }

  displayJoinDate(): string {
    return this.formatDate(this.membershipCreatedAt) ?? 'Not available';
  }

  displayContactChannel(): string {
    const channel = this.readString((this.record as any)?.preferred_contact_channel);
    return channel ? this.toTitleCase(channel.replace(/_/g, ' ')) : 'Not set';
  }

  displayPrimaryContact(): string {
    return this.readString((this.record as any)?.matricule)
      ?? this.readString((this.record as any)?.email)
      ?? this.readString((this.record as any)?.phone)
      ?? 'Not set';
  }

  displaySecondaryDetail(): string {
    return this.readString((this.record as any)?.study_level)
      ?? this.readString((this.record as any)?.education_subsystem)
      ?? 'No student-specific detail yet';
  }

  currentClassLabel(): string {
    return this.enrollment?.className ?? 'Class not assigned yet';
  }

  currentAcademicYearLabel(): string {
    return this.enrollment?.academicYearName ?? 'Academic year not linked yet';
  }

  reportCardCountLabel(): string {
    const total = this.reportCards.length;
    return total === 1 ? '1 report card' : `${total} report cards`;
  }

  timetableCountLabel(): string {
    const total = this.timetablePreview.length;
    return total === 1 ? '1 lesson this week' : `${total} lessons this week`;
  }

  recentReportCard(): SelfServiceReportCardListItem | null {
    return this.reportCards[0] ?? null;
  }

  todayLessons(): TimetableEntryView[] {
    return this.timetablePreview.filter((item) => item.isToday);
  }

  formatLessonTime(item: TimetableEntryView): string {
    const start = this.readString(item.startTime);
    const end = this.readString(item.endTime);
    if (start && end) return `${start} - ${end}`;
    return item.slotLabel;
  }

  trackByTitle(_: number, item: ActionCard): string {
    return item.title;
  }

  trackByTimetable(_: number, item: TimetableEntryView): string {
    return item.id;
  }

  private buildStats(): DashboardStat[] {
    return [
      {
        label: 'Account status',
        value: this.displayStatus(),
        icon: 'shield-checkmark-outline',
        helper: this.record ? 'Your student record is linked to this login.' : 'Your student record is not linked yet.',
      },
      {
        label: 'Current class',
        value: this.currentClassLabel(),
        icon: 'library-outline',
        helper: this.currentAcademicYearLabel(),
      },
      {
        label: 'Published results',
        value: this.reportCardCountLabel(),
        icon: 'document-text-outline',
        helper: this.reportCards.length ? 'Only visible published report cards appear here.' : 'No published report card is available yet.',
      },
      {
        label: 'Weekly timetable',
        value: this.timetableCountLabel(),
        icon: 'time-outline',
        helper: this.timetablePreview.length ? 'Based on the current class timetable.' : 'No class timetable has been published yet.',
      },
    ];
  }

  private async resolveUserName(
    userId: string,
    email: string | null,
    metadata: Record<string, unknown>,
  ): Promise<string> {
    const metadataFullName = this.readString(metadata['full_name']);
    if (metadataFullName) return metadataFullName;

    const metadataName = this.readString(metadata['name']);
    if (metadataName) return metadataName;

    const { data } = await this.supabase.client
      .from('profiles')
      .select('id, full_name')
      .eq('id', userId)
      .maybeSingle();

    const profileName = this.readString((data as ProfileRow | null)?.full_name);
    return profileName ?? email ?? 'Student';
  }

  private async resolveMembership(userId: string): Promise<MembershipRow | null> {
    const { data, error } = await this.supabase.client
      .from('memberships')
      .select('establishment_id, created_at')
      .eq('user_id', userId)
      .eq('role', 'Student')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    return (data as MembershipRow | null) ?? null;
  }

  private async loadRoleRecord(userId: string, establishmentId: string | null): Promise<StudentRow | null> {
    let query = this.supabase.client
      .from('student_records')
      .select('*')
      .eq('user_id', userId);

    if (establishmentId) query = query.eq('establishment_id', establishmentId);

    const { data, error } = await query.order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (error) throw error;
    return (data as StudentRow | null) ?? null;
  }

  private async loadCurrentEnrollment(studentRecordId: string): Promise<EnrollmentSummary | null> {
    const { data, error } = await this.supabase.client
      .from('student_enrollments')
      .select('id, class_id, academic_year_id, status, updated_at, created_at')
      .eq('student_record_id', studentRecordId)
      .order('updated_at', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;

    const classId = this.readString((data as any).class_id);
    const academicYearId = this.readString((data as any).academic_year_id);
    const [className, academicYearName] = await Promise.all([
      this.resolveClassName(classId),
      this.resolveAcademicYearName(academicYearId),
    ]);

    return {
      enrollmentId: this.readString((data as any).id) ?? '',
      classId,
      className: className ?? 'Class not assigned yet',
      academicYearId,
      academicYearName: academicYearName ?? 'Academic year not linked yet',
      status: this.readString((data as any).status),
    };
  }

  private async loadTimetablePreview(classId: string): Promise<TimetableEntryView[]> {
    const { data: entryRows, error: entryError } = await this.supabase.client
      .from('timetable_entries')
      .select('id, timetable_id, timetable_slot_id, class_id, subject_id, teacher_record_id, room')
      .eq('class_id', classId);

    if (entryError) throw entryError;

    const entries = ((entryRows ?? []) as Array<Record<string, unknown>>).filter((row) => this.readString(row['id']));
    if (!entries.length) return [];

    const timetableIds = this.uniqueValues(entries.map((row) => this.readString(row['timetable_id'])));
    const slotIds = this.uniqueValues(entries.map((row) => this.readString(row['timetable_slot_id'])));
    const subjectIds = this.uniqueValues(entries.map((row) => this.readString(row['subject_id'])));
    const teacherIds = this.uniqueValues(entries.map((row) => this.readString(row['teacher_record_id'])));

    const [timetablesRes, slotsRes, subjectsRes, teachersRes] = await Promise.all([
      timetableIds.length
        ? this.supabase.client.from('timetables').select('id, name, status, is_active, updated_at, created_at').in('id', timetableIds)
        : Promise.resolve({ data: [], error: null }),
      slotIds.length
        ? this.supabase.client.from('timetable_slots').select('id, day_of_week, slot_order, start_time, end_time, label').in('id', slotIds)
        : Promise.resolve({ data: [], error: null }),
      subjectIds.length
        ? this.supabase.client.from('subjects').select('id, name').in('id', subjectIds)
        : Promise.resolve({ data: [], error: null }),
      teacherIds.length
        ? this.supabase.client.from('teacher_records').select('id, full_name').in('id', teacherIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (timetablesRes.error) throw timetablesRes.error;
    if (slotsRes.error) throw slotsRes.error;
    if (subjectsRes.error) throw subjectsRes.error;
    if (teachersRes.error) throw teachersRes.error;

    const timetableRows = (timetablesRes.data ?? []) as Array<Record<string, unknown>>;
    const preferredTimetableId = this.pickPreferredTimetableId(timetableRows);
    const filteredEntries = preferredTimetableId
      ? entries.filter((row) => this.readString(row['timetable_id']) === preferredTimetableId)
      : entries;

    const slotMap = new Map<string, Record<string, unknown>>();
    ((slotsRes.data ?? []) as Array<Record<string, unknown>>).forEach((row) => slotMap.set(String(row['id'] ?? ''), row));

    const subjectMap = new Map<string, string>();
    ((subjectsRes.data ?? []) as Array<Record<string, unknown>>).forEach((row) => subjectMap.set(String(row['id'] ?? ''), String(row['name'] ?? 'Subject')));

    const teacherMap = new Map<string, string>();
    ((teachersRes.data ?? []) as Array<Record<string, unknown>>).forEach((row) => teacherMap.set(String(row['id'] ?? ''), String(row['full_name'] ?? 'Teacher')));

    const timetableNameMap = new Map<string, string>();
    timetableRows.forEach((row) => timetableNameMap.set(String(row['id'] ?? ''), String(row['name'] ?? 'Timetable')));

    const todayIndex = this.currentDayIndex();
    return filteredEntries
      .map((row) => {
        const slot = slotMap.get(String(row['timetable_slot_id'] ?? '')) ?? {};
        const dayOfWeek = Number(slot['day_of_week'] ?? 0);
        return {
          id: String(row['id'] ?? ''),
          dayOfWeek,
          dayLabel: this.dayLabel(dayOfWeek),
          slotLabel: this.readString(slot['label']) ?? `Slot ${Number(slot['slot_order'] ?? 0) || '—'}`,
          startTime: this.readString(slot['start_time']),
          endTime: this.readString(slot['end_time']),
          subjectName: subjectMap.get(String(row['subject_id'] ?? '')) ?? 'Subject',
          teacherName: teacherMap.get(String(row['teacher_record_id'] ?? '')) ?? 'Teacher to be confirmed',
          room: this.readString(row['room']),
          timetableName: timetableNameMap.get(String(row['timetable_id'] ?? '')) ?? 'Timetable',
          isToday: dayOfWeek === todayIndex,
        } as TimetableEntryView;
      })
      .sort((a, b) => {
        if (a.dayOfWeek !== b.dayOfWeek) return a.dayOfWeek - b.dayOfWeek;
        return this.timeValue(a.startTime) - this.timeValue(b.startTime);
      });
  }

  private pickPreferredTimetableId(rows: Array<Record<string, unknown>>): string | null {
    if (!rows.length) return null;
    const active = rows.find((row) => Boolean(row['is_active']));
    if (active) return this.readString(active['id']);

    const ranked = [...rows].sort((a, b) => {
      const aTime = this.dateValue(a['updated_at']) || this.dateValue(a['created_at']);
      const bTime = this.dateValue(b['updated_at']) || this.dateValue(b['created_at']);
      return bTime - aTime;
    });
    return this.readString(ranked[0]?.['id']);
  }

  private pickNextLesson(items: TimetableEntryView[]): TimetableEntryView | null {
    if (!items.length) return null;
    const today = this.currentDayIndex();
    const nowValue = this.timeValue(this.currentTimeString());

    const upcomingToday = items
      .filter((item) => item.dayOfWeek === today && this.timeValue(item.endTime ?? item.startTime) >= nowValue)
      .sort((a, b) => this.timeValue(a.startTime) - this.timeValue(b.startTime));
    if (upcomingToday.length) return upcomingToday[0];

    const laterThisWeek = items
      .filter((item) => item.dayOfWeek > today)
      .sort((a, b) => (a.dayOfWeek - b.dayOfWeek) || (this.timeValue(a.startTime) - this.timeValue(b.startTime)));
    if (laterThisWeek.length) return laterThisWeek[0];

    return items[0] ?? null;
  }

  private async resolveClassName(classId: string | null): Promise<string | null> {
    if (!classId) return null;
    const { data } = await this.supabase.client
      .from('classes')
      .select('id, name, display_name')
      .eq('id', classId)
      .maybeSingle();

    return this.readString((data as any)?.display_name) ?? this.readString((data as any)?.name);
  }

  private async resolveAcademicYearName(academicYearId: string | null): Promise<string | null> {
    if (!academicYearId) return null;
    const { data } = await this.supabase.client
      .from('academic_years')
      .select('id, name')
      .eq('id', academicYearId)
      .maybeSingle();

    return this.readString((data as any)?.name);
  }

  private currentDayIndex(): number {
    const day = new Date().getDay();
    return day === 0 ? 7 : day;
  }

  private currentTimeString(): string {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}:00`;
  }

  private dayLabel(dayOfWeek: number): string {
    const labels: Record<number, string> = {
      1: 'Monday',
      2: 'Tuesday',
      3: 'Wednesday',
      4: 'Thursday',
      5: 'Friday',
      6: 'Saturday',
      7: 'Sunday',
    };
    return labels[dayOfWeek] ?? 'Day';
  }

  private uniqueValues(values: Array<string | null>): string[] {
    return Array.from(new Set(values.filter((value): value is string => Boolean(value))));
  }

  private readString(value: unknown): string | null {
    const normalized = String(value ?? '').trim();
    return normalized ? normalized : null;
  }

  private toTitleCase(value: string): string {
    return value
      .split(' ')
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
      .join(' ');
  }

  private formatDate(value: string | null | undefined): string | null {
    const normalized = this.readString(value);
    if (!normalized) return null;

    const date = new Date(normalized);
    if (Number.isNaN(date.getTime())) return normalized;

    return date.toLocaleDateString(undefined, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  private timeValue(value: string | null | undefined): number {
    const text = this.readString(value);
    if (!text) return Number.MAX_SAFE_INTEGER;
    const parts = text.split(':').map((item) => Number(item));
    const hours = Number.isFinite(parts[0]) ? parts[0] : 0;
    const minutes = Number.isFinite(parts[1]) ? parts[1] : 0;
    return hours * 60 + minutes;
  }

  private dateValue(value: unknown): number {
    const text = this.readString(value);
    if (!text) return 0;
    const time = new Date(text).getTime();
    return Number.isFinite(time) ? time : 0;
  }
}
