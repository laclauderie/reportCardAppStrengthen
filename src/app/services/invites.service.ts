import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';

/**
 * Canonical invite row (invites).
 * Backward compat: old pages expect `establishment_id` for single-scope invites, and `used` boolean.
 *
 * IMPORTANT: establishment_id must be string|null (NOT undefined) because some templates call nameOf(i.establishment_id)
 * where nameOf expects (string|null).
 */
export type InviteRow = {
  id: number;
  email: string;
  role: string;
  code: string;
  expires_at: string;
  used_at: string | null;

  // New columns (migration 0012)
  revoked_at: string | null;
  replaced_by: number | null;

  // Backward-compat fields expected by older pages:
  establishment_id: string | null; // keep null if multi-scope model
  used: boolean; // alias of used_at

  created_at: string;
};

export type ResolvedInvite = {
  ok: true;
  invite: InviteRow;
  establishment_ids: string[];
  establishments: Array<{
    id: string;
    name: string;
    education_system?: string;
    status?: string;
    created_at?: string;
  }>;
};

@Injectable({ providedIn: 'root' })
export class InvitesService {
  constructor(private readonly supabaseSvc: SupabaseService) {}

  private get supabase() {
    return this.supabaseSvc.client;
  }

  /**
   * Normalize invite code to what the backend expects.
   */
  private normalizeCode(code: string): string {
    return (code ?? '').trim().toUpperCase();
  }

  /**
   * Map DB invite row -> InviteRow with backward-compat fields.
   */
  private toInviteRow(r: any): InviteRow {
    return {
      id: Number(r.id),
      email: String(r.email ?? ''),
      role: String(r.role ?? ''),
      code: String(r.code ?? ''),
      expires_at: String(r.expires_at ?? ''),
      used_at: r.used_at ?? null,

      revoked_at: r.revoked_at ?? null,
      replaced_by: r.replaced_by != null ? Number(r.replaced_by) : null,

      used: !!r.used_at,

      // Multi-scope model: we don't store single establishment_id on invites anymore.
      // Keep null for legacy UI compatibility.
      establishment_id: null,

      created_at: String(r.created_at ?? ''),
    };
  }

  /**
   * List recent invites (from table).
   * Does NOT include scope info (multi-scope is in invite_scopes).
   */
  async listRecent(limit = 30): Promise<InviteRow[]> {
    const { data, error } = await this.supabase
      .from('invites')
      .select('id,email,role,code,expires_at,used_at,revoked_at,replaced_by,created_at')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw error;

    return (data ?? []).map((r: any) => this.toInviteRow(r));
  }

  /**
   * Resolve an invite code (Edge Function).
   * This is the correct method to use on /register or /auth/invite page.
   *
   * Returns:
   * - invite row
   * - establishment_ids
   * - establishments list (id, name, education_system, ...)
   */
  async resolveInvite(code: string): Promise<ResolvedInvite> {
    const normalized = this.normalizeCode(code);
    if (!normalized) {
      throw new Error('Please enter an invite code.');
    }

    const { data, error } = await this.supabase.functions.invoke('resolve-invite', {
      body: { code: normalized },
    });

    // If Edge Function returns non-2xx, supabase-js surfaces it in `error`
    if (error) {
      throw new Error(error.message);
    }

    // Defensive: function should return { ok: true|false, ... }
    if (!data?.ok) {
      throw new Error(data?.error ?? 'Invite not found');
    }

    // Normalize output into our strong types + backward compat fields
    const invite = this.toInviteRow(data.invite);

    const establishment_ids: string[] = Array.isArray(data.establishment_ids)
      ? data.establishment_ids.map((x: any) => String(x))
      : [];

    const establishments = Array.isArray(data.establishments)
      ? data.establishments.map((e: any) => ({
          id: String(e.id),
          name: String(e.name ?? ''),
          education_system: e.education_system ?? undefined,
          status: e.status ?? undefined,
          created_at: e.created_at ?? undefined,
        }))
      : [];

    return {
      ok: true,
      invite,
      establishment_ids,
      establishments,
    };
  }

  /**
   * Reissue invite (RPC).
   */
  async reissueInvite(inviteId: number, expiresHours = 168): Promise<any> {
    const { data, error } = await this.supabase.rpc('reissue_invite', {
      p_invite_id: inviteId,
      p_expires_hours: expiresHours,
    });

    if (error) throw error;
    return data;
  }

  /**
   * Backward compat alias.
   */
  async reissue(inviteId: number, expiresHours = 168): Promise<any> {
    return this.reissueInvite(inviteId, expiresHours);
  }
}