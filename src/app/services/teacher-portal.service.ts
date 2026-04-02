
import { Injectable } from '@angular/core';
import { AuthService } from './auth.service';
import { SupabaseService } from './supabase.service';
import { BulkAcademicOpsService, BulkGradeRow } from './bulk-academic-ops.service';

export type TeacherPortalContext = {
  establishmentId: string;
  teacherRecordId: string;
  teacherName: string;
  teacherStatus: string | null;
  teacherEmail: string | null;
  academicYearId: string | null;
  academicYearName: string | null;
  establishmentName: string | null;
};

export type TeacherClassLink = {
  classId: string;
  className: string;
  classCode: string | null;
  subjectId: string;
  subjectName: string;
  subjectCode: string | null;
  isPrimaryTeacher: boolean;
  canEnterGrades: boolean;
  assignmentStatus: string | null;
};

export type TeacherStudent = {
  studentEnrollmentId: string;
  studentRecordId: string;
  studentName: string;
  matricule: string | null;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  enrollmentStatus: string | null;
};

export type TeacherParent = {
  parentRecordId: string;
  parentName: string;
  parentPhone: string | null;
  parentWhatsapp: string | null;
  parentEmail: string | null;
  studentRecordId: string;
  studentName: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  relationshipType: string | null;
};

export type TeacherAssessment = {
  assessmentId: string;
  title: string;
  assessmentType: string | null;
  assessmentDate: string | null;
  dueDate: string | null;
  maxScore: number | null;
  weight: number | null;
  isPublished: boolean;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  academicTermId: string | null;
};

export type TeacherTimetableEntry = {
  timetableEntryId: string;
  timetableName: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  dayOfWeek: number;
  slotOrder: number;
  startTime: string | null;
  endTime: string | null;
  label: string | null;
  room: string | null;
  notes: string | null;
};

export type TeacherActivity = {
  activityId: string;
  activityType: string | null;
  title: string;
  description: string | null;
  relatedTable: string | null;
  relatedRecordId: string | null;
  activityAt: string | null;
};

export type TeacherAssessmentScoreRow = {
  studentEnrollmentId: string;
  studentRecordId: string;
  studentName: string;
  matricule: string | null;
  enrollmentStatus: string | null;
  scoreId: string | null;
  score: number | null;
  isAbsent: boolean;
  isExcused: boolean;
  teacherComment: string;
  updatedAt: string | null;
};

export type TeacherDashboardBundle = {
  summary: Record<string, unknown>;
  classes: TeacherClassLink[];
  timetable: TeacherTimetableEntry[];
  recentActivities: TeacherActivity[];
};

@Injectable({ providedIn: 'root' })
export class TeacherPortalService {
  constructor(
    private readonly auth: AuthService,
    private readonly supabase: SupabaseService,
    private readonly bulkOps: BulkAcademicOpsService,
  ) {}

  async resolveContext(explicitEstablishmentId?: string): Promise<TeacherPortalContext> {
    const user = await this.auth.getUser();
    if (!user) throw new Error('No authenticated user found.');

    let establishmentId = this.cleanString(explicitEstablishmentId) ?? this.cleanString(localStorage.getItem('rc_establishment_id'));

    if (!establishmentId) {
      const { data: membership, error: membershipError } = await this.supabase.client
        .from('memberships')
        .select('establishment_id')
        .eq('user_id', user.id)
        .eq('role', 'Teacher')
        .not('establishment_id', 'is', null)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (membershipError) throw membershipError;
      establishmentId = this.cleanString((membership as Record<string, unknown> | null)?.['establishment_id']);
    }

    if (!establishmentId) {
      throw new Error('No establishment is linked to the current teacher account.');
    }

    localStorage.setItem('rc_establishment_id', establishmentId);

    const { data: teacherRecord, error: teacherError } = await this.supabase.client
      .from('teacher_records')
      .select('id, full_name, status, email')
      .eq('user_id', user.id)
      .eq('establishment_id', establishmentId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (teacherError) throw teacherError;

    const teacherRecordId = this.cleanString((teacherRecord as Record<string, unknown> | null)?.['id']);
    if (!teacherRecordId) {
      throw new Error('This account is authenticated, but no teacher record is linked yet.');
    }

    const [{ data: academicYearRow }, { data: establishmentRow }] = await Promise.all([
      this.supabase.client
        .from('academic_years')
        .select('id, name')
        .eq('establishment_id', establishmentId)
        .eq('is_current', true)
        .limit(1)
        .maybeSingle(),
      this.supabase.client
        .from('establishments')
        .select('name')
        .eq('id', establishmentId)
        .maybeSingle(),
    ]);

    return {
      establishmentId,
      teacherRecordId,
      teacherName: this.cleanString((teacherRecord as Record<string, unknown> | null)?.['full_name']) ?? user.email ?? 'Teacher',
      teacherStatus: this.cleanString((teacherRecord as Record<string, unknown> | null)?.['status']),
      teacherEmail: this.cleanString((teacherRecord as Record<string, unknown> | null)?.['email']) ?? this.cleanString(user.email),
      academicYearId: this.cleanString((academicYearRow as Record<string, unknown> | null)?.['id']),
      academicYearName: this.cleanString((academicYearRow as Record<string, unknown> | null)?.['name']),
      establishmentName: this.cleanString((establishmentRow as Record<string, unknown> | null)?.['name']),
    };
  }

  async getDashboardBundle(establishmentId?: string): Promise<TeacherDashboardBundle> {
    const context = await this.resolveContext(establishmentId);
    const { data, error } = await this.supabase.client.rpc('rpc_teacher_dashboard', {
      p_establishment_id: context.establishmentId,
      p_academic_year_id: context.academicYearId,
    });
    if (error) throw error;

    const payload = (data ?? {}) as Record<string, unknown>;
    return {
      summary: this.toRecord(payload['summary']),
      classes: this.mapTeacherClasses(Array.isArray(payload['classes']) ? payload['classes'] as Array<Record<string, unknown>> : []),
      timetable: this.mapTimetable(Array.isArray(payload['timetable']) ? payload['timetable'] as Array<Record<string, unknown>> : []),
      recentActivities: this.mapActivities(Array.isArray(payload['recent_activities']) ? payload['recent_activities'] as Array<Record<string, unknown>> : []),
    };
  }

  async listClasses(establishmentId?: string, academicYearId?: string | null): Promise<TeacherClassLink[]> {
    const context = await this.resolveContext(establishmentId);
    const { data, error } = await this.supabase.client.rpc('rpc_teacher_classes', {
      p_establishment_id: context.establishmentId,
      p_academic_year_id: this.cleanString(academicYearId) ?? context.academicYearId,
    });
    if (error) throw error;
    return this.mapTeacherClasses((data ?? []) as Array<Record<string, unknown>>);
  }

  async listStudents(filters: {
    establishmentId?: string;
    academicYearId?: string | null;
    classId?: string | null;
    subjectId?: string | null;
    search?: string | null;
  }): Promise<TeacherStudent[]> {
    const context = await this.resolveContext(filters.establishmentId);
    const { data, error } = await this.supabase.client.rpc('rpc_teacher_students', {
      p_establishment_id: context.establishmentId,
      p_academic_year_id: this.cleanString(filters.academicYearId) ?? context.academicYearId,
      p_class_id: this.cleanString(filters.classId),
      p_subject_id: this.cleanString(filters.subjectId),
      p_search: this.cleanString(filters.search),
    });
    if (error) throw error;
    return ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
      studentEnrollmentId: this.asId(row['student_enrollment_id']),
      studentRecordId: this.asId(row['student_record_id']),
      studentName: this.cleanString(row['student_name']) ?? 'Student',
      matricule: this.cleanString(row['matricule']),
      classId: this.asId(row['class_id']),
      className: this.cleanString(row['class_name']) ?? 'Class',
      subjectId: this.asId(row['subject_id']),
      subjectName: this.cleanString(row['subject_name']) ?? 'Subject',
      enrollmentStatus: this.cleanString(row['enrollment_status']),
    }));
  }

  async listParents(filters: {
    establishmentId?: string;
    academicYearId?: string | null;
    classId?: string | null;
    subjectId?: string | null;
    studentRecordId?: string | null;
  }): Promise<TeacherParent[]> {
    const context = await this.resolveContext(filters.establishmentId);
    const { data, error } = await this.supabase.client.rpc('rpc_teacher_parents', {
      p_establishment_id: context.establishmentId,
      p_academic_year_id: this.cleanString(filters.academicYearId) ?? context.academicYearId,
      p_class_id: this.cleanString(filters.classId),
      p_subject_id: this.cleanString(filters.subjectId),
      p_student_record_id: this.cleanString(filters.studentRecordId),
    });
    if (error) throw error;
    return ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
      parentRecordId: this.asId(row['parent_record_id']),
      parentName: this.cleanString(row['parent_name']) ?? 'Parent',
      parentPhone: this.cleanString(row['parent_phone']),
      parentWhatsapp: this.cleanString(row['parent_whatsapp']),
      parentEmail: this.cleanString(row['parent_email']),
      studentRecordId: this.asId(row['student_record_id']),
      studentName: this.cleanString(row['student_name']) ?? 'Student',
      classId: this.asId(row['class_id']),
      className: this.cleanString(row['class_name']) ?? 'Class',
      subjectId: this.asId(row['subject_id']),
      subjectName: this.cleanString(row['subject_name']) ?? 'Subject',
      relationshipType: this.cleanString(row['relationship_type']),
    }));
  }

  async listAssessments(filters: {
    establishmentId?: string;
    academicYearId?: string | null;
    academicTermId?: string | null;
    classId?: string | null;
    subjectId?: string | null;
  }): Promise<TeacherAssessment[]> {
    const context = await this.resolveContext(filters.establishmentId);
    const { data, error } = await this.supabase.client.rpc('rpc_teacher_examinations', {
      p_establishment_id: context.establishmentId,
      p_academic_year_id: this.cleanString(filters.academicYearId) ?? context.academicYearId,
      p_academic_term_id: this.cleanString(filters.academicTermId),
      p_class_id: this.cleanString(filters.classId),
      p_subject_id: this.cleanString(filters.subjectId),
    });
    if (error) throw error;
    return ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
      assessmentId: this.asId(row['assessment_id']),
      title: this.cleanString(row['title']) ?? 'Assessment',
      assessmentType: this.cleanString(row['assessment_type']),
      assessmentDate: this.cleanString(row['assessment_date']),
      dueDate: this.cleanString(row['due_date']),
      maxScore: this.cleanNumber(row['max_score']),
      weight: this.cleanNumber(row['weight']),
      isPublished: Boolean(row['is_published'] ?? false),
      classId: this.asId(row['class_id']),
      className: this.cleanString(row['class_name']) ?? 'Class',
      subjectId: this.asId(row['subject_id']),
      subjectName: this.cleanString(row['subject_name']) ?? 'Subject',
      academicTermId: this.cleanString(row['academic_term_id']),
    }));
  }

  async listTimetable(filters: { establishmentId?: string; dayOfWeek?: number | null }): Promise<TeacherTimetableEntry[]> {
    const context = await this.resolveContext(filters.establishmentId);
    const { data, error } = await this.supabase.client.rpc('rpc_teacher_timetable', {
      p_establishment_id: context.establishmentId,
      p_day_of_week: typeof filters.dayOfWeek === 'number' ? filters.dayOfWeek : null,
    });
    if (error) throw error;
    return this.mapTimetable((data ?? []) as Array<Record<string, unknown>>);
  }

  async listRecentActivities(limit = 20, establishmentId?: string): Promise<TeacherActivity[]> {
    const context = await this.resolveContext(establishmentId);
    const { data, error } = await this.supabase.client.rpc('rpc_teacher_recent_activities', {
      p_establishment_id: context.establishmentId,
      p_limit: limit,
    });
    if (error) throw error;
    return this.mapActivities((data ?? []) as Array<Record<string, unknown>>);
  }

  async getAssessmentScoreSheet(assessmentId: string, establishmentId?: string): Promise<{ assessment: TeacherAssessment | null; rows: TeacherAssessmentScoreRow[] }> {
    const context = await this.resolveContext(establishmentId);
    const assessmentIdValue = this.asId(assessmentId);
    const assessments = await this.listAssessments({ establishmentId: context.establishmentId });
    const assessment = assessments.find((item) => item.assessmentId === assessmentIdValue) ?? null;

    if (!assessment) {
      throw new Error('Assessment not found or not accessible for this teacher.');
    }

    const [students, scoreResponse] = await Promise.all([
      this.listStudents({
        establishmentId: context.establishmentId,
        academicYearId: context.academicYearId,
        classId: assessment.classId,
        subjectId: assessment.subjectId,
      }),
      this.supabase.client
        .from('assessment_scores')
        .select('id, student_enrollment_id, score, is_absent, is_excused, teacher_comment, updated_at')
        .eq('assessment_id', assessmentIdValue),
    ]);

    if (scoreResponse.error) throw scoreResponse.error;

    const scoreMap = new Map<string, Record<string, unknown>>();
    ((scoreResponse.data ?? []) as Array<Record<string, unknown>>).forEach((row) => {
      const key = this.asId(row['student_enrollment_id']);
      if (key) scoreMap.set(key, row);
    });

    const rows = students.map((student) => {
      const score = scoreMap.get(student.studentEnrollmentId);
      return {
        studentEnrollmentId: student.studentEnrollmentId,
        studentRecordId: student.studentRecordId,
        studentName: student.studentName,
        matricule: student.matricule,
        enrollmentStatus: student.enrollmentStatus,
        scoreId: this.cleanString(score?.['id']),
        score: this.cleanNumber(score?.['score']),
        isAbsent: Boolean(score?.['is_absent'] ?? false),
        isExcused: Boolean(score?.['is_excused'] ?? false),
        teacherComment: this.cleanString(score?.['teacher_comment']) ?? '',
        updatedAt: this.cleanString(score?.['updated_at']),
      } satisfies TeacherAssessmentScoreRow;
    });

    return { assessment, rows };
  }

  async saveAssessmentScore(
    assessmentId: string,
    row: TeacherAssessmentScoreRow,
  ): Promise<void> {
    const payload: BulkGradeRow[] = [{
      student_enrollment_id: row.studentEnrollmentId,
      score: row.score,
      is_absent: row.isAbsent,
      is_excused: row.isExcused,
      teacher_comment: row.teacherComment?.trim() || null,
    }];

    await this.bulkOps.bulkSaveAssessmentScores(assessmentId, payload);
  }

  async saveAssessmentScoreSheet(assessmentId: string, rows: TeacherAssessmentScoreRow[]): Promise<number> {
    const payload: BulkGradeRow[] = rows.map((row) => ({
      student_enrollment_id: row.studentEnrollmentId,
      score: row.score,
      is_absent: row.isAbsent,
      is_excused: row.isExcused,
      teacher_comment: row.teacherComment?.trim() || null,
    }));

    return this.bulkOps.bulkSaveAssessmentScores(assessmentId, payload);
  }

  private mapTeacherClasses(rows: Array<Record<string, unknown>>): TeacherClassLink[] {
    return rows.map((row) => ({
      classId: this.asId(row['class_id']),
      className: this.cleanString(row['class_name']) ?? 'Class',
      classCode: this.cleanString(row['class_code']),
      subjectId: this.asId(row['subject_id']),
      subjectName: this.cleanString(row['subject_name']) ?? 'Subject',
      subjectCode: this.cleanString(row['subject_code']),
      isPrimaryTeacher: Boolean(row['is_primary_teacher'] ?? false),
      canEnterGrades: Boolean(row['can_enter_grades'] ?? false),
      assignmentStatus: this.cleanString(row['assignment_status']),
    }));
  }

  private mapTimetable(rows: Array<Record<string, unknown>>): TeacherTimetableEntry[] {
    return rows.map((row) => ({
      timetableEntryId: this.asId(row['timetable_entry_id']),
      timetableName: this.cleanString(row['timetable_name']) ?? 'Timetable',
      classId: this.asId(row['class_id']),
      className: this.cleanString(row['class_name']) ?? 'Class',
      subjectId: this.asId(row['subject_id']),
      subjectName: this.cleanString(row['subject_name']) ?? 'Subject',
      dayOfWeek: Number(row['day_of_week'] ?? 0),
      slotOrder: Number(row['slot_order'] ?? 0),
      startTime: this.cleanString(row['start_time']),
      endTime: this.cleanString(row['end_time']),
      label: this.cleanString(row['label']),
      room: this.cleanString(row['room']),
      notes: this.cleanString(row['notes']),
    }));
  }

  private mapActivities(rows: Array<Record<string, unknown>>): TeacherActivity[] {
    return rows.map((row) => ({
      activityId: this.asId(row['activity_id']),
      activityType: this.cleanString(row['activity_type']),
      title: this.cleanString(row['title']) ?? 'Activity',
      description: this.cleanString(row['description']),
      relatedTable: this.cleanString(row['related_table']),
      relatedRecordId: this.cleanString(row['related_record_id']),
      activityAt: this.cleanString(row['activity_at']),
    }));
  }

  private cleanString(value: unknown): string | null {
    const text = String(value ?? '').trim();
    return text ? text : null;
  }

  private cleanNumber(value: unknown): number | null {
    if (value === null || value === undefined || value === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  private asId(value: unknown): string {
    return String(value ?? '').trim();
  }

  private toRecord(value: unknown): Record<string, unknown> {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
    return {};
  }
}
