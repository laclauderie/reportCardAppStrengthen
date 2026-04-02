import { Injectable } from '@angular/core';
import { ParentsService } from './parents.service';
import { SupabaseService } from './supabase.service';
import { ParentRow, ParentUpdatePatch } from '../config/parents.types';

export type ParentListItem = ParentRow & {
  child_count: number;
  child_names: string[];
  child_references: string[];
  invite_status: 'not_invited' | 'claimed' | 'pending';
};

export type ParentWorkspace = {
  parent: ParentRow;
  invite_status: 'not_invited' | 'claimed' | 'pending';
  children: Array<{
    student_record_id: string;
    student_name: string;
    matricule: string | null;
    relationship_type: string;
    reference_label: string;
  }>;
};

export type ParentInviteDispatchResult = {
  invite: any;
  inviteId: number | null;
  deliveryState: 'sent' | 'queued' | 'failed';
  sentInviteIds: number[];
  queuedInviteIds: number[];
  failedInviteIds: number[];
  deadLetterInviteIds: number[];
  processorTriggered: boolean;
  processorMessage: string | null;
  gapMs: number;
  autoRetryActive: boolean;
};

@Injectable({ providedIn: 'root' })
export class ParentEstablishmentAdminService {
  constructor(
    private readonly parentsService: ParentsService,
    private readonly supabase: SupabaseService,
  ) {}

  private get client() {
    return this.supabase.client;
  }

  private resolveEstablishmentId(establishmentId?: string): string {
    const value = String(establishmentId ?? localStorage.getItem('rc_establishment_id') ?? '').trim();
    if (!value) throw new Error('No establishment selected');
    return value;
  }

  async listParents(establishmentId?: string): Promise<ParentListItem[]> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const [parents, linksRes, invitesRes] = await Promise.all([
      this.parentsService.list(estId),
      this.client.from('v_parent_student_links_detailed').select('*').eq('establishment_id', estId),
      this.client.from('invites').select('metadata, created_at').eq('role', 'Parent').order('created_at', { ascending: false }).limit(100),
    ]);

    if (linksRes.error) throw linksRes.error;
    if (invitesRes.error) throw invitesRes.error;

    const childrenByParent = new Map<string, { count: number; names: string[]; refs: string[] }>();
    for (const row of (linksRes.data ?? []) as any[]) {
      const key = String(row.parent_record_id ?? '');
      const existing = childrenByParent.get(key) ?? { count: 0, names: [], refs: [] };
      const name = String(row.student_name ?? '');
      const matricule = row.matricule ? ` · ${row.matricule}` : '';
      existing.count += 1;
      existing.names.push(name);
      existing.refs.push(`${name}${matricule}`);
      childrenByParent.set(key, existing);
    }

    const inviteMap = new Map<string, true>();
    for (const row of (invitesRes.data ?? []) as any[]) {
      const parentRecordId = String(row.metadata?.parent_record_id ?? '');
      if (parentRecordId && !inviteMap.has(parentRecordId)) inviteMap.set(parentRecordId, true);
    }

    return parents.map((parent) => ({
      ...parent,
      child_count: childrenByParent.get(parent.id)?.count ?? 0,
      child_names: childrenByParent.get(parent.id)?.names ?? [],
      child_references: childrenByParent.get(parent.id)?.refs ?? [],
      invite_status: parent.user_id ? 'claimed' : inviteMap.has(parent.id) ? 'pending' : 'not_invited',
    }));
  }

  async getWorkspace(parentId: string, establishmentId?: string): Promise<ParentWorkspace> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const parent = await this.parentsService.getById(parentId, estId);
    if (!parent) throw new Error('Parent not found.');

    const [childrenRes, invitesRes] = await Promise.all([
      this.client.from('v_parent_student_links_detailed').select('*').eq('establishment_id', estId).eq('parent_record_id', parentId),
      this.client.from('invites').select('metadata, created_at').eq('role', 'Parent').order('created_at', { ascending: false }).limit(100),
    ]);

    if (childrenRes.error) throw childrenRes.error;
    if (invitesRes.error) throw invitesRes.error;

    const children = ((childrenRes.data ?? []) as any[]).map((row) => {
      const name = String(row.student_name ?? '');
      const matricule = row.matricule ?? null;
      const relationship = String(row.relationship_type ?? 'parent');
      return {
        student_record_id: String(row.student_record_id ?? ''),
        student_name: name,
        matricule,
        relationship_type: relationship,
        reference_label: `${name}${matricule ? ` · ${matricule}` : ''} · ${relationship}`,
      };
    });

    const hasInvite = ((invitesRes.data ?? []) as any[]).some((row) => String(row.metadata?.parent_record_id ?? '') === parentId);

    return {
      parent,
      invite_status: parent.user_id ? 'claimed' : hasInvite ? 'pending' : 'not_invited',
      children,
    };
  }

  async createParentInvite(parentRecordId: string, studentRecordId: string, establishmentId?: string): Promise<any> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.client.rpc('rpc_create_parent_invite', {
      p_establishment_id: estId,
      p_parent_record_id: parentRecordId,
      p_student_record_id: studentRecordId,
      p_delivery_channel: 'email',
      p_expires_at: null,
    });
    if (error) throw error;
    return data;
  }

  async sendInviteEmail(inviteId: number): Promise<any> {
    const { data, error } = await this.client.functions.invoke('send-invite-email', {
      body: { invite_id: inviteId },
    });
    if (error) throw error;
    if (data?.ok === false) {
      throw new Error(String(data?.error ?? 'Parent invite email was not sent.'));
    }
    return data;
  }

  private toInviteIdSet(values: any): Set<number> {
    return new Set(
      Array.isArray(values)
        ? values.map((value: any) => Number(value)).filter((value: number) => Number.isFinite(value) && value > 0)
        : [],
    );
  }

  private async queueParentInviteEmail(inviteId: number, studentRecordId?: string | null): Promise<ParentInviteDispatchResult> {
    const safeInviteId = Number(inviteId);
    if (!Number.isFinite(safeInviteId) || safeInviteId <= 0) {
      throw new Error('Invalid parent invite id.');
    }

    const { data, error } = await this.client.functions.invoke('queue-invite-email-jobs', {
      body: {
        jobs: [
          {
            invite_id: safeInviteId,
            kind: 'parent',
            payload: {
              source: 'parent-detail',
              student_record_id: studentRecordId ?? null,
            },
          },
        ],
      },
    });

    if (error) {
      throw new Error(error.message || 'Failed to queue parent invite email.');
    }

    if (!data || data.ok !== true) {
      throw new Error(String(data?.error ?? 'Failed to queue parent invite email.'));
    }

    const sentInviteIds = this.toInviteIdSet(data.immediate_processing?.sent_invite_ids);
    const queuedInviteIds = this.toInviteIdSet(data.immediate_processing?.queued_invite_ids);
    const failedInviteIds = this.toInviteIdSet(data.immediate_processing?.failed_invite_ids);
    const deadLetterInviteIds = this.toInviteIdSet(data.immediate_processing?.dead_letter_invite_ids);

    let deliveryState: ParentInviteDispatchResult['deliveryState'] = 'failed';
    if (sentInviteIds.has(safeInviteId)) {
      deliveryState = 'sent';
    } else if (queuedInviteIds.has(safeInviteId) || !deadLetterInviteIds.has(safeInviteId)) {
      deliveryState = 'queued';
    }

    return {
      invite: { id: safeInviteId },
      inviteId: safeInviteId,
      deliveryState,
      sentInviteIds: Array.from(sentInviteIds),
      queuedInviteIds: Array.from(queuedInviteIds),
      failedInviteIds: Array.from(failedInviteIds),
      deadLetterInviteIds: Array.from(deadLetterInviteIds),
      processorTriggered: data.processor_triggered === true,
      processorMessage: data.processor_message ? String(data.processor_message) : null,
      gapMs: Number(data.gap_ms ?? 2000),
      autoRetryActive: true,
    };
  }

  async resendLatestParentInvite(parentId: string, establishmentId?: string): Promise<any> {
    const result = await this.resendLatestParentInviteQueued(parentId, establishmentId);
    return result.invite;
  }

  async resendLatestParentInviteQueued(parentId: string, establishmentId?: string): Promise<ParentInviteDispatchResult> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const workspace = await this.getWorkspace(parentId, estId);
    const parent = workspace.parent;
    if (!parent.email) throw new Error('Parent email is missing.');
    if (!workspace.children.length) throw new Error('Link this parent to at least one student before sending an invite.');

    const { data, error } = await this.client
      .from('invites')
      .select('id, email, used_at, revoked_at, metadata, created_at, code')
      .eq('role', 'Parent')
      .eq('email', parent.email)
      .order('created_at', { ascending: false })
      .limit(20);

    if (error) throw error;

    const latestPending = ((data ?? []) as any[]).find((item) =>
      String(item?.metadata?.parent_record_id ?? '') === parentId && !item?.used_at && !item?.revoked_at,
    );

    if (latestPending?.id) {
      const queued = await this.queueParentInviteEmail(Number(latestPending.id), workspace.children[0]?.student_record_id ?? null);
      return {
        ...queued,
        invite: latestPending,
      };
    }

    const linkedChild = workspace.children[0];
    const invite = await this.createParentInvite(parent.id, linkedChild.student_record_id, estId);
    const inviteId = Number(invite?.id);
    if (!Number.isFinite(inviteId) || inviteId <= 0) {
      throw new Error('Parent invite could not be created.');
    }

    const queued = await this.queueParentInviteEmail(inviteId, linkedChild.student_record_id);
    return {
      ...queued,
      invite,
      inviteId,
    };
  }

  async updateParent(id: string, patch: ParentUpdatePatch, establishmentId?: string): Promise<ParentRow> {
    return this.parentsService.update(id, patch, establishmentId);
  }
}
