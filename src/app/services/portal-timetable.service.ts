import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';

type RpcRow = Record<string, unknown>;

export type TeacherTimetableGridRow = {
  timetableEntryId: string;
  timetableId: string;
  timetableName: string;
  timetableStatus: string | null;
  timetableIsActive: boolean;
  publishedAt: string | null;
  academicYearId: string | null;
  teacherRecordId: string;
  teacherName: string;
  classId: string;
  className: string;
  classSubjectId: string | null;
  subjectId: string;
  subjectName: string;
  dayOfWeek: number;
  slotOrder: number;
  startTime: string | null;
  endTime: string | null;
  label: string | null;
  slotType: string | null;
  room: string | null;
  notes: string | null;
  entryType: string | null;
  isLocked: boolean;
  isPublished: boolean;
};

export type StudentTimetableGridRow = {
  timetableEntryId: string;
  timetableId: string;
  timetableName: string;
  timetableStatus: string | null;
  timetableIsActive: boolean;
  publishedAt: string | null;
  academicYearId: string | null;
  classId: string;
  className: string;
  studentRecordId: string;
  studentName: string;
  classSubjectId: string | null;
  subjectId: string;
  subjectName: string;
  teacherRecordId: string | null;
  teacherName: string | null;
  dayOfWeek: number;
  slotOrder: number;
  startTime: string | null;
  endTime: string | null;
  label: string | null;
  slotType: string | null;
  room: string | null;
  notes: string | null;
  entryType: string | null;
  isLocked: boolean;
  isPublished: boolean;
};

@Injectable({ providedIn: 'root' })
export class PortalTimetableService {
  constructor(private readonly supabase: SupabaseService) {}

  private get client() {
    return this.supabase.client;
  }

  private resolveEstablishmentId(establishmentId?: string): string {
    const value = String(establishmentId ?? localStorage.getItem('rc_establishment_id') ?? '').trim();
    if (!value) throw new Error('No establishment selected');
    return value;
  }

  private cleanString(value: unknown): string | null {
    const normalized = String(value ?? '').trim();
    return normalized ? normalized : null;
  }

  async listCurrentTeacherTimetable(params?: {
    establishmentId?: string;
    dayOfWeek?: number | null;
    includeDraft?: boolean;
  }): Promise<TeacherTimetableGridRow[]> {
    const estId = this.resolveEstablishmentId(params?.establishmentId);
    const { data, error } = await this.client.rpc('rpc_current_teacher_timetable_grid', {
      p_establishment_id: estId,
      p_day_of_week: params?.dayOfWeek ?? null,
      p_include_draft: params?.includeDraft ?? true,
    });

    if (error) throw error;
    return ((data ?? []) as RpcRow[]).map((row) => this.mapTeacherRow(row));
  }

  async listCurrentStudentTimetable(params?: {
    establishmentId?: string;
    dayOfWeek?: number | null;
    onlyPublished?: boolean;
  }): Promise<StudentTimetableGridRow[]> {
    const estId = this.resolveEstablishmentId(params?.establishmentId);
    const { data, error } = await this.client.rpc('rpc_current_student_timetable', {
      p_establishment_id: estId,
      p_day_of_week: params?.dayOfWeek ?? null,
      p_only_published: params?.onlyPublished ?? true,
    });

    if (error) throw error;
    return ((data ?? []) as RpcRow[]).map((row) => this.mapStudentRow(row));
  }

  private mapTeacherRow(row: RpcRow): TeacherTimetableGridRow {
    return {
      timetableEntryId: String(row['timetable_entry_id'] ?? ''),
      timetableId: String(row['timetable_id'] ?? ''),
      timetableName: this.cleanString(row['timetable_name']) ?? 'Timetable',
      timetableStatus: this.cleanString(row['timetable_status']),
      timetableIsActive: Boolean(row['timetable_is_active']),
      publishedAt: this.cleanString(row['published_at']),
      academicYearId: this.cleanString(row['academic_year_id']),
      teacherRecordId: String(row['teacher_record_id'] ?? ''),
      teacherName: this.cleanString(row['teacher_name']) ?? 'Teacher',
      classId: String(row['class_id'] ?? ''),
      className: this.cleanString(row['class_name']) ?? 'Class',
      classSubjectId: this.cleanString(row['class_subject_id']),
      subjectId: String(row['subject_id'] ?? ''),
      subjectName: this.cleanString(row['subject_name']) ?? 'Subject',
      dayOfWeek: Number(row['day_of_week'] ?? 0),
      slotOrder: Number(row['slot_order'] ?? 0),
      startTime: this.cleanString(row['start_time']),
      endTime: this.cleanString(row['end_time']),
      label: this.cleanString(row['label']),
      slotType: this.cleanString(row['slot_type']),
      room: this.cleanString(row['room']),
      notes: this.cleanString(row['notes']),
      entryType: this.cleanString(row['entry_type']),
      isLocked: Boolean(row['is_locked']),
      isPublished: Boolean(row['is_published']),
    };
  }

  private mapStudentRow(row: RpcRow): StudentTimetableGridRow {
    return {
      timetableEntryId: String(row['timetable_entry_id'] ?? ''),
      timetableId: String(row['timetable_id'] ?? ''),
      timetableName: this.cleanString(row['timetable_name']) ?? 'Timetable',
      timetableStatus: this.cleanString(row['timetable_status']),
      timetableIsActive: Boolean(row['timetable_is_active']),
      publishedAt: this.cleanString(row['published_at']),
      academicYearId: this.cleanString(row['academic_year_id']),
      classId: String(row['class_id'] ?? ''),
      className: this.cleanString(row['class_name']) ?? 'Class',
      studentRecordId: String(row['student_record_id'] ?? ''),
      studentName: this.cleanString(row['student_name']) ?? 'Student',
      classSubjectId: this.cleanString(row['class_subject_id']),
      subjectId: String(row['subject_id'] ?? ''),
      subjectName: this.cleanString(row['subject_name']) ?? 'Subject',
      teacherRecordId: this.cleanString(row['teacher_record_id']),
      teacherName: this.cleanString(row['teacher_name']),
      dayOfWeek: Number(row['day_of_week'] ?? 0),
      slotOrder: Number(row['slot_order'] ?? 0),
      startTime: this.cleanString(row['start_time']),
      endTime: this.cleanString(row['end_time']),
      label: this.cleanString(row['label']),
      slotType: this.cleanString(row['slot_type']),
      room: this.cleanString(row['room']),
      notes: this.cleanString(row['notes']),
      entryType: this.cleanString(row['entry_type']),
      isLocked: Boolean(row['is_locked']),
      isPublished: Boolean(row['is_published']),
    };
  }
}
