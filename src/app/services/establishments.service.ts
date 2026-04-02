import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';

export type EstablishmentRow = {
  id: string;
  name: string;
  education_system: string;
  created_at: string;
  updated_at?: string | null;

  code?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  region?: string | null;
  country?: string | null;
  website?: string | null;
  logo_url?: string | null;
  description?: string | null;
  is_active?: boolean | null;

  system_code?: string | null;
  language_preference?: 'fr' | 'en' | null;
  is_suspended?: boolean;
  suspended_reason?: string | null;
};

export type EstablishmentUpdatePatch = Partial<{
  name: string;
  education_system: string;
  code: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
  website: string | null;
  logo_url: string | null;
  description: string | null;
  is_active: boolean | null;
  system_code: string | null;
  language_preference: 'fr' | 'en' | null;
  is_suspended: boolean;
  suspended_reason: string | null;
}>;

type MembershipLite = { role: string; establishment_id: string | null };

@Injectable({ providedIn: 'root' })
export class EstablishmentsService {
  constructor(private readonly supabase: SupabaseService) {}

  async listAll(): Promise<EstablishmentRow[]> {
    const { data, error } = await this.supabase.client
      .from('establishments')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data ?? []) as EstablishmentRow[];
  }

  async listScoped(): Promise<EstablishmentRow[]> {
    const user = await this.getCurrentUser();
    if (!user) return [];

    const memberships = await this.getCurrentMemberships(user.id);
    if (!memberships.length) {
      return this.listScopedViaRpc();
    }

    const roles = new Set(memberships.map((m) => m.role));

    if (roles.has('PlatformCreator')) {
      return this.listAll();
    }

    if (roles.has('AdministratorGlobal')) {
      const rpcRows = await this.listScopedViaRpc();
      if (rpcRows.length) return rpcRows;

      const scopeIds = await this.getGlobalAdminScopeIds(user.id);
      if (scopeIds.length) return this.listByIds(scopeIds);
      return [];
    }

    const establishmentIds = Array.from(
      new Set(memberships.map((m) => m.establishment_id).filter((id): id is string => !!id))
    );

    if (establishmentIds.length) {
      const directRows = await this.listByIds(establishmentIds);
      if (directRows.length) return directRows;

      const rpcRows = await this.listScopedViaRpc();
      if (rpcRows.length) {
        const allowedIds = new Set(establishmentIds.map((id) => String(id).trim()));
        return rpcRows.filter((row) => allowedIds.has(String(row.id).trim()));
      }
    }

    return this.listScopedViaRpc();
  }

  async getById(id: string): Promise<EstablishmentRow | null> {
    const cleanId = (id ?? '').trim();
    if (!cleanId) return null;

    try {
      const { data, error } = await this.supabase.client
        .from('establishments')
        .select('*')
        .eq('id', cleanId)
        .maybeSingle();

      if (!error && data) return data as EstablishmentRow;
      if (error && (error as any)?.status && (error as any)?.status !== 406) throw error;
    } catch {
      // fallback below
    }

    const scoped = await this.listScoped();
    return scoped.find((x) => String(x.id) === cleanId) ?? null;
  }

  async getCurrentScopedEstablishment(preferredId?: string | null): Promise<EstablishmentRow | null> {
    const preferred = this.cleanString(preferredId);

    if (preferred) {
      const exact = await this.getById(preferred);
      if (exact) return exact;
    }

    const scoped = await this.listScoped();
    if (!scoped.length) return null;

    if (preferred) {
      const preferredScoped = scoped.find((row) => this.cleanString(row.id) === preferred);
      if (preferredScoped) return preferredScoped;
    }

    return scoped[0] ?? null;
  }

  async create(name: string, educationSystem: string): Promise<EstablishmentRow> {
    try {
      const { data, error } = await this.supabase.client.rpc('rpc_create_establishment', {
        p_name: name,
        p_education_system: educationSystem,
        p_grant_creator_membership: true,
      });

      if (!error) return (Array.isArray(data) ? data[0] : data) as EstablishmentRow;
      if ((error as any)?.status !== 404) throw error;
    } catch (e: any) {
      if (e?.status && e.status !== 404) throw e;
    }

    const { data, error } = await this.supabase.client
      .from('establishments')
      .insert({ name: name.trim(), education_system: educationSystem.trim() })
      .select('*')
      .single();

    if (error) throw error;
    return data as EstablishmentRow;
  }

  async update(establishmentId: string, patch: EstablishmentUpdatePatch): Promise<EstablishmentRow> {
    try {
      const { data, error } = await this.supabase.client.rpc('rpc_update_establishment', {
        p_establishment_id: establishmentId,
        p_patch: patch,
      });

      if (!error) return (Array.isArray(data) ? data[0] : data) as EstablishmentRow;
      if ((error as any)?.status !== 404) throw error;
    } catch (e: any) {
      if (e?.status && e.status !== 404) throw e;
    }

    const { data, error } = await this.supabase.client
      .from('establishments')
      .update(patch as any)
      .eq('id', establishmentId)
      .select('*')
      .single();

    if (error) throw error;
    return data as EstablishmentRow;
  }

  async updateProfile(
    establishmentId: string,
    patch: Partial<Pick<EstablishmentRow, 'country' | 'city' | 'logo_url' | 'system_code' | 'language_preference'>>
  ): Promise<EstablishmentRow> {
    return this.update(establishmentId, {
      country: patch.country ?? null,
      city: patch.city ?? null,
      logo_url: patch.logo_url ?? null,
      system_code: patch.system_code ?? null,
      language_preference: (patch.language_preference ?? null) as any,
    });
  }

  async setSuspended(establishmentId: string, suspended: boolean, reason?: string | null): Promise<EstablishmentRow> {
    return this.update(establishmentId, {
      is_suspended: suspended,
      suspended_reason: reason ?? null,
    });
  }

  private async getCurrentUser(): Promise<{ id: string } | null> {
    const { data, error } = await this.supabase.client.auth.getUser();
    if (error) throw error;
    return data.user ? { id: data.user.id } : null;
  }

  private async getCurrentMemberships(userId: string): Promise<MembershipLite[]> {
    const { data, error } = await this.supabase.client
      .from('memberships')
      .select('role, establishment_id')
      .eq('user_id', userId);

    if (error) throw error;
    return (data ?? []) as MembershipLite[];
  }

  private async getGlobalAdminScopeIds(userId: string): Promise<string[]> {
    const { data, error } = await this.supabase.client
      .from('admin_global_scopes')
      .select('establishment_id')
      .eq('user_id', userId);

    if (error) throw error;

    return Array.from(
      new Set((data ?? []).map((row: any) => row.establishment_id).filter((id: any): id is string => !!id))
    );
  }

  private async listByIds(ids: string[]): Promise<EstablishmentRow[]> {
    const normalized = Array.from(new Set((ids ?? []).map((x) => String(x).trim()).filter(Boolean)));
    if (!normalized.length) return [];

    const { data, error } = await this.supabase.client
      .from('establishments')
      .select('*')
      .in('id', normalized)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data ?? []) as EstablishmentRow[];
  }

  private async listScopedViaRpc(): Promise<EstablishmentRow[]> {
    try {
      const { data, error } = await this.supabase.client.rpc('rpc_list_scoped_establishments');
      if (!error) return (data ?? []) as EstablishmentRow[];
      if ((error as any)?.status !== 404) throw error;
    } catch (e: any) {
      if (e?.status && e.status !== 404) throw e;
    }

    return [];
  }

  private cleanString(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    return trimmed.length ? trimmed : null;
  }
}
