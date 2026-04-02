import { Injectable } from '@angular/core';
import { PostgrestError } from '@supabase/supabase-js';
import { SupabaseService } from './supabase.service';
import {
  AcademicYearCreateInput,
  AcademicYearRow,
  AcademicYearUpdatePatch,
} from '../config/academic-year.types';
import { ACADEMIC_YEAR_DEFAULTS } from '../config/academic-year.constant';

@Injectable({
  providedIn: 'root',
})
export class AcademicYearService {
  constructor(private readonly supabase: SupabaseService) {}

  private resolveEstablishmentId(establishmentId?: string): string {
    const value = String(establishmentId ?? localStorage.getItem('rc_establishment_id') ?? '').trim();
    if (!value) throw new Error('No establishment selected');
    return value;
  }

  private async rpcSingle<T>(fn: string, payload: Record<string, unknown>): Promise<T> {
    const { data, error } = await this.supabase.client.rpc(fn, payload);
    if (error) throw error;
    return data as T;
  }

  private async fallbackUpdate(
    id: string,
    patch: AcademicYearUpdatePatch,
    establishmentId?: string
  ): Promise<AcademicYearRow> {
    const estId = this.resolveEstablishmentId(establishmentId);

    if (patch.is_current === true) {
      await this.supabase.client
        .from('academic_years')
        .update({ is_current: false })
        .eq('establishment_id', estId)
        .eq('is_current', true)
        .neq('id', id);
    }

    const { data, error } = await this.supabase.client
      .from('academic_years')
      .update(patch)
      .eq('id', id)
      .eq('establishment_id', estId)
      .select('*')
      .single();

    if (error) throw error;
    return data as AcademicYearRow;
  }

  private isRpcAuthContextError(error: unknown): boolean {
    const message = String((error as PostgrestError | Error | null)?.message ?? '').toLowerCase();
    return message.includes('authentication required');
  }

  async list(establishmentId?: string): Promise<AcademicYearRow[]> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.supabase.client
      .from('academic_years')
      .select('*')
      .eq('establishment_id', estId)
      .order('start_date', { ascending: false });

    if (error) throw error;
    return (data ?? []) as AcademicYearRow[];
  }

  async count(establishmentId?: string): Promise<number> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { count, error } = await this.supabase.client
      .from('academic_years')
      .select('id', { count: 'exact', head: true })
      .eq('establishment_id', estId);

    if (error) throw error;
    return count ?? 0;
  }

  async getById(id: string, establishmentId?: string): Promise<AcademicYearRow | null> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.supabase.client
      .from('academic_years')
      .select('*')
      .eq('establishment_id', estId)
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    return (data as AcademicYearRow | null) ?? null;
  }

  async getCurrent(establishmentId?: string): Promise<AcademicYearRow | null> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.supabase.client
      .from('academic_years')
      .select('*')
      .eq('establishment_id', estId)
      .eq('is_current', true)
      .maybeSingle();

    if (error) throw error;
    return (data as AcademicYearRow | null) ?? null;
  }

  async create(input: AcademicYearCreateInput): Promise<AcademicYearRow> {
    const estId = this.resolveEstablishmentId(input.establishment_id);
    const payload = {
      p_establishment_id: estId,
      p_name: input.name.trim(),
      p_start_date: input.start_date,
      p_end_date: input.end_date,
      p_is_current: input.is_current ?? ACADEMIC_YEAR_DEFAULTS.is_current,
    };

    const created = await this.rpcSingle<AcademicYearRow | string>('rpc_create_academic_year', payload);
    if (typeof created === 'string') {
      const row = await this.getById(created, estId);
      if (!row) throw new Error('Academic year created, but it could not be loaded afterwards.');
      return row;
    }

    return created as AcademicYearRow;
  }

  async update(id: string, patch: AcademicYearUpdatePatch, establishmentId?: string): Promise<AcademicYearRow> {
    const estId = this.resolveEstablishmentId(establishmentId);

    try {
      return await this.rpcSingle<AcademicYearRow>('rpc_update_academic_year', {
        p_establishment_id: estId,
        p_id: id,
        p_patch: patch,
      });
    } catch (error) {
      if (!this.isRpcAuthContextError(error)) throw error;
      return this.fallbackUpdate(id, patch, estId);
    }
  }

  async setCurrent(id: string, establishmentId?: string): Promise<AcademicYearRow> {
    const estId = this.resolveEstablishmentId(establishmentId);

    try {
      return await this.rpcSingle<AcademicYearRow>('rpc_set_current_academic_year', {
        p_establishment_id: estId,
        p_id: id,
      });
    } catch (error) {
      if (!this.isRpcAuthContextError(error)) throw error;
      return this.fallbackUpdate(id, { is_current: true }, estId);
    }
  }

  async archive(id: string, isClosed = true, establishmentId?: string): Promise<AcademicYearRow> {
    const estId = this.resolveEstablishmentId(establishmentId);

    try {
      return await this.rpcSingle<AcademicYearRow>('rpc_archive_academic_year', {
        p_establishment_id: estId,
        p_id: id,
        p_is_closed: isClosed,
      });
    } catch (error) {
      if (!this.isRpcAuthContextError(error)) throw error;
      return this.fallbackUpdate(id, { is_closed: isClosed }, estId);
    }
  }
}
