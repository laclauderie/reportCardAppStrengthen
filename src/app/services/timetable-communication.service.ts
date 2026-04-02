
import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { SupabaseFunctionsService } from './supabase-functions.service';

export type TimetableAudience = 'teacher' | 'student' | 'parent';
export type TimetableScope = 'class' | 'teacher';

export type TimetableEntryShareRow = {
  timetable_entry_id: string;
  timetable_id: string;
  timetable_name: string;
  timetable_status: string | null;
  class_id: string;
  class_name: string;
  subject_id: string;
  subject_name: string;
  teacher_record_id: string | null;
  teacher_name: string | null;
  day_of_week: number;
  slot_order: number;
  start_time: string | null;
  end_time: string | null;
  label: string | null;
  room: string | null;
  notes: string | null;
};

export type TimetableRecipient = {
  id: string;
  full_name: string;
  email: string;
  role: TimetableAudience;
  metadata?: Record<string, unknown>;
};

export type TimetableDispatchResult = {
  mode: 'mailto' | 'clipboard';
  recipientCount: number;
  message: string;
  subject: string;
};

export type TimetableQueueResponse = {
  ok: boolean;
  scope: TimetableScope;
  queuedTotal: number;
  teachersQueued: number;
  studentsQueued: number;
  parentsQueued: number;
  kickoffProcessed: number;
  kickoffSent: number;
  kickoffFailed: number;
  message: string;
};

type RawQueueResponse = {
  ok?: boolean;
  scope?: string;
  teachers_queued?: number;
  students_queued?: number;
  parents_queued?: number;
  queued_total?: number;
  message?: string;
};

type RawProcessResponse = {
  ok?: boolean;
  processed?: number;
  sent?: number;
  failed?: number;
};

@Injectable({
  providedIn: 'root',
})
export class TimetableCommunicationService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly functions: SupabaseFunctionsService,
  ) {}

  private resolveEstablishmentId(establishmentId?: string): string {
    const value = String(establishmentId ?? localStorage.getItem('rc_establishment_id') ?? '').trim();
    if (!value) throw new Error('No establishment selected.');
    return value;
  }

  private cleanString(value: unknown): string | null {
    const text = String(value ?? '').trim();
    return text ? text : null;
  }

  private normalizeEmail(value: unknown): string | null {
    const cleaned = String(value ?? '').trim().toLowerCase();
    if (!cleaned) return null;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned) ? cleaned : null;
  }

  private uniqueByEmail<T extends { email: string }>(items: T[]): T[] {
    const seen = new Set<string>();
    return items.filter((item) => {
      const key = item.email.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  private formatTime(value: string | null | undefined): string {
    const text = String(value ?? '').trim();
    return text ? text.slice(0, 5) : '--:--';
  }

  private dayLabel(dayOfWeek: number): string {
    return ['N/A', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][dayOfWeek] ?? `Day ${dayOfWeek}`;
  }

  private compareEntries(a: TimetableEntryShareRow, b: TimetableEntryShareRow): number {
    return a.day_of_week - b.day_of_week
      || a.slot_order - b.slot_order
      || this.formatTime(a.start_time).localeCompare(this.formatTime(b.start_time))
      || a.class_name.localeCompare(b.class_name)
      || a.subject_name.localeCompare(b.subject_name);
  }

  private pickPreferredTimetableId(rows: Array<Record<string, unknown>>): string | null {
    const candidates = rows
      .map((row) => ({
        id: String(row['timetable_id'] ?? ''),
        is_active: Boolean(row['timetable_is_active'] ?? false),
        status: String(row['timetable_status'] ?? '').trim().toLowerCase(),
        updated_at: String(row['timetable_updated_at'] ?? row['timetable_created_at'] ?? ''),
      }))
      .filter((item) => item.id);

    if (!candidates.length) return null;

    candidates.sort((a, b) => {
      const activeDelta = Number(b.is_active) - Number(a.is_active);
      if (activeDelta !== 0) return activeDelta;
      const statusScore = (value: string): number => value === 'published' ? 3 : value === 'draft' ? 2 : value === 'archived' ? 1 : 0;
      const statusDelta = statusScore(b.status) - statusScore(a.status);
      if (statusDelta !== 0) return statusDelta;
      return b.updated_at.localeCompare(a.updated_at);
    });

    return candidates[0]?.id ?? null;
  }

  private mapRowsToEntries(rows: Array<Record<string, unknown>>): TimetableEntryShareRow[] {
    return rows.map((row) => ({
      timetable_entry_id: String(row['id'] ?? ''),
      timetable_id: String(row['timetable_id'] ?? ''),
      timetable_name: String(row['timetable_name'] ?? 'Timetable'),
      timetable_status: this.cleanString(row['timetable_status']),
      class_id: String(row['class_id'] ?? ''),
      class_name: String(row['class_name'] ?? 'Class'),
      subject_id: String(row['subject_id'] ?? ''),
      subject_name: String(row['subject_name'] ?? 'Subject'),
      teacher_record_id: this.cleanString(row['teacher_record_id']),
      teacher_name: this.cleanString(row['teacher_name']) ?? 'Teacher TBD',
      day_of_week: Number(row['day_of_week'] ?? 0),
      slot_order: Number(row['slot_order'] ?? 0),
      start_time: this.cleanString(row['start_time']),
      end_time: this.cleanString(row['end_time']),
      label: this.cleanString(row['slot_label']),
      room: this.cleanString(row['room']),
      notes: this.cleanString(row['notes']),
    })).sort((a, b) => this.compareEntries(a, b));
  }

  private async fetchTimetableRows(params: { classId?: string; teacherRecordId?: string; establishmentId?: string }): Promise<Array<Record<string, unknown>>> {
    const estId = this.resolveEstablishmentId(params.establishmentId);
    let query = this.supabase.client
      .from('timetable_entries')
      .select('id, timetable_id, class_id, subject_id, teacher_record_id, timetable_slot_id, room, notes')
      .eq('establishment_id', estId);

    if (params.classId) query = query.eq('class_id', params.classId);
    if (params.teacherRecordId) query = query.eq('teacher_record_id', params.teacherRecordId);

    const { data: entries, error } = await query;
    if (error) throw error;

    const entryRows = (entries ?? []) as Array<Record<string, unknown>>;
    if (!entryRows.length) return [];

    const timetableIds = Array.from(new Set(entryRows.map((row) => String(row['timetable_id'] ?? '')).filter(Boolean)));
    const slotIds = Array.from(new Set(entryRows.map((row) => String(row['timetable_slot_id'] ?? '')).filter(Boolean)));
    const subjectIds = Array.from(new Set(entryRows.map((row) => String(row['subject_id'] ?? '')).filter(Boolean)));
    const classIds = Array.from(new Set(entryRows.map((row) => String(row['class_id'] ?? '')).filter(Boolean)));
    const teacherIds = Array.from(new Set(entryRows.map((row) => String(row['teacher_record_id'] ?? '')).filter(Boolean)));

    const timetableMap = new Map<string, Record<string, unknown>>();
    if (timetableIds.length) {
      const { data, error: timetableError } = await this.supabase.client
        .from('timetables')
        .select('id, name, status, is_active, created_at, updated_at')
        .in('id', timetableIds);
      if (timetableError) throw timetableError;
      ((data ?? []) as Array<Record<string, unknown>>).forEach((item) => timetableMap.set(String(item['id'] ?? ''), item));
    }

    const slotMap = new Map<string, Record<string, unknown>>();
    if (slotIds.length) {
      const { data, error: slotError } = await this.supabase.client
        .from('timetable_slots')
        .select('id, day_of_week, slot_order, start_time, end_time, label')
        .in('id', slotIds);
      if (slotError) throw slotError;
      ((data ?? []) as Array<Record<string, unknown>>).forEach((item) => slotMap.set(String(item['id'] ?? ''), item));
    }

    const subjectMap = new Map<string, Record<string, unknown>>();
    if (subjectIds.length) {
      const { data, error: subjectError } = await this.supabase.client
        .from('subjects')
        .select('id, name')
        .in('id', subjectIds);
      if (subjectError) throw subjectError;
      ((data ?? []) as Array<Record<string, unknown>>).forEach((item) => subjectMap.set(String(item['id'] ?? ''), item));
    }

    const classMap = new Map<string, Record<string, unknown>>();
    if (classIds.length) {
      const { data, error: classError } = await this.supabase.client
        .from('classes')
        .select('id, name, display_name')
        .in('id', classIds);
      if (classError) throw classError;
      ((data ?? []) as Array<Record<string, unknown>>).forEach((item) => classMap.set(String(item['id'] ?? ''), item));
    }

    const teacherMap = new Map<string, Record<string, unknown>>();
    if (teacherIds.length) {
      const { data, error: teacherError } = await this.supabase.client
        .from('teacher_records')
        .select('id, full_name')
        .in('id', teacherIds);
      if (teacherError) throw teacherError;
      ((data ?? []) as Array<Record<string, unknown>>).forEach((item) => teacherMap.set(String(item['id'] ?? ''), item));
    }

    return entryRows.map((row) => {
      const timetable = timetableMap.get(String(row['timetable_id'] ?? '')) ?? {};
      const slot = slotMap.get(String(row['timetable_slot_id'] ?? '')) ?? {};
      const subject = subjectMap.get(String(row['subject_id'] ?? '')) ?? {};
      const klass = classMap.get(String(row['class_id'] ?? '')) ?? {};
      const teacher = teacherMap.get(String(row['teacher_record_id'] ?? '')) ?? {};
      return {
        ...row,
        timetable_name: String(timetable['name'] ?? 'Timetable'),
        timetable_status: timetable['status'] ?? null,
        timetable_is_active: Boolean(timetable['is_active'] ?? false),
        timetable_created_at: timetable['created_at'] ?? null,
        timetable_updated_at: timetable['updated_at'] ?? null,
        day_of_week: Number(slot['day_of_week'] ?? 0),
        slot_order: Number(slot['slot_order'] ?? 0),
        start_time: slot['start_time'] ?? null,
        end_time: slot['end_time'] ?? null,
        slot_label: slot['label'] ?? null,
        class_name: String(klass['display_name'] ?? klass['name'] ?? 'Class'),
        subject_name: String(subject['name'] ?? 'Subject'),
        teacher_name: String(teacher['full_name'] ?? 'Teacher TBD'),
      };
    });
  }

  async getClassTimetable(classId: string, establishmentId?: string): Promise<TimetableEntryShareRow[]> {
    const rows = await this.fetchTimetableRows({ classId, establishmentId });
    if (!rows.length) return [];
    const preferredTimetableId = this.pickPreferredTimetableId(rows);
    const filtered = preferredTimetableId ? rows.filter((row) => String(row['timetable_id'] ?? '') === preferredTimetableId) : rows;
    return this.mapRowsToEntries(filtered);
  }

  async getTeacherTimetable(teacherRecordId: string, establishmentId?: string): Promise<TimetableEntryShareRow[]> {
    const rows = await this.fetchTimetableRows({ teacherRecordId, establishmentId });
    if (!rows.length) return [];
    const preferredTimetableId = this.pickPreferredTimetableId(rows);
    const filtered = preferredTimetableId ? rows.filter((row) => String(row['timetable_id'] ?? '') === preferredTimetableId) : rows;
    return this.mapRowsToEntries(filtered);
  }

  async getClassRecipients(classId: string, role: TimetableAudience, establishmentId?: string): Promise<TimetableRecipient[]> {
    const estId = this.resolveEstablishmentId(establishmentId);

    if (role === 'teacher') {
      const teacherIds = new Set<string>();

      const { data: assignmentRows, error: assignmentError } = await this.supabase.client
        .from('teacher_assignments')
        .select('teacher_record_id')
        .eq('establishment_id', estId)
        .eq('class_id', classId);
      if (assignmentError) throw assignmentError;
      ((assignmentRows ?? []) as Array<Record<string, unknown>>).forEach((row) => {
        const id = String(row['teacher_record_id'] ?? '').trim();
        if (id) teacherIds.add(id);
      });

      const { data: classRows, error: classError } = await this.supabase.client
        .from('classes')
        .select('class_master_teacher_record_id')
        .eq('establishment_id', estId)
        .eq('id', classId)
        .maybeSingle();
      if (classError) throw classError;
      const classMasterId = String((classRows as Record<string, unknown> | null)?.['class_master_teacher_record_id'] ?? '').trim();
      if (classMasterId) teacherIds.add(classMasterId);

      if (!teacherIds.size) return [];
      const { data: teachers, error: teacherError } = await this.supabase.client
        .from('teacher_records')
        .select('id, full_name, email')
        .in('id', Array.from(teacherIds));
      if (teacherError) throw teacherError;

      return this.uniqueByEmail(
        ((teachers ?? []) as Array<Record<string, unknown>>)
          .map((row) => ({
            id: String(row['id'] ?? ''),
            full_name: String(row['full_name'] ?? 'Teacher'),
            email: this.normalizeEmail(row['email']) ?? '',
            role,
          }))
          .filter((item) => !!item.email)
      );
    }

    const { data: enrollmentRows, error: enrollmentError } = await this.supabase.client
      .from('student_enrollments')
      .select('student_record_id, status')
      .eq('establishment_id', estId)
      .eq('class_id', classId);
    if (enrollmentError) throw enrollmentError;

    const activeStudentIds = ((enrollmentRows ?? []) as Array<Record<string, unknown>>)
      .filter((row) => String(row['status'] ?? 'active').toLowerCase() !== 'withdrawn')
      .map((row) => String(row['student_record_id'] ?? '').trim())
      .filter(Boolean);

    if (!activeStudentIds.length) return [];

    if (role === 'student') {
      const { data: students, error: studentError } = await this.supabase.client
        .from('student_records')
        .select('id, full_name, email')
        .in('id', activeStudentIds);
      if (studentError) throw studentError;

      return this.uniqueByEmail(
        ((students ?? []) as Array<Record<string, unknown>>)
          .map((row) => ({
            id: String(row['id'] ?? ''),
            full_name: String(row['full_name'] ?? 'Student'),
            email: this.normalizeEmail(row['email']) ?? '',
            role,
          }))
          .filter((item) => !!item.email)
      );
    }

    const { data: links, error: linkError } = await this.supabase.client
      .from('parent_student_links')
      .select('parent_record_id, student_record_id, relationship_type')
      .eq('establishment_id', estId)
      .in('student_record_id', activeStudentIds);
    if (linkError) throw linkError;

    const parentIds = Array.from(new Set(((links ?? []) as Array<Record<string, unknown>>)
      .map((row) => String(row['parent_record_id'] ?? '').trim())
      .filter(Boolean)));

    if (!parentIds.length) return [];

    const { data: parents, error: parentError } = await this.supabase.client
      .from('parent_records')
      .select('id, full_name, email')
      .in('id', parentIds);
    if (parentError) throw parentError;

    const relationshipMap = new Map<string, string>();
    ((links ?? []) as Array<Record<string, unknown>>).forEach((row) => {
      const parentId = String(row['parent_record_id'] ?? '').trim();
      if (!parentId || relationshipMap.has(parentId)) return;
      relationshipMap.set(parentId, String(row['relationship_type'] ?? 'parent'));
    });

    return this.uniqueByEmail(
      ((parents ?? []) as Array<Record<string, unknown>>)
        .map((row) => ({
          id: String(row['id'] ?? ''),
          full_name: String(row['full_name'] ?? 'Parent'),
          email: this.normalizeEmail(row['email']) ?? '',
          role,
          metadata: { relationship_type: relationshipMap.get(String(row['id'] ?? '')) ?? 'parent' },
        }))
        .filter((item) => !!item.email)
    );
  }

  buildTimetableText(params: {
    audience: TimetableAudience;
    title: string;
    entries: TimetableEntryShareRow[];
    generatedAt?: Date;
  }): string {
    const generatedAt = params.generatedAt ?? new Date();
    const lines: string[] = [];
    const timetableName = params.entries[0]?.timetable_name ?? 'Timetable';
    const audienceLabel = params.audience === 'teacher'
      ? 'teacher'
      : params.audience === 'student'
        ? 'students'
        : 'parents';

    lines.push(`Hello,`);
    lines.push('');
    lines.push(`Please find below the current timetable for ${params.title}.`);
    lines.push(`Audience: ${audienceLabel}`);
    lines.push(`Timetable: ${timetableName}`);
    lines.push(`Generated on: ${generatedAt.toLocaleString()}`);
    lines.push('');

    if (!params.entries.length) {
      lines.push('No timetable slot is available yet for this selection.');
      return lines.join('\n');
    }

    let currentDay = -1;
    params.entries.forEach((entry) => {
      if (entry.day_of_week !== currentDay) {
        if (currentDay !== -1) lines.push('');
        currentDay = entry.day_of_week;
        lines.push(this.dayLabel(entry.day_of_week));
        lines.push('-'.repeat(this.dayLabel(entry.day_of_week).length));
      }

      const timeLabel = `${this.formatTime(entry.start_time)} - ${this.formatTime(entry.end_time)}`;
      const teacherLabel = entry.teacher_name ?? 'Teacher TBD';
      const roomLabel = entry.room ? ` · Room ${entry.room}` : '';
      const noteLabel = entry.notes ? ` · Note: ${entry.notes}` : '';
      lines.push(`${timeLabel} | ${entry.subject_name} | ${entry.class_name} | ${teacherLabel}${roomLabel}${noteLabel}`);
    });

    lines.push('');
    lines.push('Generated from the report card platform.');
    return lines.join('\n');
  }

  async copyText(text: string): Promise<void> {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
    throw new Error('Clipboard is not available on this device.');
  }

  downloadTextFile(filename: string, text: string): void {
    if (typeof document === 'undefined') {
      throw new Error('Download is not available on this device.');
    }
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async shareText(title: string, text: string): Promise<boolean> {
    if (typeof navigator !== 'undefined' && typeof (navigator as Navigator & { share?: (payload: ShareData) => Promise<void> }).share === 'function') {
      await (navigator as Navigator & { share: (payload: ShareData) => Promise<void> }).share({ title, text });
      return true;
    }
    return false;
  }

  private buildMailtoUrl(params: { recipients: string[]; subject: string; body: string }): string | null {
    const recipients = params.recipients.join(',');
    const url = `mailto:?bcc=${encodeURIComponent(recipients)}&subject=${encodeURIComponent(params.subject)}&body=${encodeURIComponent(params.body)}`;
    return url.length <= 1800 ? url : null;
  }

  async openEmailDraft(params: { recipients: string[]; subject: string; body: string }): Promise<TimetableDispatchResult> {
    const validRecipients = Array.from(new Set(params.recipients.map((item) => this.normalizeEmail(item)).filter((item): item is string => !!item)));
    if (!validRecipients.length) {
      throw new Error('No recipient email is available for this action.');
    }

    const mailtoUrl = this.buildMailtoUrl({ recipients: validRecipients, subject: params.subject, body: params.body });
    if (mailtoUrl && typeof window !== 'undefined') {
      window.location.href = mailtoUrl;
      return {
        mode: 'mailto',
        recipientCount: validRecipients.length,
        message: `Email draft opened for ${validRecipients.length} recipient(s).`,
        subject: params.subject,
      };
    }

    const fallback = [
      `Recipients (BCC): ${validRecipients.join(', ')}`,
      `Subject: ${params.subject}`,
      '',
      params.body,
    ].join('\n');

    await this.copyText(fallback);
    return {
      mode: 'clipboard',
      recipientCount: validRecipients.length,
      message: 'Recipient list and email body were copied to the clipboard because the device could not open one email draft for the full list.',
      subject: params.subject,
    };
  }

  sanitizeFileName(value: string): string {
    const cleaned = String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return cleaned || 'timetable';
  }

  private async queueScope(payload: Record<string, unknown>): Promise<TimetableQueueResponse> {
    const queueData = await this.functions.invoke<RawQueueResponse>('queue-timetable-email-jobs', payload);
    if (!queueData?.ok) {
      throw new Error(String(queueData?.message ?? 'Failed to queue timetable emails.'));
    }

    let kickoffProcessed = 0;
    let kickoffSent = 0;
    let kickoffFailed = 0;

    const queuedTotal = Number(queueData.queued_total ?? 0);
    if (queuedTotal > 0) {
      try {
        const processData = await this.functions.invoke<RawProcessResponse>('process-timetable-email-queue', {
          limit: Math.min(queuedTotal, 10),
          gap_ms: 1200,
        });
        kickoffProcessed = Number(processData?.processed ?? 0);
        kickoffSent = Number(processData?.sent ?? 0);
        kickoffFailed = Number(processData?.failed ?? 0);
      } catch {
        // Keep queue success intact even if kickoff processing cannot start from the client.
      }
    }

    return {
      ok: true,
      scope: (String(queueData.scope ?? payload['scope'] ?? 'class').trim() as TimetableScope),
      queuedTotal,
      teachersQueued: Number(queueData.teachers_queued ?? 0),
      studentsQueued: Number(queueData.students_queued ?? 0),
      parentsQueued: Number(queueData.parents_queued ?? 0),
      kickoffProcessed,
      kickoffSent,
      kickoffFailed,
      message: String(queueData.message ?? 'Timetable email jobs queued.'),
    };
  }

  async queueClassTimetableEmails(params: {
    classId: string;
    establishmentId?: string;
    notifyTeachers?: boolean;
    notifyStudents?: boolean;
    notifyParents?: boolean;
    source?: string;
  }): Promise<TimetableQueueResponse> {
    return this.queueScope({
      establishment_id: this.resolveEstablishmentId(params.establishmentId),
      scope: 'class',
      class_id: params.classId,
      notify_teachers: params.notifyTeachers ?? false,
      notify_students: params.notifyStudents ?? false,
      notify_parents: params.notifyParents ?? false,
      source: params.source ?? 'class-detail',
    });
  }

  async queueTeacherTimetableEmails(params: {
    teacherRecordId: string;
    establishmentId?: string;
    source?: string;
  }): Promise<TimetableQueueResponse> {
    return this.queueScope({
      establishment_id: this.resolveEstablishmentId(params.establishmentId),
      scope: 'teacher',
      teacher_record_id: params.teacherRecordId,
      notify_teachers: true,
      notify_students: false,
      notify_parents: false,
      source: params.source ?? 'teacher-detail',
    });
  }
}
