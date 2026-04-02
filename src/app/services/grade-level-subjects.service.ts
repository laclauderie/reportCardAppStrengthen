import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { GradeLevelRow } from '../config/grade-level.types';
import { SubjectRow } from '../config/subject.types';

export type GradeLevelSubjectAssignmentRow = {
  id: string;
  establishment_id: string;
  grade_level_id: string;
  subject_id: string;
  created_at: string;
  updated_at: string;
  subject?: SubjectRow | SubjectRow[] | null;
};

@Injectable({ providedIn: 'root' })
export class GradeLevelSubjectsService {
  constructor(private readonly supabase: SupabaseService) {}

  private resolveEstablishmentId(establishmentId?: string): string {
    const value = String(
      establishmentId ?? localStorage.getItem('rc_establishment_id') ?? ''
    ).trim();

    if (!value) {
      throw new Error('No establishment selected');
    }

    return value;
  }

  async listAssignedSubjects(
    gradeLevelId: string,
    establishmentId?: string
  ): Promise<SubjectRow[]> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const { data, error } = await this.supabase.client
      .from('grade_level_subjects')
      .select(`
        subject:subjects (*)
      `)
      .eq('establishment_id', estId)
      .eq('grade_level_id', gradeLevelId);

    if (error) throw error;

    const rows: GradeLevelSubjectAssignmentRow[] = (data ?? []) as GradeLevelSubjectAssignmentRow[];
    const subjects: SubjectRow[] = [];

    for (const row of rows) {
      const nested = row.subject;
      if (Array.isArray(nested)) {
        for (const subject of nested) {
          if (subject) {
            subjects.push(subject);
          }
        }
      } else if (nested) {
        subjects.push(nested);
      }
    }

    const deduped = new Map<string, SubjectRow>();
    for (const subject of subjects) {
      if (subject?.id) {
        deduped.set(subject.id, subject);
      }
    }

    return Array.from(deduped.values()).sort((a: SubjectRow, b: SubjectRow) =>
      a.name.localeCompare(b.name)
    );
  }

  async listAvailableSubjectsForGradeLevel(
    gradeLevel: GradeLevelRow,
    establishmentId?: string
  ): Promise<SubjectRow[]> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const assigned = await this.listAssignedSubjects(gradeLevel.id, estId);
    const assignedIds = new Set(assigned.map((s: SubjectRow) => s.id));

    const { data, error } = await this.supabase.client
      .from('subjects')
      .select('*')
      .eq('establishment_id', estId)
      .eq('education_subsystem', gradeLevel.education_subsystem)
      .eq('study_level', gradeLevel.study_level)
      .eq('is_active', true)
      .order('name', { ascending: true });

    if (error) throw error;

    return ((data ?? []) as SubjectRow[]).filter((row: SubjectRow) => !assignedIds.has(row.id));
  }

  async assignSubject(
    gradeLevelId: string,
    subjectId: string,
    establishmentId?: string
  ): Promise<GradeLevelSubjectAssignmentRow> {
    const estId = this.resolveEstablishmentId(establishmentId);

    await this.assignManySubjects(gradeLevelId, [subjectId], estId);

    const { data, error } = await this.supabase.client
      .from('grade_level_subjects')
      .select('*')
      .eq('establishment_id', estId)
      .eq('grade_level_id', gradeLevelId)
      .eq('subject_id', subjectId)
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      throw new Error('Subject was assigned but the new relation could not be reloaded.');
    }

    return data as GradeLevelSubjectAssignmentRow;
  }

  async assignManySubjects(
    gradeLevelId: string,
    subjectIds: string[],
    establishmentId?: string
  ): Promise<void> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const uniqueSubjectIds = [...new Set(subjectIds)].filter(Boolean);
    if (!uniqueSubjectIds.length) return;

    const { error: rpcError } = await this.supabase.client.rpc(
      'rpc_bulk_assign_subjects_to_grade_levels',
      {
        p_establishment_id: estId,
        p_grade_level_ids: [gradeLevelId],
        p_subject_ids: uniqueSubjectIds,
        p_skip_existing: true,
      }
    );

    if (!rpcError) {
      return;
    }

    const rows = uniqueSubjectIds.map((subjectId: string) => ({
      establishment_id: estId,
      grade_level_id: gradeLevelId,
      subject_id: subjectId,
    }));

    const { error } = await this.supabase.client
      .from('grade_level_subjects')
      .upsert(rows, {
        onConflict: 'establishment_id,grade_level_id,subject_id',
      });

    if (error) {
      if ((error as { code?: string }).code === '42501' || String((error as { message?: string }).message ?? '').includes('row-level security')) {
        throw new Error(
          'Permission denied while assigning subjects. Apply the latest grade-level-subject migration or use the RPC-enabled backend.'
        );
      }
      throw error;
    }
  }

  async unassignSubject(
    gradeLevelId: string,
    subjectId: string,
    establishmentId?: string
  ): Promise<void> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const { error } = await this.supabase.client
      .from('grade_level_subjects')
      .delete()
      .eq('establishment_id', estId)
      .eq('grade_level_id', gradeLevelId)
      .eq('subject_id', subjectId);

    if (error) throw error;
  }
}
