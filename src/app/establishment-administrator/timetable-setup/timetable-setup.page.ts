import { CommonModule, Location } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonicModule, ToastController } from '@ionic/angular';
import { TeachersService } from '../../services/teachers.service';
import { SupabaseService } from '../../services/supabase.service';
import { TeacherRow } from '../../config/teachers.types';

type ViewMode = 'student' | 'teacher';

type TimetableEntryVm = {
  id: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  teacherRecordId: string | null;
  teacherName: string | null;
  dayOfWeek: number;
  dayLabel: string;
  slotOrder: number;
  timeLabel: string;
  timetableName: string;
  room: string | null;
  notes: string | null;
  isDraft: boolean;
};

type ClassGroup = {
  classId: string;
  className: string;
  entries: TimetableEntryVm[];
};

type TeacherGroup = {
  teacherRecordId: string;
  teacherName: string;
  entries: TimetableEntryVm[];
};

@Component({
  selector: 'app-timetable-setup-page',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule],
  templateUrl: './timetable-setup.page.html',
  styleUrls: ['./timetable-setup.page.scss'],
})
export class TimetableSetupPage {
  loading = false;
  savingEntryId: string | null = null;
  viewMode: ViewMode = 'student';
  classFilter = 'all';
  teacherFilter = 'all';

  entries: TimetableEntryVm[] = [];
  teachers: TeacherRow[] = [];
  assignmentKeyToTeacherIds = new Map<string, string[]>();

  constructor(
    private readonly teachersService: TeachersService,
    private readonly supabase: SupabaseService,
    private readonly toastCtrl: ToastController,
    private readonly router: Router,
    private readonly location: Location,
  ) {}

  ionViewWillEnter(): void {
    void this.load();
  }

  get totalSlots(): number {
    return this.filteredEntries.length;
  }

  get draftSlots(): number {
    return this.filteredEntries.filter((entry) => entry.isDraft).length;
  }

  get assignedSlots(): number {
    return this.filteredEntries.filter((entry) => !entry.isDraft).length;
  }

  get classes(): Array<{ id: string; name: string }> {
    const map = new Map<string, string>();
    this.entries.forEach((entry) => {
      if (entry.classId) map.set(entry.classId, entry.className);
    });
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  get filteredEntries(): TimetableEntryVm[] {
    return this.entries.filter((entry) => {
      if (this.classFilter !== 'all' && entry.classId !== this.classFilter) return false;
      if (this.teacherFilter === 'draft') return entry.isDraft;
      if (this.teacherFilter !== 'all') return entry.teacherRecordId === this.teacherFilter;
      return true;
    });
  }

  get studentGroups(): ClassGroup[] {
    const map = new Map<string, TimetableEntryVm[]>();
    for (const entry of this.filteredEntries) {
      if (!map.has(entry.classId)) map.set(entry.classId, []);
      map.get(entry.classId)!.push(entry);
    }
    return Array.from(map.entries())
      .map(([classId, entries]) => ({
        classId,
        className: entries[0]?.className ?? 'Class',
        entries: this.sortEntries(entries),
      }))
      .sort((a, b) => a.className.localeCompare(b.className));
  }

  get teacherGroups(): TeacherGroup[] {
    const assigned = this.filteredEntries.filter((entry) => !!entry.teacherRecordId);
    const map = new Map<string, TimetableEntryVm[]>();
    for (const entry of assigned) {
      const key = String(entry.teacherRecordId ?? '');
      if (!key) continue;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(entry);
    }
    return Array.from(map.entries())
      .map(([teacherRecordId, entries]) => ({
        teacherRecordId,
        teacherName: entries[0]?.teacherName ?? 'Teacher',
        entries: this.sortEntries(entries),
      }))
      .sort((a, b) => a.teacherName.localeCompare(b.teacherName));
  }

  get unassignedEntries(): TimetableEntryVm[] {
    return this.sortEntries(this.filteredEntries.filter((entry) => entry.isDraft));
  }

  async load(): Promise<void> {
    this.loading = true;
    try {
      const [entries, teachers, assignmentsRes] = await Promise.all([
        this.teachersService.listTimetableEntries(),
        this.teachersService.list(),
        this.supabase.client
          .from('teacher_assignments')
          .select('teacher_record_id, class_id, subject_id')
          .eq('establishment_id', localStorage.getItem('rc_establishment_id') ?? ''),
      ]);

      if (assignmentsRes.error) throw assignmentsRes.error;

      this.teachers = teachers
        .filter((teacher) => teacher.id)
        .sort((a, b) => String(a.full_name ?? '').localeCompare(String(b.full_name ?? '')));

      this.assignmentKeyToTeacherIds = this.buildAssignmentMap(
        (assignmentsRes.data ?? []) as Array<Record<string, unknown>>,
      );

      this.entries = entries.map((entry) => ({
        id: entry.timetable_entry_id,
        classId: entry.class_id,
        className: entry.class_name,
        subjectId: entry.subject_id,
        subjectName: entry.subject_name,
        teacherRecordId: entry.teacher_record_id ?? null,
        teacherName: entry.teacher_name ?? null,
        dayOfWeek: Number(entry.day_of_week ?? 0),
        dayLabel: this.dayLabel(Number(entry.day_of_week ?? 0)),
        slotOrder: Number(entry.slot_order ?? 0),
        timeLabel: this.timeLabel(entry.start_time, entry.end_time, entry.label),
        timetableName: entry.timetable_name,
        room: entry.room ?? null,
        notes: entry.notes ?? null,
        isDraft: !entry.teacher_record_id,
      }));
    } catch (error: any) {
      await this.showToast(error?.message ?? 'Failed to load timetable setup.', 'danger');
    } finally {
      this.loading = false;
    }
  }

  eligibleTeachers(entry: TimetableEntryVm): TeacherRow[] {
    const exact = this.assignmentKeyToTeacherIds.get(`${entry.classId}::${entry.subjectId}`) ?? [];
    const wildcard = this.assignmentKeyToTeacherIds.get(`${entry.classId}::*`) ?? [];
    const allowedIds = Array.from(new Set([...exact, ...wildcard, entry.teacherRecordId ?? ''].filter(Boolean)));

    if (!allowedIds.length) {
      return [];
    }

    const allowed = new Set(allowedIds);
    return this.teachers.filter((teacher) => allowed.has(teacher.id));
  }

  hasEligibleTeachers(entry: TimetableEntryVm): boolean {
    return this.eligibleTeachers(entry).length > 0;
  }

  assignmentHint(entry: TimetableEntryVm): string | null {
    if (this.hasEligibleTeachers(entry)) return null;
    return 'No teacher assignment exists yet for this class and subject. Create the teacher assignment first, then assign the timetable slot.';
  }

  private isTeacherEligible(entry: TimetableEntryVm, teacherRecordId: string | null): boolean {
    if (!teacherRecordId) return true;
    return this.eligibleTeachers(entry).some((teacher) => teacher.id === teacherRecordId);
  }

  selectedTeacherValue(entry: TimetableEntryVm): string {
    return entry.teacherRecordId ?? '__draft__';
  }

  async onTeacherChange(entry: TimetableEntryVm, value: string | null | undefined): Promise<void> {
    const nextTeacherId = value && value !== '__draft__' ? value : null;
    if ((entry.teacherRecordId ?? null) === nextTeacherId) return;

    if (!this.isTeacherEligible(entry, nextTeacherId)) {
      await this.showToast(
        'This teacher is not linked to the class/subject assignment yet. Create or fix the teacher assignment first.',
        'danger',
      );
      return;
    }

    this.savingEntryId = entry.id;
    try {
      await this.teachersService.assignTimetableEntry(entry.id, nextTeacherId);
      await this.load();
      await this.showToast(
        nextTeacherId
          ? 'Teacher assigned to timetable slot.'
          : 'Timetable slot kept as draft without teacher.',
        'success',
      );
    } catch (error: any) {
      await this.showToast(error?.message ?? 'Unable to update the timetable slot.', 'danger');
    } finally {
      this.savingEntryId = null;
    }
  }

  async goBack(): Promise<void> {
    if (window.history.length > 1) {
      this.location.back();
      return;
    }
    await this.router.navigateByUrl('/establishment-admin/dashboard');
  }

  trackByEntry = (_: number, item: TimetableEntryVm): string => item.id;
  trackByClass = (_: number, item: ClassGroup): string => item.classId;
  trackByTeacher = (_: number, item: TeacherGroup): string => item.teacherRecordId;

  private buildAssignmentMap(rows: Array<Record<string, unknown>>): Map<string, string[]> {
    const map = new Map<string, string[]>();
    rows.forEach((row) => {
      const teacherId = String(row['teacher_record_id'] ?? '').trim();
      const classId = String(row['class_id'] ?? '').trim();
      const subjectId = String(row['subject_id'] ?? '').trim();
      if (!teacherId || !classId) return;
      const key = `${classId}::${subjectId || '*'}`;
      const list = map.get(key) ?? [];
      if (!list.includes(teacherId)) list.push(teacherId);
      map.set(key, list);
    });
    return map;
  }

  private sortEntries(entries: TimetableEntryVm[]): TimetableEntryVm[] {
    return [...entries].sort((a, b) =>
      a.dayOfWeek - b.dayOfWeek || a.slotOrder - b.slotOrder || a.className.localeCompare(b.className) || a.subjectName.localeCompare(b.subjectName),
    );
  }

  private timeLabel(start: string | null | undefined, end: string | null | undefined, label: string | null | undefined): string {
    const s = String(start ?? '').trim();
    const e = String(end ?? '').trim();
    if (s && e) return `${s} - ${e}`;
    if (s) return s;
    if (String(label ?? '').trim()) return String(label).trim();
    return 'Time not set';
  }

  private dayLabel(dayOfWeek: number): string {
    return ['Not set', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][dayOfWeek] ?? `Day ${dayOfWeek}`;
  }

  private async showToast(message: string, color: 'success' | 'danger'): Promise<void> {
    const toast = await this.toastCtrl.create({
      message,
      color,
      duration: 2500,
      position: 'top',
    });
    await toast.present();
  }
}
