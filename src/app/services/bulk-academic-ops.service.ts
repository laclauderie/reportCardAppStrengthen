import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';

export type BulkGradeRow = {
  student_enrollment_id: string;
  score?: number | null;
  is_absent?: boolean;
  is_excused?: boolean;
  teacher_comment?: string | null;
};

@Injectable({ providedIn: 'root' })
export class BulkAcademicOpsService {
  constructor(private readonly supabase: SupabaseService) {}

  private resolveEstablishmentId(establishmentId?: string): string {
    const value = String(establishmentId ?? localStorage.getItem('rc_establishment_id') ?? '').trim();
    if (!value) throw new Error('No establishment selected');
    return value;
  }

  async bulkAssignSubjectsMatrix(
    academicYearId: string,
    assignments: Array<{ class_id: string; subject_id: string; coefficient_override?: number | null }>,
    establishmentId?: string
  ): Promise<number> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const { data, error } = await this.supabase.client.rpc('bulk_assign_subjects_matrix', {
      p_establishment_id: estId,
      p_academic_year_id: academicYearId,
      p_assignments: assignments,
      p_skip_existing: true,
    });

    if (error) throw error;
    return Number(data ?? 0);
  }

  async bulkAssignTeachers(
    academicYearId: string,
    assignments: Array<{
      teacher_record_id: string;
      class_id: string;
      subject_id: string;
      is_primary_teacher?: boolean;
      can_enter_grades?: boolean;
    }>,
    establishmentId?: string
  ): Promise<number> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const { data, error } = await this.supabase.client.rpc('bulk_assign_teachers_to_class_subjects', {
      p_establishment_id: estId,
      p_academic_year_id: academicYearId,
      p_assignments: assignments,
      p_skip_existing: true,
    });

    if (error) throw error;
    return Number(data ?? 0);
  }

  async bulkSaveAssessmentScores(
    assessmentId: string,
    rows: BulkGradeRow[]
  ): Promise<number> {
    const payload = rows.map((row) => ({
      student_enrollment_id: row.student_enrollment_id,
      score: row.score ?? null,
      is_absent: !!row.is_absent,
      is_excused: !!row.is_excused,
      teacher_comment: row.teacher_comment ?? null,
    }));

    try {
      const { data, error } = await this.supabase.client.rpc('teacher_bulk_upsert_assessment_scores', {
        p_assessment_id: assessmentId,
        p_scores: payload,
      });

      if (error) throw error;
      return Number(data ?? rows.length);
    } catch {
      let count = 0;
      for (const row of rows) {
        const { error } = await this.supabase.client.rpc('teacher_upsert_assessment_score', {
          p_assessment_id: assessmentId,
          p_student_enrollment_id: row.student_enrollment_id,
          p_score: row.score ?? null,
          p_is_absent: !!row.is_absent,
          p_is_excused: !!row.is_excused,
          p_teacher_comment: row.teacher_comment ?? null,
        });

        if (error) throw error;
        count += 1;
      }
      return count;
    }
  }

  parseDelimitedGradeRows(raw: string): BulkGradeRow[] {
    return raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [student_enrollment_id, score, is_absent, is_excused, teacher_comment] =
          line.split('\t').length > 1 ? line.split('\t') : line.split(',');

        return {
          student_enrollment_id: String(student_enrollment_id ?? '').trim(),
          score: score === undefined || score === '' ? null : Number(score),
          is_absent: this.toBoolean(is_absent),
          is_excused: this.toBoolean(is_excused),
          teacher_comment: String(teacher_comment ?? '').trim() || null,
        };
      })
      .filter((row) => row.student_enrollment_id);
  }

  private toBoolean(value: unknown): boolean {
    const normalized = String(value ?? '').trim().toLowerCase();
    return ['1', 'true', 'yes', 'y', 'oui'].includes(normalized);
  }
}