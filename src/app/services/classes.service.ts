import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';
import {
  BulkClassDraft,
  ClassCreateInput,
  ClassDetailRow,
  ClassRow,
  ClassStudentRow,
  ClassSubjectRow,
  ClassSummaryRow,
  ClassTeacherRow,
  ClassUpdatePatch,
} from '../config/classes.types';

type AvailableStudentRow = {
  id: string;
  full_name: string;
  matricule: string | null;
  email: string | null;
};


export type RosterCandidateStatus = 'in_this_class' | 'available' | 'former' | 'assigned_elsewhere';

export type RosterCandidateRow = {
  id: string;
  full_name: string;
  matricule: string | null;
  email: string | null;
  current_status: RosterCandidateStatus;
  current_status_label: string;
  current_class_id: string | null;
  current_class_name: string | null;
  last_class_name: string | null;
  last_academic_year_name: string | null;
  current_enrollment_id: string | null;
  is_assignable: boolean;
  reason: string | null;
};

type SubjectRelationRow = {
  id: string;
  name: string;
  code?: string | null;
  category?: string | null;
  subject_group?: string | null;
  coefficient?: number | string | null;
  max_score?: number | string | null;
  is_optional?: boolean | null;
};

type TeacherRelationRow = {
  id?: string;
  full_name?: string | null;
  employee_code?: string | null;
};

@Injectable({
  providedIn: 'root',
})
export class ClassesService {
  constructor(private readonly supabase: SupabaseService) {}

  private resolveEstablishmentId(establishmentId?: string): string {
    const value = String(establishmentId ?? localStorage.getItem('rc_establishment_id') ?? '').trim();
    if (!value) throw new Error('No establishment selected');
    return value;
  }

  private normalizeNullable(value: unknown): string | null {
    const raw = String(value ?? '').trim();
    return raw ? raw : null;
  }

  private numberOrNull(value: unknown): number | null {
    if (value === null || value === undefined || value === '') return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }

  private mapClassRow(row: Record<string, unknown> | null | undefined): ClassRow | null {
    if (!row) return null;
    return {
      id: String(row['id'] ?? ''),
      establishment_id: String(row['establishment_id'] ?? ''),
      academic_year_id: String(row['academic_year_id'] ?? ''),
      grade_level_id: this.normalizeNullable(row['grade_level_id']),
      name: String(row['name'] ?? row['display_name'] ?? ''),
      display_name: this.normalizeNullable(row['display_name']),
      normalized_key: this.normalizeNullable(row['normalized_key']),
      section: this.normalizeNullable(row['section']),
      stream: this.normalizeNullable(row['stream']),
      education_subsystem: this.normalizeNullable(row['education_subsystem']),
      study_level: this.normalizeNullable(row['study_level']),
      capacity: this.numberOrNull(row['capacity']),
      class_master_teacher_record_id: this.normalizeNullable(row['class_master_teacher_record_id']),
      is_active: Boolean(row['is_active'] ?? true),
      status: this.normalizeNullable(row['status']) ?? (Boolean(row['is_active'] ?? true) ? 'active' : 'draft'),
      auto_subjects_applied: typeof row['auto_subjects_applied'] === 'boolean' ? Boolean(row['auto_subjects_applied']) : null,
      archived_at: this.normalizeNullable(row['archived_at']),
      metadata: (row['metadata'] as Record<string, unknown> | null | undefined) ?? null,
      created_at: String(row['created_at'] ?? new Date().toISOString()),
      updated_at: String(row['updated_at'] ?? new Date().toISOString()),
    };
  }

  private mapSummaryRow(row: Record<string, unknown> | null | undefined): ClassSummaryRow | null {
    if (!row) return null;
    return {
      id: String(row['id'] ?? ''),
      establishment_id: String(row['establishment_id'] ?? ''),
      academic_year_id: String(row['academic_year_id'] ?? ''),
      academic_year_name: this.normalizeNullable(row['academic_year_name']),
      grade_level_id: this.normalizeNullable(row['grade_level_id']),
      grade_level_name: this.normalizeNullable(row['grade_level_name']),
      name: String(row['name'] ?? row['display_name'] ?? ''),
      display_name: this.normalizeNullable(row['display_name']),
      section: this.normalizeNullable(row['section']),
      stream: this.normalizeNullable(row['stream']),
      education_subsystem: this.normalizeNullable(row['education_subsystem']),
      study_level: this.normalizeNullable(row['study_level']),
      capacity: this.numberOrNull(row['capacity']),
      class_master_teacher_record_id: this.normalizeNullable(row['class_master_teacher_record_id']),
      class_master_teacher_name: this.normalizeNullable(row['class_master_teacher_name']),
      is_active: Boolean(row['is_active'] ?? true),
      status: this.normalizeNullable(row['status']) ?? (Boolean(row['is_active'] ?? true) ? 'active' : 'draft'),
      readiness_status: this.normalizeNullable(row['readiness_status']) ?? 'draft',
      auto_subjects_applied: typeof row['auto_subjects_applied'] === 'boolean' ? Boolean(row['auto_subjects_applied']) : null,
      archived_at: this.normalizeNullable(row['archived_at']),
      enrolled_student_count: Number(row['enrolled_student_count'] ?? 0),
      assigned_teacher_count: Number(row['assigned_teacher_count'] ?? 0),
      attached_subject_count: Number(row['attached_subject_count'] ?? 0),
      created_at: String(row['created_at'] ?? new Date().toISOString()),
      updated_at: String(row['updated_at'] ?? new Date().toISOString()),
    };
  }

  async list(establishmentId?: string): Promise<ClassRow[]> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.supabase.client
      .from('classes')
      .select('*')
      .eq('establishment_id', estId)
      .order('name', { ascending: true });

    if (error) throw error;
    return ((data ?? []) as Array<Record<string, unknown>>)
      .map((item) => this.mapClassRow(item))
      .filter((item): item is ClassRow => !!item);
  }

  async listSummaries(establishmentId?: string): Promise<ClassSummaryRow[]> {
    const estId = this.resolveEstablishmentId(establishmentId);

    try {
      const { data, error } = await this.supabase.client
        .from('v_class_management_summary')
        .select('*')
        .eq('establishment_id', estId)
        .order('academic_year_name', { ascending: false })
        .order('grade_level_name', { ascending: true })
        .order('name', { ascending: true });

      if (error) throw error;

      return ((data ?? []) as Array<Record<string, unknown>>)
        .map((item) => this.mapSummaryRow(item))
        .filter((item): item is ClassSummaryRow => !!item);
    } catch {
      const rows = await this.list(estId);
      const summaries = await Promise.all(rows.map((item) => this.getSummary(item.id, item.establishment_id)));
      return summaries.filter((item): item is ClassSummaryRow => !!item);
    }
  }

  async count(establishmentId?: string): Promise<number> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { count, error } = await this.supabase.client
      .from('classes')
      .select('id', { count: 'exact', head: true })
      .eq('establishment_id', estId);

    if (error) throw error;
    return count ?? 0;
  }

  async getById(id: string, establishmentId?: string): Promise<ClassRow | null> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.supabase.client
      .from('classes')
      .select('*')
      .eq('establishment_id', estId)
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    return this.mapClassRow((data as Record<string, unknown> | null) ?? null);
  }

  async create(input: ClassCreateInput): Promise<ClassRow> {
    const estId = this.resolveEstablishmentId(input.establishment_id);
    const payload = {
      p_establishment_id: estId,
      p_academic_year_id: input.academic_year_id,
      p_grade_level_id: input.grade_level_id,
      p_section: this.normalizeNullable(input.section),
      p_stream: this.normalizeNullable(input.stream),
      p_capacity: this.numberOrNull(input.capacity),
      p_class_master_teacher_record_id: this.normalizeNullable(input.class_master_teacher_record_id),
      p_apply_default_subjects: input.apply_default_subjects ?? true,
      p_status: this.normalizeNullable(input.status) ?? 'draft',
      p_name_override: this.normalizeNullable(input.name_override ?? input.name),
      p_metadata: input.metadata ?? {},
    };

    try {
      const { data, error } = await this.supabase.client.rpc('rpc_create_class_v2', payload);
      if (error) throw error;
      const mapped = this.mapClassRow((data as Record<string, unknown> | null) ?? null);
      if (mapped) return mapped;
    } catch {
      const { data, error } = await this.supabase.client.rpc('create_class', {
        p_establishment_id: estId,
        p_name: String(input.name_override ?? input.name ?? '').trim(),
        p_code: null,
        p_level: this.normalizeNullable(input.study_level),
        p_section: this.normalizeNullable(input.section),
        p_capacity: this.numberOrNull(input.capacity),
      });

      if (error) throw error;

      const createdId = typeof data === 'string' ? data : String(data ?? '');
      if (!createdId) throw new Error('Class created but no class id was returned.');
      const fallback = await this.getById(createdId, estId);
      if (fallback) return fallback;
    }

    throw new Error('Unable to create class.');
  }

  async bulkCreate(inputs: BulkClassDraft[], establishmentId?: string): Promise<ClassRow[]> {
    if (!inputs.length) return [];
    const estId = this.resolveEstablishmentId(establishmentId ?? localStorage.getItem('rc_establishment_id') ?? '');

    // NOTE:
    // The app previously called `rpc_bulk_create_classes_v2` first and only then
    // fell back to one-by-one creation. In environments where that RPC has not yet
    // been deployed (or PostgREST has not refreshed its schema cache), Supabase
    // returns HTTP 404 for `/rest/v1/rpc/rpc_bulk_create_classes_v2`.
    //
    // The fallback still created the classes successfully, but the browser console
    // always showed a 404 network error, which looked like the feature was broken.
    //
    // To keep bulk class creation stable across web/mobile builds without touching
    // already working create logic, we use the proven single-create flow directly.
    // This avoids the noisy 404 while preserving all existing validations and
    // database-side logic already used by `create()`.
    const created: ClassRow[] = [];
    for (const input of inputs) {
      created.push(
        await this.create({
          establishment_id: estId,
          academic_year_id: input.academic_year_id,
          grade_level_id: input.grade_level_id,
          section: input.section ?? null,
          stream: input.stream ?? null,
          capacity: input.capacity ?? null,
          class_master_teacher_record_id: input.class_master_teacher_record_id ?? null,
          status: input.status ?? 'draft',
          name_override: input.name_override ?? null,
          apply_default_subjects: true,
        })
      );
    }
    return created;
  }

  async update(id: string, patch: ClassUpdatePatch, establishmentId?: string): Promise<ClassRow> {
    const estId = this.resolveEstablishmentId(establishmentId);

    try {
      const { data, error } = await this.supabase.client.rpc('rpc_update_class_v2', {
        p_establishment_id: estId,
        p_class_id: id,
        p_patch: patch,
      });

      if (error) throw error;
      const mapped = this.mapClassRow((data as Record<string, unknown> | null) ?? null);
      if (mapped) return mapped;
    } catch (rpcError) {
      const fallbackPatch: Record<string, unknown> = {
        section: patch.section,
        stream: patch.stream,
        capacity: patch.capacity,
        class_master_teacher_record_id: patch.class_master_teacher_record_id,
        name: patch.display_name ?? patch.name_override,
      };

      if (patch.status) {
        fallbackPatch['is_active'] = patch.status !== 'archived';
      } else if (typeof patch.is_active === 'boolean') {
        fallbackPatch['is_active'] = patch.is_active;
      }

      const { data, error } = await this.supabase.client
        .from('classes')
        .update(fallbackPatch)
        .eq('id', id)
        .eq('establishment_id', estId)
        .select('*')
        .single();

      if (error) throw rpcError ?? error;
      const mapped = this.mapClassRow((data as Record<string, unknown> | null) ?? null);
      if (mapped) return mapped;
    }

    throw new Error('Unable to update class.');
  }

  async deactivate(id: string, isActive = false, establishmentId?: string): Promise<ClassRow> {
    return this.update(id, { status: isActive ? 'active' : 'archived', is_active: isActive }, establishmentId);
  }

  async getSummary(id: string, establishmentId?: string): Promise<ClassSummaryRow | null> {
    const estId = this.resolveEstablishmentId(establishmentId);

    try {
      const { data, error } = await this.supabase.client
        .from('v_class_management_summary')
        .select('*')
        .eq('establishment_id', estId)
        .eq('id', id)
        .maybeSingle();

      if (error) throw error;
      return this.mapSummaryRow((data as Record<string, unknown> | null) ?? null);
    } catch {
      const classRow = await this.getById(id, estId);
      if (!classRow) return null;

      const [subjects, teachers, roster] = await Promise.all([
        this.getClassSubjects(id, estId).catch(() => [] as ClassSubjectRow[]),
        this.getClassTeacherAssignments(id, estId).catch(() => [] as ClassTeacherRow[]),
        this.getClassRosterSummary(id, estId).catch(() => ({ total: 0 })),
      ]);

      return {
        id: classRow.id,
        establishment_id: classRow.establishment_id,
        academic_year_id: classRow.academic_year_id,
        academic_year_name: null,
        grade_level_id: classRow.grade_level_id,
        grade_level_name: null,
        name: classRow.name,
        display_name: classRow.display_name ?? null,
        section: classRow.section,
        stream: classRow.stream,
        education_subsystem: classRow.education_subsystem,
        study_level: classRow.study_level,
        capacity: classRow.capacity,
        class_master_teacher_record_id: classRow.class_master_teacher_record_id,
        class_master_teacher_name: null,
        is_active: classRow.is_active,
        status: classRow.status ?? (classRow.is_active ? 'active' : 'draft'),
        readiness_status:
          subjects.length === 0
            ? 'needs_subjects'
            : Number(roster.total ?? 0) === 0
              ? 'needs_students'
              : teachers.length === 0
                ? 'needs_teachers'
                : 'ready',
        enrolled_student_count: Number(roster.total ?? 0),
        assigned_teacher_count: teachers.length,
        attached_subject_count: subjects.length,
        created_at: classRow.created_at,
        updated_at: classRow.updated_at,
      };
    }
  }

  async getDetail(id: string, establishmentId?: string): Promise<ClassDetailRow> {
    const estId = this.resolveEstablishmentId(establishmentId);

    try {
      const { data, error } = await this.supabase.client.rpc('rpc_get_class_detail_v2', {
        p_establishment_id: estId,
        p_class_id: id,
      });

      if (error) throw error;
      const raw = (data ?? {}) as Record<string, unknown>;
      const summary = this.mapSummaryRow((raw['summary'] as Record<string, unknown> | null) ?? null);
      if (!summary) throw new Error('Class not found.');

      return {
        summary,
        subjects: Array.isArray(raw['subjects']) ? (raw['subjects'] as Array<Record<string, unknown>>).map((row) => ({
          class_subject_id: String(row['class_subject_id'] ?? ''),
          subject_id: String(row['subject_id'] ?? ''),
          subject_name: String(row['subject_name'] ?? 'Subject'),
          subject_code: this.normalizeNullable(row['subject_code']),
          subject_group: this.normalizeNullable(row['subject_group']),
          coefficient: (row['coefficient'] as number | string | null | undefined) ?? null,
          max_score: (row['max_score'] as number | string | null | undefined) ?? null,
          is_optional: Boolean(row['is_optional'] ?? false),
        })) : [],
        teachers: Array.isArray(raw['teachers']) ? (raw['teachers'] as Array<Record<string, unknown>>).map((row) => ({
          teacher_assignment_id: String(row['teacher_assignment_id'] ?? ''),
          subject_id: this.normalizeNullable(row['subject_id']),
          subject_name: this.normalizeNullable(row['subject_name']),
          teacher_record_id: String(row['teacher_record_id'] ?? ''),
          teacher_full_name: String(row['teacher_full_name'] ?? 'Teacher'),
          can_enter_grades: typeof row['can_enter_grades'] === 'boolean' ? Boolean(row['can_enter_grades']) : null,
          is_primary_teacher: typeof row['is_primary_teacher'] === 'boolean' ? Boolean(row['is_primary_teacher']) : null,
          status: this.normalizeNullable(row['status']),
        })) : [],
        students: Array.isArray(raw['students']) ? (raw['students'] as Array<Record<string, unknown>>).map((row) => ({
          student_enrollment_id: String(row['student_enrollment_id'] ?? ''),
          student_record_id: String(row['student_record_id'] ?? ''),
          student_full_name: String(row['student_full_name'] ?? 'Student'),
          student_matricule: this.normalizeNullable(row['matricule']),
          enrollment_status: this.normalizeNullable(row['status']),
          enrollment_number: this.normalizeNullable(row['enrollment_number']),
          enrollment_date: this.normalizeNullable(row['enrollment_date']),
        })) : [],
      };
    } catch {
      const summary = await this.getSummary(id, estId);
      if (!summary) throw new Error('Class not found.');
      const [subjects, teachers, students] = await Promise.all([
        this.getClassSubjects(id, estId),
        this.getClassTeacherAssignments(id, estId),
        this.listStudents(id, estId),
      ]);
      return { summary, subjects, teachers, students };
    }
  }

  async listSubjects(id: string, establishmentId?: string): Promise<ClassSubjectRow[]> {
    return this.getClassSubjects(id, establishmentId);
  }

  async listTeachers(id: string, establishmentId?: string): Promise<ClassTeacherRow[]> {
    return this.getClassTeacherAssignments(id, establishmentId);
  }

  async listStudents(id: string, establishmentId?: string): Promise<ClassStudentRow[]> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.supabase.client
      .from('student_enrollments')
      .select(
        'id, class_id, student_record_id, created_at, status, enrollment_number, enrollment_date, student_records!student_enrollments_student_record_id_fkey(full_name, matricule, status)'
      )
      .eq('establishment_id', estId)
      .eq('class_id', id)
      .order('created_at', { ascending: true });

    if (error) throw error;

    return ((data ?? []) as Array<Record<string, unknown>>).map((row) => {
      const studentRaw = row['student_records'];
      const student = (Array.isArray(studentRaw) ? studentRaw[0] : studentRaw ?? {}) as Record<string, unknown>;
      return {
        student_enrollment_id: String(row['id'] ?? ''),
        class_id: String(row['class_id'] ?? ''),
        student_record_id: String(row['student_record_id'] ?? ''),
        student_full_name: String(student['full_name'] ?? 'Student'),
        student_matricule: this.normalizeNullable(student['matricule']),
        student_status: this.normalizeNullable(student['status']),
        enrolled_at: String(row['created_at'] ?? ''),
        enrollment_status: this.normalizeNullable(row['status']),
        enrollment_number: this.normalizeNullable(row['enrollment_number']),
        enrollment_date: this.normalizeNullable(row['enrollment_date']),
      };
    });
  }

  async attachSubject(classId: string, subjectId: string, establishmentId?: string): Promise<void> {
    await this.assignSubjectToClass(classId, subjectId, establishmentId);
  }

  async assignSubjectToClass(classId: string, subjectId: string, establishmentId?: string): Promise<void> {
    const classRow = await this.getById(classId, establishmentId);
    if (!classRow) throw new Error('Class not found.');

    const { error } = await this.supabase.client.rpc('assign_subject_to_class', {
      p_establishment_id: classRow.establishment_id,
      p_academic_year_id: classRow.academic_year_id,
      p_class_id: classId,
      p_subject_id: subjectId,
      p_coefficient_override: null,
    });

    if (error) throw error;
  }

  async detachSubject(classId: string, subjectId: string, establishmentId?: string): Promise<void> {
    await this.removeSubjectFromClass(classId, subjectId, establishmentId);
  }

  async removeSubjectFromClass(classId: string, subjectId: string, establishmentId?: string): Promise<void> {
    const classRow = await this.getById(classId, establishmentId);
    if (!classRow) throw new Error('Class not found.');

    const { error } = await this.supabase.client
      .from('class_subjects')
      .delete()
      .eq('establishment_id', classRow.establishment_id)
      .eq('academic_year_id', classRow.academic_year_id)
      .eq('class_id', classId)
      .eq('subject_id', subjectId);

    if (error) throw error;
  }

  async assignTeacher(
    classId: string,
    subjectId: string,
    teacherRecordId: string,
    establishmentId?: string
  ): Promise<void> {
    await this.assignTeacherToClassSubject(classId, subjectId, teacherRecordId, establishmentId);
  }

  async assignTeacherToClassSubject(
    classId: string,
    subjectId: string,
    teacherRecordId: string | null,
    establishmentId?: string
  ): Promise<void> {
    const classRow = await this.getById(classId, establishmentId);
    if (!classRow) throw new Error('Class not found.');

    if (!teacherRecordId) {
      const { error } = await this.supabase.client
        .from('teacher_assignments')
        .delete()
        .eq('establishment_id', classRow.establishment_id)
        .eq('academic_year_id', classRow.academic_year_id)
        .eq('class_id', classId)
        .eq('subject_id', subjectId);

      if (error) throw error;
      return;
    }

    const { error } = await this.supabase.client.rpc('assign_teacher_to_class_subject', {
      p_establishment_id: classRow.establishment_id,
      p_academic_year_id: classRow.academic_year_id,
      p_teacher_record_id: teacherRecordId,
      p_class_id: classId,
      p_subject_id: subjectId,
      p_is_primary_teacher: true,
      p_can_enter_grades: true,
    });

    if (error) throw error;
  }

  async unassignTeacher(
    classId: string,
    subjectId: string,
    teacherRecordId: string,
    establishmentId?: string
  ): Promise<void> {
    const classRow = await this.getById(classId, establishmentId);
    if (!classRow) throw new Error('Class not found.');

    const { error } = await this.supabase.client
      .from('teacher_assignments')
      .delete()
      .eq('establishment_id', classRow.establishment_id)
      .eq('academic_year_id', classRow.academic_year_id)
      .eq('class_id', classId)
      .eq('subject_id', subjectId)
      .eq('teacher_record_id', teacherRecordId);

    if (error) throw error;
  }

  async getClassSubjects(id: string, establishmentId?: string): Promise<ClassSubjectRow[]> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.supabase.client
      .from('class_subjects')
      .select(
        'id, class_id, subject_id, coefficient_override, created_at, subjects!class_subjects_subject_id_fkey(id, name, code, category, subject_group, coefficient, max_score, is_optional)'
      )
      .eq('establishment_id', estId)
      .eq('class_id', id)
      .order('created_at', { ascending: true });

    if (error) throw error;

    return ((data ?? []) as Array<Record<string, unknown>>).map((row) => {
      const subjectRaw = row['subjects'];
      const subject = (Array.isArray(subjectRaw) ? subjectRaw[0] : subjectRaw ?? {}) as SubjectRelationRow;
      return {
        class_subject_id: String(row['id'] ?? ''),
        class_id: String(row['class_id'] ?? ''),
        subject_id: String(row['subject_id'] ?? ''),
        subject_name: subject.name ?? 'Subject',
        subject_code: subject.code ?? null,
        subject_group: subject.subject_group ?? subject.category ?? null,
        coefficient:
          (row['coefficient_override'] as number | string | null | undefined) ?? subject.coefficient ?? null,
        max_score: subject.max_score ?? null,
        is_optional: Boolean(subject.is_optional ?? false),
        created_at: String(row['created_at'] ?? ''),
      };
    });
  }

  async getClassTeacherAssignments(id: string, establishmentId?: string): Promise<ClassTeacherRow[]> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const classRow = await this.getById(id, estId);
    if (!classRow) return [];

    const { data: assignments, error: assignmentsError } = await this.supabase.client
      .from('teacher_assignments')
      .select('id, class_id, subject_id, teacher_record_id, created_at, can_enter_grades, is_primary_teacher, status')
      .eq('establishment_id', classRow.establishment_id)
      .eq('academic_year_id', classRow.academic_year_id)
      .eq('class_id', id)
      .order('created_at', { ascending: true });

    if (assignmentsError) throw assignmentsError;

    const rows = (assignments ?? []) as Array<Record<string, unknown>>;
    if (rows.length === 0) return [];

    const subjectIds = Array.from(new Set(rows.map((row) => String(row['subject_id'] ?? '')).filter(Boolean)));
    const teacherIds = Array.from(new Set(rows.map((row) => String(row['teacher_record_id'] ?? '')).filter(Boolean)));

    const subjectMap = new Map<string, SubjectRelationRow>();
    if (subjectIds.length > 0) {
      const { data: subjects, error: subjectsError } = await this.supabase.client
        .from('subjects')
        .select('id, name, code')
        .in('id', subjectIds);

      if (subjectsError) throw subjectsError;

      for (const subject of (subjects ?? []) as Array<Record<string, unknown>>) {
        const idValue = String(subject['id'] ?? '');
        if (!idValue) continue;
        subjectMap.set(idValue, {
          id: idValue,
          name: String(subject['name'] ?? 'Subject'),
          code: (subject['code'] as string | null | undefined) ?? null,
        });
      }
    }

    const teacherMap = new Map<string, TeacherRelationRow>();
    if (teacherIds.length > 0) {
      const { data: teachers, error: teachersError } = await this.supabase.client
        .from('teacher_records')
        .select('id, full_name, employee_code')
        .in('id', teacherIds);

      if (teachersError) throw teachersError;

      for (const teacher of (teachers ?? []) as Array<Record<string, unknown>>) {
        const idValue = String(teacher['id'] ?? '');
        if (!idValue) continue;
        teacherMap.set(idValue, {
          id: idValue,
          full_name: (teacher['full_name'] as string | null | undefined) ?? null,
          employee_code: (teacher['employee_code'] as string | null | undefined) ?? null,
        });
      }
    }

    return rows.map((row) => {
      const subjectId = String(row['subject_id'] ?? '');
      const teacherRecordId = String(row['teacher_record_id'] ?? '');
      const subject = subjectMap.get(subjectId);
      const teacher = teacherMap.get(teacherRecordId);

      return {
        teacher_assignment_id: String(row['id'] ?? ''),
        class_id: String(row['class_id'] ?? ''),
        subject_id: subjectId || null,
        subject_name: subject?.name ?? null,
        teacher_record_id: teacherRecordId,
        teacher_full_name: teacher?.full_name ?? 'Teacher',
        teacher_employee_code: teacher?.employee_code ?? null,
        role: 'subject_teacher',
        can_enter_grades: typeof row['can_enter_grades'] === 'boolean' ? Boolean(row['can_enter_grades']) : null,
        is_primary_teacher: typeof row['is_primary_teacher'] === 'boolean' ? Boolean(row['is_primary_teacher']) : null,
        status: this.normalizeNullable(row['status']),
        created_at: String(row['created_at'] ?? ''),
      };
    });
  }

  async getClassRosterSummary(id: string, establishmentId?: string): Promise<{ total: number }> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { count, error } = await this.supabase.client
      .from('student_enrollments')
      .select('id', { head: true, count: 'exact' })
      .eq('establishment_id', estId)
      .eq('class_id', id);

    if (error) throw error;
    return { total: count ?? 0 };
  }

  async listAvailableStudents(
    academicYearId: string,
    classId: string,
    establishmentId?: string
  ): Promise<AvailableStudentRow[]> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const { data: enrolledRows, error: enrolledError } = await this.supabase.client
      .from('student_enrollments')
      .select('student_record_id, class_id')
      .eq('establishment_id', estId)
      .eq('academic_year_id', academicYearId);

    if (enrolledError) throw enrolledError;

    const blockedStudentIds = new Set(
      (enrolledRows ?? [])
        .filter((row) => String((row as { class_id?: string | null }).class_id ?? '') !== classId)
        .map((row) => String((row as { student_record_id?: string | null }).student_record_id ?? ''))
        .filter(Boolean)
    );

    const currentClassIds = new Set(
      (enrolledRows ?? [])
        .filter((row) => String((row as { class_id?: string | null }).class_id ?? '') === classId)
        .map((row) => String((row as { student_record_id?: string | null }).student_record_id ?? ''))
        .filter(Boolean)
    );

    const { data: students, error: studentsError } = await this.supabase.client
      .from('student_records')
      .select('id, full_name, matricule, email')
      .eq('establishment_id', estId)
      .order('full_name', { ascending: true });

    if (studentsError) throw studentsError;

    return ((students ?? []) as AvailableStudentRow[]).filter(
      (student) => !blockedStudentIds.has(student.id) && !currentClassIds.has(student.id)
    );
  }

  async enrollStudent(
    classId: string,
    academicYearId: string,
    studentRecordId: string,
    establishmentId?: string
  ): Promise<void> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { error } = await this.supabase.client.rpc('enroll_student_in_class', {
      p_establishment_id: estId,
      p_academic_year_id: academicYearId,
      p_class_id: classId,
      p_student_record_id: studentRecordId,
      p_enrollment_number: null,
    });

    if (error) throw error;
  }

  async unenrollStudent(enrollmentId: string, establishmentId?: string): Promise<void> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { error } = await this.supabase.client
      .from('student_enrollments')
      .delete()
      .eq('establishment_id', estId)
      .eq('id', enrollmentId);

    if (error) throw error;
  }

  async listRosterCandidates(
    classId: string,
    academicYearId: string,
    establishmentId?: string
  ): Promise<RosterCandidateRow[]> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const [{ data: students, error: studentsError }, { data: enrollments, error: enrollmentsError }] = await Promise.all([
      this.supabase.client
        .from('student_records')
        .select('id, full_name, matricule, email')
        .eq('establishment_id', estId)
        .order('full_name', { ascending: true }),
      this.supabase.client
        .from('student_enrollments')
        .select('id, student_record_id, class_id, academic_year_id, status, updated_at, classes(name,display_name), academic_years(name)')
        .eq('establishment_id', estId)
        .order('updated_at', { ascending: false }),
    ]);

    if (studentsError) throw studentsError;
    if (enrollmentsError) throw enrollmentsError;

    const historyByStudent = new Map<string, Array<Record<string, any>>>();
    for (const row of ((enrollments ?? []) as Array<Record<string, any>>)) {
      const key = String(row['student_record_id'] ?? '');
      if (!key) continue;
      const bucket = historyByStudent.get(key) ?? [];
      bucket.push(row);
      historyByStudent.set(key, bucket);
    }

    return ((students ?? []) as Array<Record<string, any>>).map((student) => {
      const studentId = String(student['id'] ?? '');
      const history = historyByStudent.get(studentId) ?? [];
      const activeCurrentYear = history.find((row) => String(row['academic_year_id'] ?? '') === academicYearId && String(row['status'] ?? 'active') === 'active') ?? null;
      const latest = history[0] ?? null;
      const activeClassId = activeCurrentYear ? String(activeCurrentYear['class_id'] ?? '') : '';
      const currentClassName = activeCurrentYear ? String(activeCurrentYear['classes']?.display_name ?? activeCurrentYear['classes']?.name ?? '') : '';
      const lastClassName = latest ? String(latest['classes']?.display_name ?? latest['classes']?.name ?? '') : '';
      const lastAcademicYearName = latest ? String(latest['academic_years']?.name ?? '') : '';

      let current_status: RosterCandidateStatus = 'available';
      let current_status_label = 'Ready to enroll';
      let is_assignable = true;
      let reason: string | null = null;

      if (activeCurrentYear && activeClassId === classId) {
        current_status = 'in_this_class';
        current_status_label = 'Already in this class';
        is_assignable = false;
        reason = 'This student is already enrolled in the selected class for the current academic year.';
      } else if (activeCurrentYear && activeClassId && activeClassId !== classId) {
        current_status = 'assigned_elsewhere';
        current_status_label = 'In another class';
        is_assignable = false;
        reason = `Already active in ${currentClassName || 'another class'} for this academic year.`;
      } else if (history.length > 0) {
        current_status = 'former';
        current_status_label = 'Returning student';
        is_assignable = true;
        reason = lastClassName
          ? `Previously enrolled in ${lastClassName}${lastAcademicYearName ? ` (${lastAcademicYearName})` : ''}.`
          : 'Previously enrolled in this establishment.';
      }

      return {
        id: studentId,
        full_name: String(student['full_name'] ?? 'Student'),
        matricule: this.normalizeNullable(student['matricule']),
        email: this.normalizeNullable(student['email']),
        current_status,
        current_status_label,
        current_class_id: activeClassId || null,
        current_class_name: currentClassName || null,
        last_class_name: lastClassName || null,
        last_academic_year_name: lastAcademicYearName || null,
        current_enrollment_id: activeCurrentYear ? String(activeCurrentYear['id'] ?? '') || null : null,
        is_assignable,
        reason,
      } satisfies RosterCandidateRow;
    });
  }

  async enrollStudentsBulk(
    classId: string,
    academicYearId: string,
    studentRecordIds: string[],
    establishmentId?: string
  ): Promise<{ successCount: number; failed: Array<{ studentRecordId: string; message: string }> }> {
    const uniqueIds = Array.from(new Set(studentRecordIds.map((item) => String(item ?? '').trim()).filter(Boolean)));
    const failed: Array<{ studentRecordId: string; message: string }> = [];
    let successCount = 0;

    for (const studentRecordId of uniqueIds) {
      try {
        await this.enrollStudent(classId, academicYearId, studentRecordId, establishmentId);
        successCount += 1;
      } catch (error) {
        failed.push({
          studentRecordId,
          message: String((error as { message?: string } | null)?.message ?? 'Failed to enroll student.'),
        });
      }
    }

    return { successCount, failed };
  }

}
