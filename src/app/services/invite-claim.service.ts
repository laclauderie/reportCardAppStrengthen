import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';

/**
 * Claims an invite after the user is authenticated.
 * This writes memberships/scopes and marks invite as used (backend: public.rpc_claim_invite).
 */
@Injectable({ providedIn: 'root' })
export class InviteClaimService {
  constructor(private readonly supabase: SupabaseService) {}

  async claimInvite(code: string, fullName: string, phone?: string | null): Promise<void> {
    const { data, error } = await this.supabase.client.rpc('rpc_claim_invite', {
      p_code: code,
      p_full_name: fullName,
      p_phone: phone ?? null,
    });

    if (error) throw error;

    // If your RPC returns a JSON payload with ok/error, enforce it here
    if (data && typeof data === 'object' && (data as any).ok === false) {
      throw new Error((data as any).error ?? 'claim_failed');
    }
  }
}
