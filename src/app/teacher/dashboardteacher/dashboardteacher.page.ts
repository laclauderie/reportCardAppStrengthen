import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, ToastController } from '@ionic/angular';
import { Router } from '@angular/router';
import { SupabaseService } from '../../services/supabase.service';
import {
  TeacherPortalContext,
  TeacherPortalService,
  TeacherClassLink,
  TeacherTimetableEntry,
  TeacherActivity,
} from '../../services/teacher-portal.service';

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
  tone?: 'primary' | 'success' | 'warning' | 'medium';
};

type FocusNote = {
  title: string;
  message: string;
  tone: 'success' | 'warning' | 'danger' | 'medium';
  icon: string;
};

type WeeklyTimetableDay = {
  label: string;
  shortLabel: string;
  entries: TeacherTimetableEntry[];
};

@Component({
  selector: 'app-dashboardteacher',
  templateUrl: './dashboardteacher.page.html',
  styleUrls: ['./dashboardteacher.page.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule],
})
export class DashboardteacherPage {
  loading = false;
  context: TeacherPortalContext | null = null;
  stats: DashboardStat[] = [];
  classes: TeacherClassLink[] = [];
  timetableToday: TeacherTimetableEntry[] = [];
  weeklyTimetable: WeeklyTimetableDay[] = [];
  recentActivities: TeacherActivity[] = [];
  focusNotes: FocusNote[] = [];
  nextSlot: TeacherTimetableEntry | null = null;

  readonly actions: ActionCard[] = [
    {
      title: 'My classes',
      description: 'Review assigned classes, enrolled students, parent contacts, and subject ownership.',
      icon: 'school-outline',
      route: '/teacher/classes',
      tone: 'primary',
    },
    {
      title: 'Gradebook',
      description: 'Open assessments and enter grades only where the establishment administrator has authorized you.',
      icon: 'book-outline',
      route: '/teacher/gradebook',
      tone: 'success',
    },
    {
      title: 'My timetable',
      description: 'See your weekly timetable by day, class, and subject.',
      icon: 'calendar-outline',
      route: '/teacher/timetable',
      tone: 'medium',
    },
    {
      title: 'Teacher status',
      description: 'Check approval, assignment readiness, and grade-entry access before the report-card cycle.',
      icon: 'shield-checkmark-outline',
      route: '/teacher/pending-approval',
      tone: 'warning',
    },
  ];

  constructor(
    private readonly teacherPortal: TeacherPortalService,
    private readonly supabase: SupabaseService,
    private readonly toastCtrl: ToastController,
    private readonly router: Router,
  ) {}

  ionViewWillEnter(): void {
    void this.loadDashboard();
  }

  async loadDashboard(): Promise<void> {
    this.loading = true;
    try {
      const [context, bundle] = await Promise.all([
        this.teacherPortal.resolveContext(),
        this.teacherPortal.getDashboardBundle(),
      ]);

      const timetable = await this.mergeDraftTimetableSlots(context, bundle.classes, bundle.timetable);

      this.context = context;
      this.classes = bundle.classes;
      this.nextSlot = this.findNextSlot(timetable);
      this.timetableToday = this.filterTodayOrNearest(timetable);
      this.weeklyTimetable = this.buildWeeklyTimetable(timetable);
      this.recentActivities = bundle.recentActivities.slice(0, 6);
      this.stats = this.buildStats(context, bundle.summary, bundle.classes, timetable);
      this.focusNotes = this.buildFocusNotes(context, bundle.classes, timetable);
    } catch (error) {
      console.error('[DashboardteacherPage] loadDashboard failed', error);
      await this.presentToast(this.getMessage(error, 'Failed to load teacher dashboard.'), 'danger');
    } finally {
      this.loading = false;
    }
  }

  async openRoute(route?: string): Promise<void> {
    if (!route) return;
    await this.router.navigateByUrl(route);
  }

  displayStatus(): string {
    return this.toTitleCase(this.context?.teacherStatus ?? 'pending');
  }

  displayEstablishmentName(): string {
    return this.context?.establishmentName ?? 'No establishment linked';
  }

  displayAcademicYear(): string {
    return this.context?.academicYearName ?? 'No current academic year';
  }

  displayPrimaryContact(): string {
    return this.context?.teacherEmail ?? 'No email on file';
  }

  statusTone(): 'success' | 'warning' | 'danger' | 'medium' {
    const status = String(this.context?.teacherStatus ?? '').trim().toLowerCase();
    if (['active', 'approved', 'published'].includes(status)) return 'success';
    if (['inactive', 'archived'].includes(status)) return 'medium';
    if (['suspended', 'blocked'].includes(status)) return 'danger';
    return 'warning';
  }

  nextSlotLabel(): string {
    if (!this.nextSlot) return 'No upcoming timetable slot yet';
    return `${this.dayLabel(this.nextSlot)} • ${this.timeRange(this.nextSlot)}`;
  }

  nextSlotContext(): string {
    if (!this.nextSlot) return 'Ask your establishment administrator to complete your timetable allocation.';
    const room = this.nextSlot.room?.trim() || 'Room not set';
    return `${this.nextSlot.subjectName} • ${this.nextSlot.className} • ${room}`;
  }

  uniqueClassCount(): number {
    return new Set(this.classes.map((item) => item.classId)).size;
  }

  uniqueSubjectCount(): number {
    return new Set(this.classes.map((item) => `${item.classId}:${item.subjectId}`)).size;
  }

  gradeEntryEnabledCount(): number {
    return this.classes.filter((item) => item.canEnterGrades).length;
  }

  blockedGradeEntryCount(): number {
    return this.classes.filter((item) => !item.canEnterGrades).length;
  }

  hasWeeklyTimetable(): boolean {
    return this.weeklyTimetable.some((day) => day.entries.length > 0);
  }

  dayLabel(entry: TeacherTimetableEntry): string {
    return this.dayNames()[entry.dayOfWeek] ?? 'Day';
  }

  shortDayLabel(entry: TeacherTimetableEntry): string {
    return this.shortDayNames()[entry.dayOfWeek] ?? 'Day';
  }

  timeRange(entry: TeacherTimetableEntry): string {
    const parts = [entry.startTime, entry.endTime].filter(Boolean);
    return parts.length ? parts.join(' - ') : entry.label ?? 'Scheduled slot';
  }

  activityWhen(value: string | null | undefined): string {
    const text = String(value ?? '').trim();
    if (!text) return 'No timestamp';
    const date = new Date(text);
    if (Number.isNaN(date.getTime())) return text;
    return date.toLocaleString();
  }

  trackByTitle(_: number, item: ActionCard | FocusNote): string {
    return item.title;
  }

  trackByDay(_: number, item: WeeklyTimetableDay): string {
    return item.label;
  }


private async mergeDraftTimetableSlots(
  context: TeacherPortalContext,
  classes: TeacherClassLink[],
  assignedEntries: TeacherTimetableEntry[],
): Promise<TeacherTimetableEntry[]> {
  const classIds = Array.from(new Set(classes.map((item) => item.classId).filter(Boolean)));
  const subjectIds = Array.from(new Set(classes.map((item) => item.subjectId).filter(Boolean)));
  const allowedPairs = new Set(classes.map((item) => `${item.classId}::${item.subjectId}`));

  if (!context.academicYearId || !classIds.length || !subjectIds.length || !allowedPairs.size) {
    return this.sortTimetable(assignedEntries);
  }

  const { data: entryRows, error: entryError } = await this.supabase.client
    .from('timetable_entries')
    .select('id, timetable_id, timetable_slot_id, class_id, subject_id, teacher_record_id, room, notes')
    .in('class_id', classIds)
    .in('subject_id', subjectIds);

  if (entryError) throw entryError;

  const rawEntries = ((entryRows ?? []) as Array<Record<string, unknown>>).filter((row) => {
    const classId = String(row['class_id'] ?? '').trim();
    const subjectId = String(row['subject_id'] ?? '').trim();
    return classId && subjectId && allowedPairs.has(`${classId}::${subjectId}`);
  });

  if (!rawEntries.length) {
    return this.sortTimetable(assignedEntries);
  }

  const timetableIds = Array.from(new Set(rawEntries.map((row) => String(row['timetable_id'] ?? '').trim()).filter(Boolean)));
  const slotIds = Array.from(new Set(rawEntries.map((row) => String(row['timetable_slot_id'] ?? '').trim()).filter(Boolean)));

  const [timetablesRes, slotsRes] = await Promise.all([
    timetableIds.length
      ? this.supabase.client
          .from('timetables')
          .select('id, name, academic_year_id, is_active, updated_at, created_at')
          .in('id', timetableIds)
          .eq('academic_year_id', context.academicYearId)
      : Promise.resolve({ data: [], error: null as any }),
    slotIds.length
      ? this.supabase.client
          .from('timetable_slots')
          .select('id, day_of_week, slot_order, start_time, end_time, label')
          .in('id', slotIds)
      : Promise.resolve({ data: [], error: null as any }),
  ]);

  if (timetablesRes.error) throw timetablesRes.error;
  if (slotsRes.error) throw slotsRes.error;

  const timetableMap = new Map<string, Record<string, unknown>>();
  ((timetablesRes.data ?? []) as Array<Record<string, unknown>>).forEach((row) => {
    timetableMap.set(String(row['id'] ?? ''), row);
  });

  const slotMap = new Map<string, Record<string, unknown>>();
  ((slotsRes.data ?? []) as Array<Record<string, unknown>>).forEach((row) => {
    slotMap.set(String(row['id'] ?? ''), row);
  });

  const classNameMap = new Map(classes.map((item) => [item.classId, item.className] as const));
  const subjectNameMap = new Map(classes.map((item) => [item.subjectId, item.subjectName] as const));
  const existingIds = new Set(assignedEntries.map((item) => item.timetableEntryId));

  const draftEntries = rawEntries
    .filter((row) => timetableMap.has(String(row['timetable_id'] ?? '')))
    .map((row) => {
      const entryId = String(row['id'] ?? '').trim();
      const slot = slotMap.get(String(row['timetable_slot_id'] ?? '')) ?? {};
      const timetable = timetableMap.get(String(row['timetable_id'] ?? '')) ?? {};
      return {
        timetableEntryId: entryId,
        timetableName: String(timetable['name'] ?? 'Timetable'),
        classId: String(row['class_id'] ?? ''),
        className: classNameMap.get(String(row['class_id'] ?? '')) ?? 'Class',
        subjectId: String(row['subject_id'] ?? ''),
        subjectName: subjectNameMap.get(String(row['subject_id'] ?? '')) ?? 'Subject',
        dayOfWeek: Number(slot['day_of_week'] ?? 0),
        slotOrder: Number(slot['slot_order'] ?? 0),
        startTime: String(slot['start_time'] ?? '').trim() || null,
        endTime: String(slot['end_time'] ?? '').trim() || null,
        label: String(slot['label'] ?? '').trim() || null,
        room: String(row['room'] ?? '').trim() || null,
        notes: String(row['notes'] ?? '').trim() || null,
      } satisfies TeacherTimetableEntry;
    })
    .filter((item) => item.timetableEntryId && !existingIds.has(item.timetableEntryId));

  return this.sortTimetable([...assignedEntries, ...draftEntries]);
}

  private buildStats(
    context: TeacherPortalContext,
    summary: Record<string, unknown>,
    classes: TeacherClassLink[],
    timetable: TeacherTimetableEntry[],
  ): DashboardStat[] {
    const classCount = this.numberValue(summary['classes_count']) ?? this.uniqueCount(classes.map((item) => item.classId));
    const studentCount = this.numberValue(summary['students_count']) ?? 0;
    const assessmentCount = this.numberValue(summary['assessments_count']) ?? 0;
    const timetableCount = this.numberValue(summary['timetable_entries_count']) ?? timetable.length;
    const enabledCount = classes.filter((item) => item.canEnterGrades).length;
    const blockedCount = Math.max(classes.length - enabledCount, 0);

    return [
      {
        label: 'Account status',
        value: this.toTitleCase(context.teacherStatus ?? 'pending'),
        icon: 'shield-checkmark-outline',
        helper: 'Your teacher record must stay active for timetable and report-card work.',
      },
      {
        label: 'Teaching groups',
        value: String(classCount),
        icon: 'school-outline',
        helper: `${this.uniqueCount(classes.map((item) => item.subjectId))} subject assignment(s) mapped in the current academic year.`,
      },
      {
        label: 'Grade-entry access',
        value: `${enabledCount}/${Math.max(classes.length, enabledCount)}`,
        icon: 'create-outline',
        helper: blockedCount > 0
          ? `${blockedCount} assignment(s) still blocked by establishment administration.`
          : 'All current assignments are open for grade entry.',
      },
      {
        label: 'Timetable slots',
        value: String(timetableCount),
        icon: 'time-outline',
        helper: `${studentCount} visible student(s) and ${assessmentCount} visible assessment(s) depend on your current links.`,
      },
    ];
  }

  private buildFocusNotes(
    context: TeacherPortalContext,
    classes: TeacherClassLink[],
    timetable: TeacherTimetableEntry[],
  ): FocusNote[] {
    const notes: FocusNote[] = [];
    const enabledCount = classes.filter((item) => item.canEnterGrades).length;
    const blockedCount = classes.length - enabledCount;
    const status = String(context.teacherStatus ?? '').trim().toLowerCase();

    if (!['active', 'approved', 'published'].includes(status)) {
      notes.push({
        title: 'Account validation still matters',
        message: 'Your teacher record is not fully active yet. Keep an eye on approval and profile linking before the main report-card cycle.',
        tone: 'warning',
        icon: 'alert-circle-outline',
      });
    }

    if (!classes.length) {
      notes.push({
        title: 'No class-subject assignment yet',
        message: 'You need at least one teacher assignment before students, timetable slots, and gradebook data can appear.',
        tone: 'danger',
        icon: 'school-outline',
      });
    }

    if (blockedCount > 0) {
      notes.push({
        title: 'Grade entry is partially blocked',
        message: `${blockedCount} assignment(s) exist, but grade entry is still closed. This usually means the establishment administrator has not opened the grading phase yet.`,
        tone: 'warning',
        icon: 'lock-closed-outline',
      });
    }

    if (!timetable.length) {
      notes.push({
        title: 'Timetable still incomplete',
        message: 'No timetable slot is currently assigned directly to your account yet. Draft timetable slots linked by class-subject assignment can still appear while the establishment administrator completes teacher allocation.',
        tone: 'medium',
        icon: 'calendar-clear-outline',
      });
    }

    if (!notes.length) {
      notes.push({
        title: 'You are operational',
        message: 'Your assignments, timetable, and grade-entry access look ready for normal teaching and report-card work.',
        tone: 'success',
        icon: 'checkmark-circle-outline',
      });
    }

    return notes.slice(0, 3);
  }

  private filterTodayOrNearest(entries: TeacherTimetableEntry[]): TeacherTimetableEntry[] {
    const sorted = this.sortTimetable(entries);
    const currentDay = new Date().getDay();
    const today = sorted.filter((entry) => entry.dayOfWeek === currentDay);

    if (today.length) {
      const currentTime = this.minutesSinceMidnight(new Date());
      const remainingToday = today.filter((entry) => {
        const start = this.minutesFromText(entry.startTime);
        return start === null || start >= currentTime - 10;
      });
      return (remainingToday.length ? remainingToday : today).slice(0, 5);
    }

    const next = this.findNextSlot(entries);
    if (!next) return sorted.slice(0, 5);
    return sorted.filter((entry) => entry.dayOfWeek === next.dayOfWeek).slice(0, 5);
  }

  private buildWeeklyTimetable(entries: TeacherTimetableEntry[]): WeeklyTimetableDay[] {
    const byDay = new Map<number, TeacherTimetableEntry[]>();
    for (const entry of this.sortTimetable(entries)) {
      const list = byDay.get(entry.dayOfWeek) ?? [];
      list.push(entry);
      byDay.set(entry.dayOfWeek, list);
    }

    const order = [1, 2, 3, 4, 5, 6, 0];
    return order.map((day) => ({
      label: this.dayNames()[day] ?? 'Day',
      shortLabel: this.shortDayNames()[day] ?? 'Day',
      entries: byDay.get(day) ?? [],
    }));
  }

  private findNextSlot(entries: TeacherTimetableEntry[]): TeacherTimetableEntry | null {
    const sorted = this.sortTimetable(entries);
    if (!sorted.length) return null;

    const now = new Date();
    const currentDay = now.getDay();
    const currentMinutes = this.minutesSinceMidnight(now);

    const ranked = sorted
      .map((entry) => {
        const entryMinutes = this.minutesFromText(entry.startTime) ?? 0;
        const dayDelta = (entry.dayOfWeek - currentDay + 7) % 7;
        const sameDayPast = dayDelta === 0 && entryMinutes < currentMinutes;
        const offsetDays = sameDayPast ? 7 : dayDelta;
        return {
          entry,
          rank: offsetDays * 24 * 60 + Math.abs(entryMinutes - currentMinutes),
        };
      })
      .sort((a, b) => a.rank - b.rank || this.compareEntries(a.entry, b.entry));

    return ranked[0]?.entry ?? null;
  }

  private sortTimetable(entries: TeacherTimetableEntry[]): TeacherTimetableEntry[] {
    return [...entries].sort((a, b) => this.compareEntries(a, b));
  }

  private compareEntries(a: TeacherTimetableEntry, b: TeacherTimetableEntry): number {
    const aDay = this.daySortIndex(a.dayOfWeek);
    const bDay = this.daySortIndex(b.dayOfWeek);
    if (aDay !== bDay) return aDay - bDay;

    const aOrder = Number.isFinite(a.slotOrder) ? a.slotOrder : Number.MAX_SAFE_INTEGER;
    const bOrder = Number.isFinite(b.slotOrder) ? b.slotOrder : Number.MAX_SAFE_INTEGER;
    if (aOrder !== bOrder) return aOrder - bOrder;

    const aTime = this.minutesFromText(a.startTime) ?? Number.MAX_SAFE_INTEGER;
    const bTime = this.minutesFromText(b.startTime) ?? Number.MAX_SAFE_INTEGER;
    if (aTime !== bTime) return aTime - bTime;

    return `${a.subjectName} ${a.className}`.localeCompare(`${b.subjectName} ${b.className}`);
  }

  private daySortIndex(day: number): number {
    const order = [1, 2, 3, 4, 5, 6, 0];
    const index = order.indexOf(day);
    return index >= 0 ? index : Number.MAX_SAFE_INTEGER;
  }

  private uniqueCount(values: string[]): number {
    return new Set(values.filter(Boolean)).size;
  }

  private numberValue(value: unknown): number | null {
    const parsed = Number(value ?? NaN);
    return Number.isFinite(parsed) ? parsed : null;
  }

  private minutesSinceMidnight(value: Date): number {
    return value.getHours() * 60 + value.getMinutes();
  }

  private minutesFromText(value: string | null | undefined): number | null {
    const text = String(value ?? '').trim();
    const match = text.match(/^(\d{1,2}):(\d{2})/);
    if (!match) return null;
    return Number(match[1]) * 60 + Number(match[2]);
  }

  private getMessage(error: unknown, fallback: string): string {
    const message = typeof error === 'object' && error && 'message' in error
      ? String((error as { message?: unknown }).message ?? '')
      : '';
    return message.trim() || fallback;
  }

  private async presentToast(message: string, color: 'danger' | 'success'): Promise<void> {
    const toast = await this.toastCtrl.create({
      message,
      duration: 2600,
      color,
      position: 'top',
    });
    await toast.present();
  }

  private dayNames(): string[] {
    return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  }

  private shortDayNames(): string[] {
    return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  }

  private toTitleCase(value: string): string {
    return value
      .replace(/_/g, ' ')
      .split(' ')
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
      .join(' ');
  }
}
