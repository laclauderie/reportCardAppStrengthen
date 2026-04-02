import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { ParentCreateInput, ParentRow, ParentUpdatePatch } from '../config/parents.types';
import { PARENT_DEFAULTS } from '../config/parents.constant';

@Injectable({
  providedIn: 'root',
})
export class ParentsService {
  constructor(private readonly supabase: SupabaseService) {}

  private resolveEstablishmentId(establishmentId?: string): string {
    const value = String(establishmentId ?? localStorage.getItem('rc_establishment_id') ?? '').trim();
    if (!value) throw new Error('No establishment selected');
    return value;
  }

  async list(establishmentId?: string): Promise<ParentRow[]> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.supabase.client
      .from('parent_records')
      .select('*')
      .eq('establishment_id', estId)
      .order('full_name', { ascending: true });

    if (error) throw error;
    return (data ?? []) as ParentRow[];
  }

  async count(establishmentId?: string): Promise<number> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { count, error } = await this.supabase.client
      .from('parent_records')
      .select('id', { count: 'exact', head: true })
      .eq('establishment_id', estId);

    if (error) throw error;
    return count ?? 0;
  }

  async getById(id: string, establishmentId?: string): Promise<ParentRow | null> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.supabase.client
      .from('parent_records')
      .select('*')
      .eq('establishment_id', estId)
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    return (data as ParentRow | null) ?? null;
  }

  async create(input: ParentCreateInput): Promise<ParentRow> {
    const estId = this.resolveEstablishmentId(input.establishment_id);
    const { data, error } = await this.supabase.client.rpc('rpc_create_parent_record', {
      p_establishment_id: estId,
      p_full_name: input.full_name.trim(),
      p_email: input.email ?? null,
      p_phone: input.phone ?? null,
      p_whatsapp_number: input.whatsapp_number ?? null,
      p_alternate_phone: input.alternate_phone ?? null,
      p_address: input.address ?? null,
      p_occupation: input.occupation ?? null,
      p_preferred_contact_channel:
        input.preferred_contact_channel ?? PARENT_DEFAULTS.preferred_contact_channel,
      p_notes: input.notes ?? null,
    });

    if (error) throw error;
    return data as ParentRow;
  }

  async update(id: string, patch: ParentUpdatePatch, establishmentId?: string): Promise<ParentRow> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.supabase.client
      .from('parent_records')
      .update(patch)
      .eq('id', id)
      .eq('establishment_id', estId)
      .select('*')
      .single();

    if (error) throw error;
    return data as ParentRow;
  }
}
