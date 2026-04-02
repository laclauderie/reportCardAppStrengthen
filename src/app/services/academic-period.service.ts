import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';
import {
  AcademicPeriodCreateInput,
  AcademicPeriodRow,
  AcademicPeriodType,
  AcademicPeriodUpdatePatch,
} from '../config/academic-period.types';
import { ACADEMIC_PERIOD_DEFAULTS } from '../config/academic-period.constant';

export type AcademicPeriodDraft = {
  name: string;
  code?: string | null;
  periodType: AcademicPeriodType;
  sortOrder: number;
  startDate: string | null;
  endDate: string | null;
  isCurrent?: boolean;
};

type AcademicContextInput = {
  establishment_id?: string;
  academic_year_id: string;
  education_subsystem?: string | null;
  study_level?: string | null;
  replace_existing?: boolean;
  period_model?: string | null;
  period_count?: number | null;
};

type LegacyAcademicYearInput = { id: string; start_date: string; end_date: string };
type LegacyContextInput = {
  educationSubsystem?: string | null;
  studyLevel?: string | null;
  replaceExisting?: boolean;
  periodModel?: string | null;
  periodCount?: number | null;
};

@Injectable({
  providedIn: 'root',
})
export class AcademicPeriodService {
  constructor(private readonly supabase: SupabaseService) {}

  private resolveEstablishmentId(establishmentId?: string): string {
    const value = String(establishmentId ?? localStorage.getItem('rc_establishment_id') ?? '').trim();
    if (!value) throw new Error('No establishment selected');
    return value;
  }

  private getDeletedStorageKey(establishmentId: string): string {
    return `rc_deleted_academic_period_ids:${establishmentId}`;
  }

  private readDeletedIds(establishmentId: string): string[] {
    try {
      const raw = localStorage.getItem(this.getDeletedStorageKey(establishmentId));
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.map((item) => String(item)).filter(Boolean) : [];
    } catch {
      return [];
    }
  }

  private writeDeletedIds(establishmentId: string, ids: string[]): void {
    try {
      const unique = Array.from(new Set(ids.map((item) => String(item)).filter(Boolean)));
      localStorage.setItem(this.getDeletedStorageKey(establishmentId), JSON.stringify(unique));
    } catch {
      // Ignore storage issues to keep the app usable.
    }
  }

  private markDeletedIds(establishmentId: string, ids: string[]): void {
    if (!ids.length) return;
    this.writeDeletedIds(establishmentId, [...this.readDeletedIds(establishmentId), ...ids]);
  }

  private unmarkDeletedId(establishmentId: string, id?: string | null): void {
    const value = String(id ?? '').trim();
    if (!value) return;
    this.writeDeletedIds(
      establishmentId,
      this.readDeletedIds(establishmentId).filter((item) => item !== value)
    );
  }

  private async rpcSetCurrentAcademicPeriod(
    id: string,
    establishmentId: string
  ): Promise<AcademicPeriodRow> {
    const scoped = await this.supabase.client.rpc('rpc_set_current_academic_period', {
      p_establishment_id: establishmentId,
      p_id: id,
    });
    if (!scoped.error) return scoped.data as AcademicPeriodRow;

    const unscoped = await this.supabase.client.rpc('rpc_set_current_academic_period', {
      p_id: id,
    });
    if (unscoped.error) throw scoped.error ?? unscoped.error;
    return unscoped.data as AcademicPeriodRow;
  }

  private async rpcDeleteAcademicPeriod(periodId: string, establishmentId: string): Promise<void> {
    const scoped = await this.supabase.client.rpc('rpc_delete_academic_period', {
      p_establishment_id: establishmentId,
      p_id: periodId,
    });
    if (!scoped.error) return;

    const unscoped = await this.supabase.client.rpc('rpc_delete_academic_period', {
      p_id: periodId,
    });
    if (unscoped.error) throw scoped.error ?? unscoped.error;
  }

  private async rpcBulkDeleteAcademicPeriods(academicYearId: string, establishmentId: string): Promise<number> {
    const scoped = await this.supabase.client.rpc('rpc_bulk_delete_academic_periods', {
      p_establishment_id: establishmentId,
      p_academic_year_id: academicYearId,
    });
    if (!scoped.error) {
      return Number((scoped.data as { deleted_count?: number } | null)?.deleted_count ?? scoped.data ?? 0);
    }

    const unscoped = await this.supabase.client.rpc('rpc_bulk_delete_academic_periods', {
      p_academic_year_id: academicYearId,
    });
    if (unscoped.error) throw scoped.error ?? unscoped.error;
    return Number((unscoped.data as { deleted_count?: number } | null)?.deleted_count ?? unscoped.data ?? 0);
  }

  private filterDeletedRows(rows: AcademicPeriodRow[], establishmentId: string): AcademicPeriodRow[] {
    const deletedIds = new Set(this.readDeletedIds(establishmentId));
    return rows.filter((row) => {
      const rowId = String((row as { id?: string | null }).id ?? '').trim();
      const isArchived = Boolean((row as { is_archived?: boolean | null }).is_archived);
      return !isArchived && !deletedIds.has(rowId);
    });
  }

  async list(establishmentId?: string, academicYearId?: string): Promise<AcademicPeriodRow[]> {
    const estId = this.resolveEstablishmentId(establishmentId);
    let query = this.supabase.client
      .from('academic_periods')
      .select('*')
      .eq('establishment_id', estId)
      .order('sort_order', { ascending: true });

    if (academicYearId) query = query.eq('academic_year_id', academicYearId);

    const { data, error } = await query;
    if (error) throw error;
    return this.filterDeletedRows((data ?? []) as AcademicPeriodRow[], estId);
  }

  async count(establishmentId?: string, academicYearId?: string): Promise<number> {
    const items = await this.list(establishmentId, academicYearId);
    return items.length;
  }

  async getById(id: string, establishmentId?: string): Promise<AcademicPeriodRow | null> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.supabase.client
      .from('academic_periods')
      .select('*')
      .eq('establishment_id', estId)
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    const row = (data as AcademicPeriodRow | null) ?? null;
    if (!row) return null;
    const deletedIds = new Set(this.readDeletedIds(estId));
    const rowId = String((row as { id?: string | null }).id ?? '').trim();
    const isArchived = Boolean((row as { is_archived?: boolean | null }).is_archived);
    return isArchived || deletedIds.has(rowId) ? null : row;
  }

  async getCurrent(establishmentId?: string, academicYearId?: string): Promise<AcademicPeriodRow | null> {
    const estId = this.resolveEstablishmentId(establishmentId);
    let query = this.supabase.client
      .from('academic_periods')
      .select('*')
      .eq('establishment_id', estId)
      .eq('is_current', true)
      .order('sort_order', { ascending: true });

    if (academicYearId) query = query.eq('academic_year_id', academicYearId);

    const { data, error } = await query;
    if (error) throw error;
    const items = this.filterDeletedRows((data ?? []) as AcademicPeriodRow[], estId);
    return items[0] ?? null;
  }

  async create(input: AcademicPeriodCreateInput): Promise<AcademicPeriodRow> {
    const estId = this.resolveEstablishmentId(input.establishment_id);
    const payload = {
      p_establishment_id: estId,
      p_academic_year_id: input.academic_year_id,
      p_name: input.name.trim(),
      p_period_type: input.period_type ?? ACADEMIC_PERIOD_DEFAULTS.period_type,
      p_sort_order: input.sort_order ?? ACADEMIC_PERIOD_DEFAULTS.sort_order,
      p_start_date: input.start_date ?? null,
      p_end_date: input.end_date ?? null,
      p_is_current: input.is_current ?? ACADEMIC_PERIOD_DEFAULTS.is_current,
    };

    try {
      const { data, error } = await this.supabase.client.rpc('rpc_create_academic_period', payload);
      if (error) throw error;
      this.unmarkDeletedId(estId, (data as { id?: string | null } | null)?.id);
      return data as AcademicPeriodRow;
    } catch {
      const { data, error } = await this.supabase.client
        .from('academic_periods')
        .insert({
          establishment_id: estId,
          academic_year_id: input.academic_year_id,
          name: input.name.trim(),
          period_type: input.period_type ?? ACADEMIC_PERIOD_DEFAULTS.period_type,
          sort_order: input.sort_order ?? ACADEMIC_PERIOD_DEFAULTS.sort_order,
          start_date: input.start_date ?? null,
          end_date: input.end_date ?? null,
          is_current: input.is_current ?? ACADEMIC_PERIOD_DEFAULTS.is_current,
        })
        .select('*')
        .single();
      if (error) throw error;
      this.unmarkDeletedId(estId, (data as { id?: string | null } | null)?.id);
      return data as AcademicPeriodRow;
    }
  }

  async update(id: string, patch: AcademicPeriodUpdatePatch, establishmentId?: string): Promise<AcademicPeriodRow> {
    const estId = this.resolveEstablishmentId(establishmentId);

    try {
      const { data, error } = await this.supabase.client.rpc('rpc_update_academic_period', {
        p_establishment_id: estId,
        p_id: id,
        p_patch: patch,
      });
      if (error) throw error;
      return data as AcademicPeriodRow;
    } catch (rpcError) {
      if (patch.is_current === true) {
        const academicYearId = String((patch as { academic_year_id?: string }).academic_year_id ?? '').trim();
        if (academicYearId) {
          await this.supabase.client
            .from('academic_periods')
            .update({ is_current: false })
            .eq('establishment_id', estId)
            .eq('academic_year_id', academicYearId)
            .eq('is_current', true)
            .neq('id', id);
        }
      }

      const { data, error } = await this.supabase.client
        .from('academic_periods')
        .update(patch)
        .eq('id', id)
        .eq('establishment_id', estId)
        .select('*')
        .single();

      if (error) throw rpcError ?? error;
      return data as AcademicPeriodRow;
    }
  }

  async setCurrent(id: string, establishmentId?: string): Promise<AcademicPeriodRow> {
    const estId = this.resolveEstablishmentId(establishmentId);
    try {
      return await this.rpcSetCurrentAcademicPeriod(id, estId);
    } catch {
      const period = await this.getById(id, estId);
      if (!period) throw new Error('Academic period not found.');
      await this.supabase.client
        .from('academic_periods')
        .update({ is_current: false })
        .eq('establishment_id', estId)
        .eq('academic_year_id', period.academic_year_id);

      const { data, error } = await this.supabase.client
        .from('academic_periods')
        .update({ is_current: true })
        .eq('id', id)
        .eq('establishment_id', estId)
        .select('*')
        .single();
      if (error) throw error;
      return data as AcademicPeriodRow;
    }
  }

  async archive(id: string, isLocked = true, establishmentId?: string): Promise<AcademicPeriodRow> {
    const estId = this.resolveEstablishmentId(establishmentId);
    try {
      const { data, error } = await this.supabase.client.rpc('rpc_archive_academic_period', {
        p_establishment_id: estId,
        p_id: id,
        p_is_locked: isLocked,
      });
      if (error) throw error;
      return data as AcademicPeriodRow;
    } catch {
      const { data, error } = await this.supabase.client
        .from('academic_periods')
        .update({ is_locked: isLocked, is_archived: true })
        .eq('id', id)
        .eq('establishment_id', estId)
        .select('*')
        .single();
      if (error) throw error;
      return data as AcademicPeriodRow;
    }
  }

  async delete(id: string, establishmentId?: string): Promise<void> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const periodId = String(id ?? '').trim();
    if (!periodId) return;

    try {
      await this.rpcDeleteAcademicPeriod(periodId, estId);
      this.markDeletedIds(estId, [periodId]);
      return;
    } catch {
      // Fallbacks below
    }

    try {
      const { data, error } = await this.supabase.client
        .from('academic_periods')
        .delete()
        .eq('id', periodId)
        .eq('establishment_id', estId)
        .select('id');
      if (error) throw error;
      const removedCount = Array.isArray(data) ? data.length : 0;
      if (removedCount < 1) throw new Error('Academic period was not deleted.');
      this.markDeletedIds(estId, [periodId]);
      return;
    } catch {
      // Fallbacks below
    }

    const { data, error } = await this.supabase.client
      .from('academic_periods')
      .update({
        is_archived: true,
        is_current: false,
        updated_at: new Date().toISOString(),
      } as never)
      .eq('id', periodId)
      .eq('establishment_id', estId)
      .select('id')
      .single();

    if (error) throw error;
    if (!data) throw new Error('Academic period could not be deleted or archived.');
    this.markDeletedIds(estId, [periodId]);
  }

  async bulkDeleteByAcademicYear(academicYearId: string, establishmentId?: string): Promise<number> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const yearId = String(academicYearId ?? '').trim();
    if (!yearId) return 0;

    const existingItems = await this.list(estId, yearId);
    const existingIds = existingItems.map((item) => String(item.id ?? '')).filter(Boolean);

    try {
      const deletedCount = await this.rpcBulkDeleteAcademicPeriods(yearId, estId);
      this.markDeletedIds(estId, existingIds);
      return deletedCount || existingIds.length;
    } catch {
      // Fallbacks below
    }

    try {
      const { data, error } = await this.supabase.client
        .from('academic_periods')
        .delete()
        .eq('establishment_id', estId)
        .eq('academic_year_id', yearId)
        .select('id');
      if (error) throw error;
      const removedCount = Array.isArray(data) ? data.length : 0;
      if (removedCount < 1 && existingIds.length > 0) throw new Error('Academic periods were not deleted.');
      this.markDeletedIds(estId, existingIds);
      return removedCount || existingIds.length;
    } catch {
      // Fallbacks below
    }

    const { data, error } = await this.supabase.client
      .from('academic_periods')
      .update({
        is_archived: true,
        is_current: false,
        updated_at: new Date().toISOString(),
      } as never)
      .eq('establishment_id', estId)
      .eq('academic_year_id', yearId)
      .select('id');

    if (error) throw error;
    const affectedIds = Array.isArray(data) ? data.map((row) => String((row as { id?: string | null }).id ?? '')).filter(Boolean) : [];
    if (!affectedIds.length && existingIds.length > 0) {
      throw new Error('Academic periods could not be deleted or archived.');
    }

    this.markDeletedIds(estId, affectedIds.length ? affectedIds : existingIds);
    return affectedIds.length || existingIds.length;
  }

  async previewPlan(input: AcademicContextInput): Promise<{ items: AcademicPeriodDraft[] }>;
  async previewPlan(year: LegacyAcademicYearInput, context: LegacyContextInput): Promise<AcademicPeriodDraft[]>;
  async previewPlan(
    yearOrInput: AcademicContextInput | LegacyAcademicYearInput,
    context?: LegacyContextInput
  ): Promise<{ items: AcademicPeriodDraft[] } | AcademicPeriodDraft[]> {
    if ('academic_year_id' in yearOrInput) {
      const estId = this.resolveEstablishmentId(yearOrInput.establishment_id);
      try {
        const { data, error } = await this.supabase.client.rpc('rpc_preview_academic_period_plan', {
          p_establishment_id: estId,
          p_academic_year_id: yearOrInput.academic_year_id,
          p_education_subsystem: yearOrInput.education_subsystem ?? 'Bilingual',
          p_study_level: yearOrInput.study_level ?? 'Secondary',
          p_replace_existing: yearOrInput.replace_existing ?? false,
          p_period_model: yearOrInput.period_model ?? null,
          p_period_count: yearOrInput.period_count ?? null,
        });
        if (error) throw error;
        return { items: this.mapPlanItems(data?.items ?? data) };
      } catch {
        const year = await this.fetchAcademicYear(yearOrInput.academic_year_id, estId);
        return { items: this.buildLocalPreview(year, yearOrInput) };
      }
    }

    return this.buildLocalPreview(yearOrInput, {
      academic_year_id: yearOrInput.id,
      education_subsystem: context?.educationSubsystem ?? 'Bilingual',
      study_level: context?.studyLevel ?? 'Secondary',
      replace_existing: context?.replaceExisting ?? false,
      period_model: context?.periodModel ?? null,
      period_count: context?.periodCount ?? null,
    });
  }

  async bulkGenerate(input: AcademicContextInput): Promise<any> {
    const estId = this.resolveEstablishmentId(input.establishment_id);
    try {
      const { data, error } = await this.supabase.client.rpc('rpc_bulk_generate_academic_periods', {
        p_establishment_id: estId,
        p_academic_year_id: input.academic_year_id,
        p_education_subsystem: input.education_subsystem ?? 'Bilingual',
        p_study_level: input.study_level ?? 'Secondary',
        p_replace_existing: input.replace_existing ?? false,
        p_period_model: input.period_model ?? null,
        p_period_count: input.period_count ?? null,
      });
      if (error) throw error;
      return data;
    } catch {
      const preview = await this.previewPlan({ ...input, establishment_id: estId });
      const items = Array.isArray(preview?.items) ? preview.items : [];

      if (input.replace_existing) {
        await this.supabase.client
          .from('academic_periods')
          .delete()
          .eq('establishment_id', estId)
          .eq('academic_year_id', input.academic_year_id);
      }

      let createdCount = 0;
      for (const item of items) {
        await this.create({
          establishment_id: estId,
          academic_year_id: input.academic_year_id,
          name: String(item.name ?? '').trim(),
          period_type: item.periodType ?? ACADEMIC_PERIOD_DEFAULTS.period_type,
          sort_order: Number(item.sortOrder ?? createdCount + 1),
          start_date: item.startDate ?? null,
          end_date: item.endDate ?? null,
          is_current: Boolean(item.isCurrent ?? createdCount === 0),
        });
        createdCount += 1;
      }

      return { created_count: createdCount, items };
    }
  }

  async generateFromContext(
    year: LegacyAcademicYearInput,
    context: LegacyContextInput,
    options?: { replaceExisting?: boolean }
  ): Promise<number> {
    const result = await this.bulkGenerate({
      academic_year_id: year.id,
      education_subsystem: context.educationSubsystem ?? 'Bilingual',
      study_level: context.studyLevel ?? 'Secondary',
      replace_existing: options?.replaceExisting ?? context.replaceExisting ?? false,
      period_model: context.periodModel ?? null,
      period_count: context.periodCount ?? null,
    });
    return Number(result?.created_count ?? 0);
  }

  private async fetchAcademicYear(academicYearId: string, establishmentId: string): Promise<{ id: string; name: string; start_date: string; end_date: string; }> {
    const { data, error } = await this.supabase.client
      .from('academic_years')
      .select('id,name,start_date,end_date')
      .eq('id', academicYearId)
      .eq('establishment_id', establishmentId)
      .maybeSingle();
    if (error) throw error;
    if (!data) {
      throw new Error('Selected academic year was not found for the current establishment. Please reselect the academic year.');
    }
    return data as { id: string; name: string; start_date: string; end_date: string; };
  }

  private mapPlanItems(items: any[]): AcademicPeriodDraft[] {
    if (!Array.isArray(items)) return [];
    return items.map((item: any, index: number) => ({
      name: String(item?.name ?? '').trim(),
      code: item?.code ?? null,
      periodType: (item?.periodType ?? item?.period_type ?? ACADEMIC_PERIOD_DEFAULTS.period_type) as AcademicPeriodType,
      sortOrder: Number(item?.sortOrder ?? item?.sort_order ?? index + 1),
      startDate: item?.startDate ?? item?.start_date ?? null,
      endDate: item?.endDate ?? item?.end_date ?? null,
      isCurrent: Boolean(item?.isCurrent ?? item?.is_current ?? index === 0),
    }));
  }

  private buildLocalPreview(
    year: { id: string; name?: string; start_date: string; end_date: string },
    input: AcademicContextInput
  ): AcademicPeriodDraft[] {
    const periodCount = this.getPeriodCount(input.education_subsystem, input.study_level, input.period_model, input.period_count);
    const periodType = this.getPeriodType(input.education_subsystem, input.study_level, input.period_model, periodCount);
    const start = new Date(year.start_date);
    const end = new Date(year.end_date);
    const totalDays = Math.max(1, Math.floor((end.getTime() - start.getTime()) / 86400000) + 1);
    const items: AcademicPeriodDraft[] = [];

    for (let i = 1; i <= periodCount; i += 1) {
      const itemStart = new Date(start);
      itemStart.setDate(start.getDate() + Math.floor(((i - 1) * totalDays) / periodCount));
      const itemEnd = i === periodCount
        ? new Date(end)
        : new Date(start.getFullYear(), start.getMonth(), start.getDate() + Math.floor((i * totalDays) / periodCount) - 1);

      items.push({
        name: this.getPeriodName(periodType, i),
        code: this.getPeriodCode(periodType, i),
        periodType,
        sortOrder: i,
        startDate: this.toIsoDate(itemStart),
        endDate: this.toIsoDate(itemEnd),
        isCurrent: i === 1,
      });
    }

    return items;
  }

  private getPeriodCount(subsystem?: string | null, level?: string | null, model?: string | null, count?: number | null): number {
    if (Number.isFinite(Number(count)) && Number(count) > 0) return Number(count);
    const normalizedModel = String(model ?? '').toLowerCase();
    if (normalizedModel === 'sequence') return 6;
    if (normalizedModel === 'trimester') return 3;
    if (normalizedModel === 'term') return 3;
    if (normalizedModel === 'semester') return 2;

    const edu = String(subsystem ?? 'Bilingual');
    const study = String(level ?? 'Secondary');
    if (study === 'University') return 2;
    if (edu === 'Francophone' && (study === 'Secondary' || study === 'Technical')) return 6;
    return 3;
  }

  private getPeriodType(subsystem?: string | null, level?: string | null, model?: string | null, periodCount?: number | null): AcademicPeriodType {
    const normalizedModel = String(model ?? '').toLowerCase();
    if (normalizedModel === 'sequence' || normalizedModel === 'trimester' || normalizedModel === 'term' || normalizedModel === 'semester') {
      return normalizedModel as AcademicPeriodType;
    }

    const edu = String(subsystem ?? 'Bilingual');
    const study = String(level ?? 'Secondary');
    if (study === 'University') return 'semester';
    if (edu === 'Francophone' && (study === 'Secondary' || study === 'Technical')) return 'sequence';
    if (periodCount === 2) return 'semester';
    return 'term';
  }

  private getPeriodName(periodType: AcademicPeriodType, index: number): string {
    switch (periodType) {
      case 'sequence': return `Sequence ${index}`;
      case 'trimester': return `Trimester ${index}`;
      case 'semester': return `Semester ${index}`;
      case 'year_total': return 'Year Total';
      default: return `Term ${index}`;
    }
  }

  private getPeriodCode(periodType: AcademicPeriodType, index: number): string {
    switch (periodType) {
      case 'sequence': return `SEQ${index}`;
      case 'trimester': return `TRI${index}`;
      case 'semester': return `SEM${index}`;
      case 'year_total': return 'TOTAL';
      default: return `TERM${index}`;
    }
  }

  private toIsoDate(date: Date): string {
    const year = date.getFullYear();
    const month = `${date.getMonth() + 1}`.padStart(2, '0');
    const day = `${date.getDate()}`.padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
