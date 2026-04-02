import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { SupabaseFunctionsService } from './supabase-functions.service';
import { EstablishmentsService, EstablishmentRow } from './establishments.service';

export type AdminScope = { establishment_id: string; establishment_name: string };

export type ActiveGlobalAdmin = {
  user_id: string;
  full_name: string | null;
  email: string | null;
  created_at: string | null;
  scopes: AdminScope[];
};

export type PendingInvite = {
  id: number;
  email: string;
  role: string;
  code: string;
  expires_at: string;
  used_at: string | null;
  revoked_at: string | null;
  created_at: string;
  scopes: AdminScope[];
};

@Injectable({ providedIn: 'root' })
export class GlobalAdminsEnterpriseService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly fn: SupabaseFunctionsService,
    private readonly establishments: EstablishmentsService,
  ) {}

  async listEstablishments(): Promise<EstablishmentRow[]> {
    return this.establishments.listAll();
  }

  async listActiveGlobalAdmins(): Promise<ActiveGlobalAdmin[]> {
    const { data: memberships, error: mErr } = await this.supabase.client
      .from('memberships')
      .select('user_id, created_at')
      .eq('role', 'AdministratorGlobal')
      .order('created_at', { ascending: false });

    if (mErr) throw mErr;

    const userIds = Array.from(new Set((memberships ?? []).map((r: any) => r.user_id).filter(Boolean)));
    if (!userIds.length) return [];

    const ests = await this.listEstablishments();
    const estMap = new Map(ests.map((e) => [e.id, e.name]));

    const { data: scopeRows, error: sErr } = await this.supabase.client
      .from('admin_global_scopes')
      .select('user_id, establishment_id')
      .in('user_id', userIds);

    if (sErr) throw sErr;

    const profilesMap = new Map<string, { full_name: string | null }>();
    const { data: profiles, error: pErr } = await this.supabase.client
      .from('profiles')
      .select('id, full_name')
      .in('id', userIds);

    if (!pErr && profiles) {
      for (const p of profiles as any[]) {
        profilesMap.set(p.id, { full_name: p.full_name ?? null });
      }
    }

    const emailMap = new Map<string, string | null>();
    const { data: inviteRows, error: iErr } = await this.supabase.client
      .from('invites')
      .select('claimed_by,email,created_at')
      .eq('role', 'AdministratorGlobal')
      .in('claimed_by', userIds)
      .not('claimed_by', 'is', null)
      .order('created_at', { ascending: false });

    if (!iErr && inviteRows) {
      for (const row of inviteRows as any[]) {
        const userId = row.claimed_by as string | null;
        const email = (row.email ?? null) as string | null;
        if (userId && email && !emailMap.has(userId)) {
          emailMap.set(userId, email);
        }
      }
    }

    const scopeMap = new Map<string, AdminScope[]>();
    for (const row of (scopeRows ?? []) as any[]) {
      const userId = row.user_id as string | null;
      const estId = row.establishment_id as string | null;
      if (!userId || !estId) continue;

      const current = scopeMap.get(userId) ?? [];
      if (!current.some((s) => s.establishment_id === estId)) {
        current.push({
          establishment_id: estId,
          establishment_name: estMap.get(estId) ?? estId,
        });
      }
      scopeMap.set(userId, current);
    }

    const grouped = new Map<string, ActiveGlobalAdmin>();
    for (const row of (memberships ?? []) as any[]) {
      const uid = row.user_id as string;
      if (!uid || grouped.has(uid)) continue;

      grouped.set(uid, {
        user_id: uid,
        full_name: profilesMap.get(uid)?.full_name ?? null,
        email: emailMap.get(uid) ?? null,
        created_at: row.created_at ?? null,
        scopes: (scopeMap.get(uid) ?? []).sort((x, y) => x.establishment_name.localeCompare(y.establishment_name)),
      });
    }

    const out = Array.from(grouped.values());
    out.sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''));
    return out;
  }

  async listPendingAdminGlobalInvites(): Promise<PendingInvite[]> {
    const { data, error } = await this.supabase.client
      .from('invites')
      .select('id,email,role,code,expires_at,used_at,revoked_at,created_at,invite_scopes(establishment_id)')
      .eq('role', 'AdministratorGlobal')
      .is('used_at', null)
      .is('revoked_at', null)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) throw error;

    const ests = await this.listEstablishments();
    const estMap = new Map(ests.map((e) => [e.id, e.name]));

    return (data ?? []).map((r: any) => {
      const scopeIds = (r.invite_scopes ?? []).map((s: any) => s.establishment_id).filter(Boolean);
      const scopes = scopeIds.map((id: string) => ({
        establishment_id: id,
        establishment_name: estMap.get(id) ?? id,
      }));
      return {
        id: Number(r.id),
        email: r.email,
        role: r.role,
        code: r.code,
        expires_at: r.expires_at,
        used_at: r.used_at,
        revoked_at: r.revoked_at,
        created_at: r.created_at,
        scopes: scopes.sort((a: any, b: any) => a.establishment_name.localeCompare(b.establishment_name)),
      } as PendingInvite;
    });
  }

  async createAdminGlobalInvite(args: { email: string; establishmentIds: string[]; expiresHours?: number }) {
    const { data, error } = await this.supabase.client.rpc('create_admin_global_invite', {
      p_email: args.email.trim().toLowerCase(),
      p_establishment_ids: args.establishmentIds,
      p_expires_hours: args.expiresHours ?? 168,
    });
    if (error) throw error;

    await this.fn.invoke('send-invite-email', {
      to: data.email,
      role: 'AdministratorGlobal',
      invite_code: data.invite_code,
      invite_id: data.invite_id,
      expires_at: data.expires_at,
      establishment_ids: args.establishmentIds,
    });

    return {
      invite_id: Number(data.invite_id),
      invite_code: data.invite_code,
      expires_at: data.expires_at,
      email: data.email,
    };
  }

  async setAdminScopes(args: {
    userId: string;
    establishmentIds: string[];
    previousEstablishmentIds?: string[];
    adminEmail?: string | null;
    notifyAddedScopes?: boolean;
  }) {
    const normalizedIds = Array.from(new Set((args.establishmentIds ?? []).filter(Boolean)));
    const previousIds = Array.from(
      new Set(
        (
          args.previousEstablishmentIds ??
          (await this.readCurrentScopeIds(args.userId))
        ).filter(Boolean),
      ),
    );

    const { error } = await this.supabase.client.rpc('set_global_admin_scopes', {
      p_user_id: args.userId,
      p_establishment_ids: normalizedIds,
    });
    if (error) throw error;

    if (args.notifyAddedScopes === false) return;

    const addedIds = normalizedIds.filter((id) => !previousIds.includes(id));
    if (!addedIds.length) return;

    await this.notifyAdminAboutNewScopes({
      userId: args.userId,
      adminEmail: args.adminEmail ?? null,
      addedEstablishmentIds: addedIds,
      allEstablishmentIds: normalizedIds,
    });
  }

  async assignEstablishmentToAdmin(args: {
    userId: string;
    establishmentId: string;
    existingScopes?: AdminScope[];
    adminEmail?: string | null;
  }) {
    const ids = new Set<string>((args.existingScopes ?? []).map((s) => s.establishment_id).filter(Boolean));
    ids.add(args.establishmentId);

    await this.setAdminScopes({
      userId: args.userId,
      establishmentIds: Array.from(ids),
      previousEstablishmentIds: (args.existingScopes ?? []).map((s) => s.establishment_id),
      adminEmail: args.adminEmail ?? null,
      notifyAddedScopes: true,
    });
  }

  async resetAdminAccess(userId: string) {
    const { error } = await this.supabase.client.rpc('reset_global_admin_access', { p_user_id: userId });
    if (error) throw error;
  }

  async reissueInvite(inviteId: number, expiresHours = 168) {
    const scopeRows = await this.readInviteScopes(inviteId);

    const { data, error } = await this.supabase.client.rpc('reissue_invite', {
      p_invite_id: inviteId,
      p_expires_hours: expiresHours,
    });
    if (error) throw error;

    await this.fn.invoke('send-invite-email', {
      to: data.email,
      role: data.role,
      invite_code: data.invite_code,
      invite_id: data.invite_id,
      expires_at: data.expires_at,
      establishment_ids: scopeRows.map((s) => s.establishment_id),
      establishment_names: scopeRows.map((s) => s.establishment_name),
      total_establishment_names: scopeRows.map((s) => s.establishment_name),
    });

    return {
      invite_id: Number(data.invite_id),
      invite_code: data.invite_code,
      expires_at: data.expires_at,
      email: data.email,
      role: data.role,
    };
  }

  private async readCurrentScopeIds(userId: string): Promise<string[]> {
    const { data, error } = await this.supabase.client
      .from('admin_global_scopes')
      .select('establishment_id')
      .eq('user_id', userId);

    if (error) throw error;

    return Array.from(new Set((data ?? []).map((row: any) => String(row.establishment_id ?? '')).filter(Boolean)));
  }

  private async readInviteScopes(inviteId: number): Promise<AdminScope[]> {
    const { data, error } = await this.supabase.client
      .from('invite_scopes')
      .select('establishment_id')
      .eq('invite_id', inviteId);

    if (error) throw error;

    const establishmentIds = Array.from(
      new Set((data ?? []).map((row: any) => String(row.establishment_id ?? '')).filter(Boolean))
    );
    if (!establishmentIds.length) return [];

    const establishments = await this.listEstablishments();
    const map = new Map(establishments.map((item) => [String(item.id), item.name]));

    return establishmentIds.map((id) => ({
      establishment_id: id,
      establishment_name: map.get(id) ?? id,
    }));
  }

  private async lookupAdminEmail(userId: string): Promise<string | null> {
    const { data, error } = await this.supabase.client
      .from('invites')
      .select('email, created_at')
      .eq('role', 'AdministratorGlobal')
      .eq('claimed_by', userId)
      .not('email', 'is', null)
      .order('created_at', { ascending: false })
      .limit(1);

    if (error) throw error;

    return (data?.[0]?.email ?? null) as string | null;
  }

  private async notifyAdminAboutNewScopes(args: {
    userId: string;
    adminEmail: string | null;
    addedEstablishmentIds: string[];
    allEstablishmentIds: string[];
  }): Promise<void> {
    const adminEmail = String(args.adminEmail ?? '').trim().toLowerCase() || (await this.lookupAdminEmail(args.userId));
    if (!adminEmail) return;

    const ests = await this.listEstablishments();
    const nameMap = new Map(ests.map((e) => [e.id, e.name]));

    const addedNames = args.addedEstablishmentIds.map((id) => nameMap.get(id) ?? id).filter(Boolean);
    if (!addedNames.length) return;

    const allNames = args.allEstablishmentIds.map((id) => nameMap.get(id) ?? id).filter(Boolean);

    await this.fn.invoke('send-invite-email', {
      to: adminEmail,
      role: 'AdministratorGlobal',
      notification_type: 'scope_assigned',
      establishment_ids: args.addedEstablishmentIds,
      establishment_names: addedNames,
      total_establishment_names: allNames,
    });
  }
}
