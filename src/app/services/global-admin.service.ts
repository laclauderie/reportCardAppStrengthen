import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { SupabaseFunctionsService } from './supabase-functions.service';

export type CreateSchoolAdminResult = { ok: boolean; code: string };

@Injectable({ providedIn: 'root' })
export class GlobalAdminService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly functions: SupabaseFunctionsService,
  ) {}

  /**
   * Fix:
   * Use the RPC first to avoid browser CORS issues on create-establishment-admin-invite.
   * Then call send-invite-email separately.
   */
  async createEstablishmentAdminAndEmail(
    establishmentId: string,
    email: string,
    fullName?: string | null,
  ): Promise<CreateSchoolAdminResult> {
    const cleanEmail = (email ?? '').trim().toLowerCase();
    const cleanName = (fullName ?? '').trim() || null;

    const { data, error } = await this.supabase.client.rpc('rpc_create_establishment_admin_invite', {
      p_establishment_id: establishmentId,
      p_email: cleanEmail,
      p_full_name: cleanName,
      p_expires_hours: 168,
    });

    if (error) throw error;

    const row = Array.isArray(data) ? data[0] : data;
    const inviteId = row?.invite_id;
    const code = row?.invite_code;

    if (!inviteId || !code) {
      throw new Error('Invite RPC did not return invite_id/invite_code');
    }

    try {
      await this.functions.invoke('send-invite-email', { invite_id: inviteId });
    } catch (e: any) {
      console.warn('send-invite-email failed:', e);
    }

    return { ok: true, code };
  }

  async resendInviteEmail(code: string): Promise<void> {
    const cleanCode = (code ?? '').trim();
    if (!cleanCode) throw new Error('Missing invite code');

    try {
      await this.functions.invoke('send-invite-email', { code: cleanCode });
      return;
    } catch (e: any) {
      console.warn('send-invite-email failed:', e);
    }

    const { error } = await this.supabase.client.rpc('rpc_resend_invite_email', {
      p_code: cleanCode,
    });

    if (error) throw error;
  }
}
