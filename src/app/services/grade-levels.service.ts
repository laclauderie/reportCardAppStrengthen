import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';
import {
  GradeLevelCreateInput,
  GradeLevelRow,
  GradeLevelStudyLevel,
  GradeLevelUpdatePatch,
} from '../config/grade-level.types';
import { GRADE_LEVEL_DEFAULTS } from '../config/grade-level.constant';

export interface GradeLevelDeleteResult {
  removedCount: number;
  fallbackDeactivated: boolean;
}

@Injectable({ providedIn: 'root' })
export class GradeLevelsService {
  constructor(private readonly supabase: SupabaseService) {}

  private resolveEstablishmentId(establishmentId?: string): string {
    const value = String(establishmentId ?? localStorage.getItem('rc_establishment_id') ?? '').trim();
    if (!value) throw new Error('No establishment selected');
    return value;
  }

  private normalizeStudyLevel(value?: GradeLevelStudyLevel | null): GradeLevelStudyLevel {
    if (value === 'Secondary1' || value === 'Secondary2') return 'Secondary';
    return (value ?? GRADE_LEVEL_DEFAULTS.study_level) as GradeLevelStudyLevel;
  }

  private normalizeInput(input: GradeLevelCreateInput): GradeLevelCreateInput {
    return {
      ...input,
      name: String(input.name ?? '').trim(),
      code: String(input.code ?? '').trim() || null,
      education_subsystem: input.education_subsystem ?? GRADE_LEVEL_DEFAULTS.education_subsystem,
      study_level: this.normalizeStudyLevel(input.study_level),
      cycle_stage: Number(input.cycle_stage ?? GRADE_LEVEL_DEFAULTS.cycle_stage),
      sort_order: Number(input.sort_order ?? GRADE_LEVEL_DEFAULTS.sort_order),
      is_terminal_class: Boolean(input.is_terminal_class ?? GRADE_LEVEL_DEFAULTS.is_terminal_class),
      is_active: Boolean(input.is_active ?? GRADE_LEVEL_DEFAULTS.is_active),
    };
  }

  async list(establishmentId?: string): Promise<GradeLevelRow[]> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.supabase.client
      .from('grade_levels')
      .select('*')
      .eq('establishment_id', estId)
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true });

    if (error) throw error;
    return (data ?? []) as GradeLevelRow[];
  }

  async count(establishmentId?: string): Promise<number> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { count, error } = await this.supabase.client
      .from('grade_levels')
      .select('id', { count: 'exact', head: true })
      .eq('establishment_id', estId);

    if (error) throw error;
    return count ?? 0;
  }

  async getById(id: string, establishmentId?: string): Promise<GradeLevelRow | null> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.supabase.client
      .from('grade_levels')
      .select('*')
      .eq('establishment_id', estId)
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    return (data as GradeLevelRow | null) ?? null;
  }

  async create(input: GradeLevelCreateInput): Promise<GradeLevelRow> {
    const normalized = this.normalizeInput(input);
    const estId = this.resolveEstablishmentId(normalized.establishment_id);
    const { data, error } = await this.supabase.client.rpc('rpc_create_grade_level', {
      p_establishment_id: estId,
      p_name: normalized.name,
      p_education_subsystem: normalized.education_subsystem,
      p_study_level: normalized.study_level,
      p_code: normalized.code ?? null,
      p_cycle_stage: normalized.cycle_stage,
      p_sort_order: normalized.sort_order,
      p_is_terminal_class: normalized.is_terminal_class,
      p_is_active: normalized.is_active,
    });

    if (error) throw error;
    return data as GradeLevelRow;
  }

  async bulkCreate(inputs: GradeLevelCreateInput[], establishmentId?: string): Promise<number> {
    const rows = inputs
      .map((input: GradeLevelCreateInput) => this.normalizeInput(input))
      .filter((input: GradeLevelCreateInput) => !!input.name);

    if (!rows.length) return 0;

    const estId = this.resolveEstablishmentId(establishmentId ?? rows[0]?.establishment_id);

    try {
      const { data, error } = await this.supabase.client.rpc('rpc_bulk_generate_grade_levels', {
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

  async update(id: string, patch: GradeLevelUpdatePatch, establishmentId?: string): Promise<GradeLevelRow> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const normalizedPatch: GradeLevelUpdatePatch = {
      ...patch,
      study_level: patch.study_level ? this.normalizeStudyLevel(patch.study_level) : patch.study_level,
    };

    try {
      const { data, error } = await this.supabase.client.rpc('rpc_update_grade_level', {
        p_establishment_id: estId,
        p_id: id,
        p_patch: normalizedPatch,
      });

      if (error) throw error;
      return data as GradeLevelRow;
    } catch (rpcError) {
      const { data, error } = await this.supabase.client
        .from('grade_levels')
        .update(normalizedPatch)
        .eq('establishment_id', estId)
        .eq('id', id)
        .select('*')
        .single();

      if (error) throw rpcError ?? error;
      return data as GradeLevelRow;
    }
  }

  async deactivate(id: string, isActive = false, establishmentId?: string): Promise<GradeLevelRow> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.supabase.client.rpc('rpc_deactivate_grade_level', {
      p_establishment_id: estId,
      p_id: id,
      p_is_active: isActive,
    });

    if (error) throw error;
    return data as GradeLevelRow;
  }


  private async rpcDeleteGradeLevel(id: string, establishmentId: string): Promise<number> {
    const scoped = await this.supabase.client.rpc('rpc_delete_grade_level', {
      p_establishment_id: establishmentId,
      p_id: id,
    });
    if (!scoped.error) return Number(scoped.data ?? 1);

    const unscoped = await this.supabase.client.rpc('rpc_delete_grade_level', {
      p_id: id,
    });
    if (unscoped.error) throw scoped.error ?? unscoped.error;
    return Number(unscoped.data ?? 1);
  }

  private async rpcDeleteGradeLevelLadder(
    establishmentId: string,
    educationSubsystem: string,
    studyLevel: string,
    anchorGradeLevelId?: string
  ): Promise<number> {
    const scoped = await this.supabase.client.rpc('rpc_delete_grade_level_ladder', {
      p_establishment_id: establishmentId,
      p_education_subsystem: educationSubsystem,
      p_study_level: studyLevel,
    });
    if (!scoped.error) return Number(scoped.data ?? 0);

    if (anchorGradeLevelId) {
      const unscoped = await this.supabase.client.rpc('rpc_delete_grade_level_ladder', {
        p_id: anchorGradeLevelId,
      });
      if (!unscoped.error) return Number(unscoped.data ?? 0);
      throw scoped.error ?? unscoped.error;
    }

    throw scoped.error;
  }

  async delete(id: string, establishmentId?: string): Promise<GradeLevelDeleteResult> {
    const estId = this.resolveEstablishmentId(establishmentId);

    try {
      const removedCount = await this.rpcDeleteGradeLevel(id, estId);
      return {
        removedCount: removedCount || 1,
        fallbackDeactivated: false,
      };
    } catch {
      try {
        const { data, error } = await this.supabase.client
          .from('grade_levels')
          .delete()
          .eq('establishment_id', estId)
          .eq('id', id)
          .select('id');

        if (error) throw error;
        const removedCount = Array.isArray(data) ? data.length : 0;
        if (removedCount < 1) throw new Error('Grade level was not deleted.');
        return {
          removedCount,
          fallbackDeactivated: false,
        };
      } catch {
        await this.deactivate(id, false, estId);
        return {
          removedCount: 1,
          fallbackDeactivated: true,
        };
      }
    }
  }

  async deleteLadder(
    educationSubsystem: string,
    studyLevel: string,
    establishmentId?: string
  ): Promise<GradeLevelDeleteResult> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const subsystem = String(educationSubsystem ?? '').trim();
    const level = String(studyLevel ?? '').trim();

    if (!subsystem || !level) {
      throw new Error('Education system and study level are required.');
    }

    const rows = (await this.list(estId))
      .filter((row) => String(row.education_subsystem ?? '').trim() === subsystem)
      .filter((row) => String(row.study_level ?? '').trim() === level);

    if (!rows.length) {
      return {
        removedCount: 0,
        fallbackDeactivated: false,
      };
    }

    try {
      const removedCount = await this.rpcDeleteGradeLevelLadder(estId, subsystem, level, rows[0]?.id);
      return {
        removedCount: removedCount || rows.length,
        fallbackDeactivated: false,
      };
    } catch {
      try {
        const ids = rows.map((row) => row.id).filter(Boolean);
        const { data, error } = await this.supabase.client
          .from('grade_levels')
          .delete()
          .eq('establishment_id', estId)
          .in('id', ids)
          .select('id');

        if (error) throw error;
        const removedCount = Array.isArray(data) ? data.length : 0;
        if (removedCount < 1) throw new Error('Grade level ladder was not deleted.');
        return {
          removedCount,
          fallbackDeactivated: false,
        };
      } catch {
        for (const row of rows) {
          await this.deactivate(row.id, false, estId);
        }
        return {
          removedCount: rows.length,
          fallbackDeactivated: true,
        };
      }
    }
  }
}
