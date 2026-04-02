import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { SubjectCreateInput, SubjectRow, SubjectUpdatePatch } from '../config/subject.types';
import { SUBJECT_DEFAULTS } from '../config/subject.constant';

@Injectable({ providedIn: 'root' })
export class SubjectsService {
  constructor(private readonly supabase: SupabaseService) {}

  private resolveEstablishmentId(establishmentId?: string): string {
    const value = String(establishmentId ?? localStorage.getItem('rc_establishment_id') ?? '').trim();
    if (!value) throw new Error('No establishment selected');
    return value;
  }

  private normalizeInput(input: SubjectCreateInput): SubjectCreateInput {
    return {
      ...input,
      name: String(input.name ?? '').trim(),
      code: String(input.code ?? '').trim() || null,
      education_subsystem: input.education_subsystem ?? SUBJECT_DEFAULTS.education_subsystem,
      study_level: input.study_level ?? SUBJECT_DEFAULTS.study_level,
      subject_group: String(input.subject_group ?? '').trim() || null,
      coefficient: Number(input.coefficient ?? SUBJECT_DEFAULTS.coefficient),
      max_score: Number(input.max_score ?? SUBJECT_DEFAULTS.max_score),
      is_optional: Boolean(input.is_optional ?? SUBJECT_DEFAULTS.is_optional),
      is_active: Boolean(input.is_active ?? SUBJECT_DEFAULTS.is_active),
    };
  }

  async list(establishmentId?: string): Promise<SubjectRow[]> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.supabase.client
      .from('subjects')
      .select('*')
      .eq('establishment_id', estId)
      .order('study_level', { ascending: true })
      .order('name', { ascending: true });

    if (error) throw error;
    return (data ?? []) as SubjectRow[];
  }

  async count(establishmentId?: string): Promise<number> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { count, error } = await this.supabase.client
      .from('subjects')
      .select('id', { count: 'exact', head: true })
      .eq('establishment_id', estId);

    if (error) throw error;
    return count ?? 0;
  }

  async getById(id: string, establishmentId?: string): Promise<SubjectRow | null> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.supabase.client
      .from('subjects')
      .select('*')
      .eq('establishment_id', estId)
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    return (data as SubjectRow | null) ?? null;
  }

  async create(input: SubjectCreateInput): Promise<SubjectRow> {
    const normalized = this.normalizeInput(input);
    const estId = this.resolveEstablishmentId(normalized.establishment_id);
    const { data, error } = await this.supabase.client.rpc('rpc_create_subject', {
      p_establishment_id: estId,
      p_name: normalized.name,
      p_education_subsystem: normalized.education_subsystem,
      p_study_level: normalized.study_level,
      p_code: normalized.code ?? null,
      p_subject_group: normalized.subject_group ?? null,
      p_coefficient: normalized.coefficient,
      p_max_score: normalized.max_score,
      p_is_optional: normalized.is_optional,
    });

    if (error) throw error;
    return data as SubjectRow;
  }

  async bulkCreate(inputs: SubjectCreateInput[], establishmentId?: string): Promise<number> {
    const rows = inputs
      .map((input: SubjectCreateInput) => this.normalizeInput(input))
      .filter((input: SubjectCreateInput) => !!input.name);

    if (!rows.length) return 0;

    const estId = this.resolveEstablishmentId(establishmentId ?? rows[0]?.establishment_id);

    try {
      const { data, error } = await this.supabase.client.rpc('rpc_bulk_generate_subjects', {
        p_establishment_id: estId,
        p_rows: rows,
      });

      if (error) throw error;
      return Number(data ?? rows.length);
    } catch {
      let created = 0;
      for (const row of rows) {
        await this.create({ ...row, establishment_id: estId });
        created += 1;
      }
      return created;
    }
  }

  async update(id: string, patch: SubjectUpdatePatch, establishmentId?: string): Promise<SubjectRow> {
    const estId = this.resolveEstablishmentId(establishmentId);

    try {
      const { data, error } = await this.supabase.client.rpc('rpc_update_subject', {
        p_establishment_id: estId,
        p_id: id,
        p_patch: patch,
      });

      if (error) throw error;
      return data as SubjectRow;
    } catch (rpcError) {
      const { data, error } = await this.supabase.client
        .from('subjects')
        .update(patch)
        .eq('establishment_id', estId)
        .eq('id', id)
        .select('*')
        .single();

      if (error) throw rpcError ?? error;
      return data as SubjectRow;
    }
  }

  async deactivate(id: string, isActive = false, establishmentId?: string): Promise<SubjectRow> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.supabase.client.rpc('rpc_deactivate_subject', {
      p_establishment_id: estId,
      p_id: id,
      p_is_active: isActive,
    });

    if (error) throw error;
    return data as SubjectRow;
  }
}
