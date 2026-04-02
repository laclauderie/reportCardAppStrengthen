import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';

/**
 * This service normalizes the Edge Function `resolve-invite` response into the
 * legacy shape expected by the current Register page(s):
 *
 *   { found, is_used, is_expired, role, establishment_id, claim_path, raw }
 *
 * The Edge Function returns:
 *   - ok: true + invite + establishment_ids + establishments
 *   - ok: false + error
 */

type ResolveInviteInvite = {
  id: number;
  email: string;
  role: string;
  code: string;
  expires_at: string;
  used_at: string | null;
  revoked_at: string | null;
  replaced_by: number | null;
  created_at: string;
};

type ResolveInviteOk = {
  ok: true;
  invite: ResolveInviteInvite;
  establishment_ids: string[];
  establishments: Array<{
    id: string;
    name: string;
    education_system?: string;
    created_at?: string;
  }>;
};

type ResolveInviteErr = { ok: false; error: string };

type ResolveInviteApiResponse = ResolveInviteOk | ResolveInviteErr;

export type LegacyResolvedInvite = {
  found: boolean;
  is_used: boolean;
  is_expired: boolean;
  role: string | null;
  establishment_id: string | null;
  claim_path: string | null;
  raw: ResolveInviteApiResponse;
  error?: string;
};

function isExpired(expires_at?: string | null): boolean {
  if (!expires_at) return true;
  const exp = new Date(expires_at).getTime();
  return Number.isFinite(exp) ? exp < Date.now() : true;
}

function claimPathForRole(role?: string | null): string | null {
  switch (role) {
    case 'AdministratorGlobal':
      return '/claim/admin-global';
    case 'AdministratorEstablishment':
      return '/claim/establishment-admin';
    case 'Teacher':
      return '/claim/teacher';
    case 'Student':
      return '/claim/student';
    case 'Parent':
      return '/claim/parent';
    default:
      return null;
  }
}

@Injectable({ providedIn: 'root' })
export class InviteResolverService {
  constructor(private readonly supabase: SupabaseService) {}

  /**
   * Resolve an invite code using the Edge Function `resolve-invite`.
   * Returns a legacy-normalized object so older pages keep working.
   */
  async resolve(codeRaw: string): Promise<LegacyResolvedInvite> {
    const code = (codeRaw ?? '').trim().toUpperCase();
    if (!code) {
      return {
        found: false,
        is_used: false,
        is_expired: true,
        role: null,
        establishment_id: null,
        claim_path: null,
        raw: { ok: false, error: 'Missing invite code' },
        error: 'Missing invite code',
      };
    }

    const { data, error } = await this.supabase.client.functions.invoke('resolve-invite', {
      body: { code },
    });

    // Non-2xx or network error
    if (error) {
      return {
        found: false,
        is_used: false,
        is_expired: true,
        role: null,
        establishment_id: null,
        claim_path: null,
        raw: { ok: false, error: error.message },
        error: error.message,
      };
    }

    const payload = (data ?? { ok: false, error: 'Empty response' }) as ResolveInviteApiResponse;

    // ✅ Type narrowing: only access invite fields when ok === true
    if (!payload.ok) {
      return {
        found: false,
        is_used: false,
        is_expired: true,
        role: null,
        establishment_id: null,
        claim_path: null,
        raw: payload,
        error: payload.error,
      };
    }

    const role = payload.invite.role ?? null;
    const ids = Array.isArray(payload.establishment_ids) ? payload.establishment_ids : [];
    const establishment_id = ids.length === 1 ? ids[0] : null;

    return {
      found: true,
      is_used: !!payload.invite.used_at,
      is_expired: isExpired(payload.invite.expires_at) || !!payload.invite.revoked_at,
      role,
      establishment_id,
      claim_path: claimPathForRole(role),
      raw: payload,
    };
  }
}
