import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, ToastController } from '@ionic/angular';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { SupabaseService } from '../../services/supabase.service';
import { EstablishmentsService, EstablishmentRow } from '../../services/establishments.service';
import { ReportCardSelfServiceService, SelfServiceReportCardListItem } from '../../services/report-card-self-service.service';
import type { ParentRow } from '../../config/parents.types';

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

type ChildSummary = {
  studentRecordId: string;
  fullName: string;
  matricule: string | null;
  classId: string | null;
  className: string;
  academicYearName: string;
  reportCardCount: number;
};

type TimetableEntryView = {
  id: string;
  studentName: string;
  dayOfWeek: number;
  dayLabel: string;
  slotLabel: string;
  startTime: string | null;
  endTime: string | null;
  subjectName: string;
  teacherName: string;
  className: string;
  isToday: boolean;
};

@Component({
  selector: 'app-dashboardparent',
  templateUrl: './dashboardparent.page.html',
  styleUrls: ['./dashboardparent.page.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule],
})
export class DashboardparentPage {
  loading = false;
  userName = 'Parent';
  userEmail = '—';
  establishment: EstablishmentRow | null = null;
  membershipCreatedAt: string | null = null;
  record: ParentRow | null = null;
  stats: DashboardStat[] = [];
  children: ChildSummary[] = [];
  reportCards: SelfServiceReportCardListItem[] = [];
  timetablePreview: TimetableEntryView[] = [];

  readonly actions: ActionCard[] = [
    {
      title: 'View child report cards',
      description: 'Open the published report cards available for the children linked to your account.',
      icon: 'documents-outline',
      route: '/parent/report-cards',
      emphasis: 'primary',
    },
    {
      title: 'Refresh dashboard',
      description: 'Reload linked children, class information, timetable visibility, and published results.',
      icon: 'refresh-outline',
      route: '/parent/dashboard',
      emphasis: 'secondary',
    },
    {
      title: 'Pending approval',
      description: 'Open this page only if the parent account is still waiting for activation.',
      icon: 'hourglass-outline',
      route: '/parent/pending-approval',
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
      this.reportCards = establishmentId
        ? await this.reportCardsService.listCurrentParentReportCards(establishmentId)
        : [];
      this.children = this.record ? await this.loadChildren(this.record.id) : [];
      this.timetablePreview = await this.loadChildrenTimetablePreview(this.children);
      this.stats = this.buildStats();
    } catch (error: any) {
      console.error('[DashboardparentPage] loadDashboard failed', error);
      const toast = await this.toastCtrl.create({
        message: error?.message ?? 'Failed to load Parent dashboard',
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
    return this.readString((this.record as any)?.email)
      ?? this.readString((this.record as any)?.phone)
      ?? this.readString((this.record as any)?.whatsapp_number)
      ?? 'Not set';
  }

  displaySecondaryDetail(): string {
    return this.readString((this.record as any)?.occupation)
      ?? this.readString((this.record as any)?.address)
      ?? 'No parent-specific detail yet';
  }

  linkedChildrenLabel(): string {
    const total = this.children.length;
    return total === 1 ? '1 linked child' : `${total} linked children`;
  }

  publishedReportCardsLabel(): string {
    const total = this.reportCards.length;
    return total === 1 ? '1 published report card' : `${total} published report cards`;
  }

  todayLessonCount(): number {
    return this.timetablePreview.filter((item) => item.isToday).length;
  }

  todayLessonLabel(): string {
    const total = this.todayLessonCount();
    return total === 1 ? '1 lesson today' : `${total} lessons today`;
  }

  latestReportCards(): SelfServiceReportCardListItem[] {
    return this.reportCards.slice(0, 3);
  }

  todayTimetable(): TimetableEntryView[] {
    return this.timetablePreview.filter((item) => item.isToday).slice(0, 6);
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

  trackByChild(_: number, item: ChildSummary): string {
    return item.studentRecordId;
  }

  trackByTimetable(_: number, item: TimetableEntryView): string {
    return item.id;
  }

  trackByReportCard(_: number, item: SelfServiceReportCardListItem): string {
    return item.reportCardId;
  }

  private buildStats(): DashboardStat[] {
    const coveredClasses = new Set(this.children.map((item) => item.className).filter((value) => value && value !== 'Class not assigned yet')).size;
    return [
      {
        label: 'Account status',
        value: this.displayStatus(),
        icon: 'shield-checkmark-outline',
        helper: this.record ? 'Your parent record is linked to this login.' : 'Your parent record is not linked yet.',
      },
      {
        label: 'Linked children',
        value: this.linkedChildrenLabel(),
        icon: 'people-outline',
        helper: coveredClasses ? `${coveredClasses} class groups are represented.` : 'No child-to-class assignment is visible yet.',
      },
      {
        label: 'Published report cards',
        value: this.publishedReportCardsLabel(),
        icon: 'document-text-outline',
        helper: this.reportCards.length ? 'Only published report cards are visible from the parent portal.' : 'No published child report card is available yet.',
      },
      {
        label: 'Today schedule',
        value: this.todayLessonLabel(),
        icon: 'time-outline',
        helper: this.timetablePreview.length ? 'Based on the active class timetables of linked children.' : 'No student timetable is visible yet.',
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
    return profileName ?? email ?? 'Parent';
  }

  private async resolveMembership(userId: string): Promise<MembershipRow | null> {
    const { data, error } = await this.supabase.client
      .from('memberships')
      .select('establishment_id, created_at')
      .eq('user_id', userId)
      .eq('role', 'Parent')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    return (data as MembershipRow | null) ?? null;
  }

  private async loadRoleRecord(userId: string, establishmentId: string | null): Promise<ParentRow | null> {
    let query = this.supabase.client
      .from('parent_records')
      .select('*')
      .eq('user_id', userId);

    if (establishmentId) query = query.eq('establishment_id', establishmentId);

    const { data, error } = await query.order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (error) throw error;
    return (data as ParentRow | null) ?? null;
  }

  private async loadChildren(parentRecordId: string): Promise<ChildSummary[]> {
    const { data: links, error: linksError } = await this.supabase.client
      .from('parent_student_links')
      .select('student_record_id')
      .eq('parent_record_id', parentRecordId);

    if (linksError) throw linksError;

    const studentIds = this.uniqueValues(((links ?? []) as Array<Record<string, unknown>>).map((row) => this.readString(row['student_record_id'])));
    if (!studentIds.length) return [];

    const [studentsRes, enrollmentsRes] = await Promise.all([
      this.supabase.client.from('student_records').select('id, full_name, matricule').in('id', studentIds),
      this.supabase.client
        .from('student_enrollments')
        .select('id, student_record_id, class_id, academic_year_id, updated_at, created_at')
        .in('student_record_id', studentIds)
        .order('updated_at', { ascending: false })
        .order('created_at', { ascending: false }),
    ]);

    if (studentsRes.error) throw studentsRes.error;
    if (enrollmentsRes.error) throw enrollmentsRes.error;

    const studentRows = (studentsRes.data ?? []) as Array<Record<string, unknown>>;
    const studentMap = new Map<string, Record<string, unknown>>();
    studentRows.forEach((row) => studentMap.set(String(row['id'] ?? ''), row));

    const latestEnrollmentMap = new Map<string, Record<string, unknown>>();
    ((enrollmentsRes.data ?? []) as Array<Record<string, unknown>>).forEach((row) => {
      const studentId = String(row['student_record_id'] ?? '');
      if (!studentId || latestEnrollmentMap.has(studentId)) return;
      latestEnrollmentMap.set(studentId, row);
    });

    const classIds = this.uniqueValues(Array.from(latestEnrollmentMap.values()).map((row) => this.readString(row['class_id'])));
    const academicYearIds = this.uniqueValues(Array.from(latestEnrollmentMap.values()).map((row) => this.readString(row['academic_year_id'])));

    const [classesRes, yearsRes] = await Promise.all([
      classIds.length
        ? this.supabase.client.from('classes').select('id, name, display_name').in('id', classIds)
        : Promise.resolve({ data: [], error: null }),
      academicYearIds.length
        ? this.supabase.client.from('academic_years').select('id, name').in('id', academicYearIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (classesRes.error) throw classesRes.error;
    if (yearsRes.error) throw yearsRes.error;

    const classMap = new Map<string, string>();
    ((classesRes.data ?? []) as Array<Record<string, unknown>>).forEach((row) => {
      classMap.set(String(row['id'] ?? ''), String(row['display_name'] ?? row['name'] ?? 'Class'));
    });

    const yearMap = new Map<string, string>();
    ((yearsRes.data ?? []) as Array<Record<string, unknown>>).forEach((row) => {
      yearMap.set(String(row['id'] ?? ''), String(row['name'] ?? 'Academic year'));
    });

    const reportCardCountMap = new Map<string, number>();
    this.reportCards.forEach((item) => {
      const key = item.studentName.trim().toLowerCase();
      reportCardCountMap.set(key, (reportCardCountMap.get(key) ?? 0) + 1);
    });

    return studentIds.map((studentId) => {
      const student = studentMap.get(studentId) ?? {};
      const enrollment = latestEnrollmentMap.get(studentId) ?? {};
      const studentName = String(student['full_name'] ?? 'Student');
      return {
        studentRecordId: studentId,
        fullName: studentName,
        matricule: this.readString(student['matricule']),
        classId: this.readString(enrollment['class_id']),
        className: classMap.get(String(enrollment['class_id'] ?? '')) ?? 'Class not assigned yet',
        academicYearName: yearMap.get(String(enrollment['academic_year_id'] ?? '')) ?? 'Academic year not linked yet',
        reportCardCount: reportCardCountMap.get(studentName.trim().toLowerCase()) ?? 0,
      };
    });
  }

  private async loadChildrenTimetablePreview(children: ChildSummary[]): Promise<TimetableEntryView[]> {
    const classIds = this.uniqueValues(children.map((item) => item.classId));
    const academicYearNames = this.uniqueValues(children.map((item) => item.academicYearName));
    if (!classIds.length) return [];

    const { data: entryRows, error: entryError } = await this.supabase.client
      .from('timetable_entries')
      .select('id, timetable_id, timetable_slot_id, class_id, subject_id, teacher_record_id, is_published')
      .in('class_id', classIds);

    if (entryError) throw entryError;

    const rows = (entryRows ?? []) as Array<Record<string, unknown>>;
    if (!rows.length) return [];

    const timetableIds = this.uniqueValues(rows.map((row) => this.readString(row['timetable_id'])));
    const slotIds = this.uniqueValues(rows.map((row) => this.readString(row['timetable_slot_id'])));
    const subjectIds = this.uniqueValues(rows.map((row) => this.readString(row['subject_id'])));
    const teacherIds = this.uniqueValues(rows.map((row) => this.readString(row['teacher_record_id'])));

    const [timetablesRes, slotsRes, subjectsRes, teachersRes] = await Promise.all([
      timetableIds.length
        ? this.supabase.client.from('timetables').select('id, is_active, status, academic_year_id, academic_years(name)').in('id', timetableIds)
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

    const publishedOrActiveTimetableIds = new Set(
      ((timetablesRes.data ?? []) as Array<Record<string, unknown>>)
        .filter((row) => {
          const year = Array.isArray(row['academic_years']) ? row['academic_years'][0] : row['academic_years'];
          const yearName = this.readString((year as Record<string, unknown> | null | undefined)?.['name']);
          const matchesYear = !academicYearNames.length || !yearName || academicYearNames.includes(yearName);
          return matchesYear && (Boolean(row['is_active']) || String(row['status'] ?? '').toLowerCase() === 'published');
        })
        .map((row) => String(row['id'] ?? ''))
    );

    const filteredRows = publishedOrActiveTimetableIds.size
      ? rows.filter((row) => {
          const timetableId = String(row['timetable_id'] ?? '');
          return publishedOrActiveTimetableIds.has(timetableId)
            && (Boolean(row['is_published']) || timetableId.length > 0);
        })
      : rows.filter((row) => Boolean(row['is_published']));

    const slotMap = new Map<string, Record<string, unknown>>();
    ((slotsRes.data ?? []) as Array<Record<string, unknown>>).forEach((row) => slotMap.set(String(row['id'] ?? ''), row));

    const subjectMap = new Map<string, string>();
    ((subjectsRes.data ?? []) as Array<Record<string, unknown>>).forEach((row) => subjectMap.set(String(row['id'] ?? ''), String(row['name'] ?? 'Subject')));

    const teacherMap = new Map<string, string>();
    ((teachersRes.data ?? []) as Array<Record<string, unknown>>).forEach((row) => teacherMap.set(String(row['id'] ?? ''), String(row['full_name'] ?? 'Teacher')));

    const childrenByClassId = new Map<string, ChildSummary[]>();
    children.forEach((item) => {
      if (!item.classId) return;
      const list = childrenByClassId.get(item.classId) ?? [];
      list.push(item);
      childrenByClassId.set(item.classId, list);
    });

    const todayIndex = this.currentDayIndex();
    const timetableEntries = filteredRows.reduce<TimetableEntryView[]>((entries, row: Record<string, unknown>) => {
      const classId = String(row['class_id'] ?? '');
      const slot = slotMap.get(String(row['timetable_slot_id'] ?? '')) ?? {};
      const linkedChildren = childrenByClassId.get(classId) ?? [];
      const dayOfWeek = Number(slot['day_of_week'] ?? 0);

      if (!linkedChildren.length) {
        entries.push({
          id: String(row['id'] ?? ''),
          studentName: 'Child',
          dayOfWeek,
          dayLabel: this.dayLabel(dayOfWeek),
          slotLabel: this.readString(slot['label']) ?? `Slot ${Number(slot['slot_order'] ?? 0) || '—'}`,
          startTime: this.readString(slot['start_time']),
          endTime: this.readString(slot['end_time']),
          subjectName: subjectMap.get(String(row['subject_id'] ?? '')) ?? 'Subject',
          teacherName: teacherMap.get(String(row['teacher_record_id'] ?? '')) ?? 'Teacher to be confirmed',
          className: 'Class',
          isToday: dayOfWeek === todayIndex,
        });
        return entries;
      }

      linkedChildren.forEach((child: ChildSummary) => {
        entries.push({
          id: `${String(row['id'] ?? '')}::${child.studentRecordId}`,
          studentName: child.fullName ?? 'Child',
          dayOfWeek,
          dayLabel: this.dayLabel(dayOfWeek),
          slotLabel: this.readString(slot['label']) ?? `Slot ${Number(slot['slot_order'] ?? 0) || '—'}`,
          startTime: this.readString(slot['start_time']),
          endTime: this.readString(slot['end_time']),
          subjectName: subjectMap.get(String(row['subject_id'] ?? '')) ?? 'Subject',
          teacherName: teacherMap.get(String(row['teacher_record_id'] ?? '')) ?? 'Teacher to be confirmed',
          className: child.className ?? 'Class',
          isToday: dayOfWeek === todayIndex,
        });
      });

      return entries;
    }, []);

    return timetableEntries.sort((a: TimetableEntryView, b: TimetableEntryView) => (a.studentName.localeCompare(b.studentName)) || (a.dayOfWeek - b.dayOfWeek) || (this.timeValue(a.startTime) - this.timeValue(b.startTime)));
  }

  private currentDayIndex(): number {
    const day = new Date().getDay();
    return day === 0 ? 7 : day;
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
}
