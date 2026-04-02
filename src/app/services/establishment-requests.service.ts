import { Injectable } from '@angular/core';
import { SupabaseFunctionsService } from './supabase-functions.service';
import { SupabaseService } from './supabase.service';

export type EstablishmentRequestRow = {
  id: number;
  requester_email: string | null;
  requester_name: string | null;
  establishment_name: string;
  education_system: string;
  status: 'pending' | 'approved' | 'rejected' | string;
  decided_by: string | null;
  decided_at: string | null;
  decision_note: string | null;
  created_at: string;
};

export type SubmitEstablishmentRequestInput = {
  requester_email: string;
  requester_name: string;
  establishment_name: string;
  education_system: string;
};

export type SubmitEstablishmentRequestResult = {
  success: boolean;
  request_id?: number;
  row?: EstablishmentRequestRow | null;
  notification?: {
    ok: boolean;
    skipped?: boolean;
    sent?: boolean;
    recipients?: string[];
    error?: string;
    details?: unknown;
  };
  notification_delivery?: {
    sent: boolean;
    recipients?: string[];
    error?: string;
  };
};

export type UpdateEstablishmentRequestPatch = Partial<{
  requester_email: string | null;
  requester_name: string | null;
  establishment_name: string;
  education_system: string;
  status: string;
  decision_note: string | null;
}>;

@Injectable({ providedIn: 'root' })
export class EstablishmentRequestsService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly functions: SupabaseFunctionsService,
  ) {}

  async listRequests(status?: string): Promise<EstablishmentRequestRow[]> {
    let query = this.supabase.client
      .from('establishment_requests')
      .select('*')
      .order('created_at', { ascending: false });

    if (status) {
      query = query.eq('status', status);
    }

    const { data, error } = await query;
    if (error) throw error;

    return (data ?? []) as EstablishmentRequestRow[];
  }

  async submitRequest(
    input: SubmitEstablishmentRequestInput,
  ): Promise<SubmitEstablishmentRequestResult> {
    const requesterEmail = String(input.requester_email ?? '').trim().toLowerCase();
    const requesterName = String(input.requester_name ?? '').trim();
    const establishmentName = String(input.establishment_name ?? '').trim();
    const educationSystem = String(input.education_system ?? '').trim() || 'Not specified';

    try {
      const response = await this.functions.invoke<any>('submit-establishment-request', {
        requester_email: requesterEmail,
        requester_name: requesterName,
        establishment_name: establishmentName,
        education_system: educationSystem,
      });

      return {
        success: !!response?.success,
        request_id: response?.request_id,
        row: response?.row ?? null,
        notification: response?.notification,
        notification_delivery: {
          sent: !!response?.notification?.sent,
          recipients: response?.notification?.recipients,
          error:
            typeof response?.notification?.error === 'string'
              ? response.notification.error
              : undefined,
        },
      };
    } catch (edgeError: any) {
      const edgeStatus = Number(edgeError?.context?.status ?? edgeError?.status ?? 0);
      const edgeMessage = String(edgeError?.message ?? '');
      const shouldFallback = edgeStatus === 404 || edgeMessage.toLowerCase().includes('function') || edgeMessage.toLowerCase().includes('not found');
      if (!shouldFallback) throw edgeError;
    }

    const { data: rpcData, error: rpcError } = await this.supabase.client.rpc('submit_establishment_request', {
      p_requester_email: requesterEmail,
      p_requester_name: requesterName || null,
      p_establishment_name: establishmentName,
      p_education_system: educationSystem,
    });

    if (rpcError) throw rpcError;

    const requestId = Number((rpcData as any)?.request_id ?? 0) || undefined;

    let row: EstablishmentRequestRow | null = null;
    if (requestId) {
      const { data: rowData } = await this.supabase.client
        .from('establishment_requests')
        .select('*')
        .eq('id', requestId)
        .single();
      row = (rowData ?? null) as EstablishmentRequestRow | null;
    }

    let notification: SubmitEstablishmentRequestResult['notification'] = {
      ok: true,
      skipped: true,
    };

    try {
      const notifyResponse = await this.functions.invoke<any>('notify-establishment-request', {
        request_id: requestId ?? null,
        requester_email: requesterEmail,
        requester_name: requesterName,
        establishment_name: establishmentName,
        education_system: educationSystem,
        created_at: row?.created_at ?? new Date().toISOString(),
      });

      notification = {
        ok: notifyResponse?.ok === true,
        skipped: notifyResponse?.skipped === true,
        sent: notifyResponse?.sent === true,
        recipients: Array.isArray(notifyResponse?.recipients) ? notifyResponse.recipients : [],
        error: typeof notifyResponse?.error === 'string' ? notifyResponse.error : undefined,
        details: notifyResponse ?? null,
      };
    } catch (notifyError: any) {
      notification = {
        ok: false,
        sent: false,
        error: notifyError?.message ?? 'Failed to notify platform creator.',
      };
    }

    return {
      success: true,
      request_id: requestId,
      row,
      notification,
      notification_delivery: {
        sent: !!notification?.sent,
        recipients: notification?.recipients,
        error: notification?.error,
      },
    };
  }

  async getLatestFor(
    establishmentName: string,
    educationSystem: string,
  ): Promise<EstablishmentRequestRow | null> {
    const { data, error } = await this.supabase.client
      .from('establishment_requests')
      .select('*')
      .eq('establishment_name', establishmentName)
      .eq('education_system', educationSystem)
      .order('created_at', { ascending: false })
      .limit(1);

    if (error) throw error;
    if (!data || data.length === 0) return null;

    return data[0] as EstablishmentRequestRow;
  }

  async updateRequest(
    id: number,
    patch: UpdateEstablishmentRequestPatch,
  ): Promise<EstablishmentRequestRow> {
    const payload: Record<string, any> = {};

    if (patch.requester_email !== undefined) payload['requester_email'] = patch.requester_email;
    if (patch.requester_name !== undefined) payload['requester_name'] = patch.requester_name;
    if (patch.establishment_name !== undefined) payload['establishment_name'] = patch.establishment_name;
    if (patch.education_system !== undefined) payload['education_system'] = patch.education_system;
    if (patch.status !== undefined) payload['status'] = patch.status;
    if (patch.decision_note !== undefined) payload['decision_note'] = patch.decision_note;

    const { data, error } = await this.supabase.client
      .from('establishment_requests')
      .update(payload)
      .eq('id', id)
      .select('*')
      .single();

    if (error) throw error;
    return data as EstablishmentRequestRow;
  }

  async approveRequest(requestId: number, adminGlobalEmail?: string | null): Promise<any> {
    const adminEmail = String(adminGlobalEmail ?? '').trim().toLowerCase() || null;

    const { data, error } = await this.supabase.client.rpc(
      'approve_establishment_request',
      {
        p_request_id: requestId,
        p_admin_email: adminEmail,
      },
    );

    if (error) throw error;

    const result = data as any;

    if (result?.invite_id && result?.admin_email && result?.invite_code) {
      try {
        const emailDelivery = await this.functions.invoke<any>('send-invite-email', {
          invite_id: result.invite_id,
          to: result.admin_email,
          invite_code: result.invite_code,
          role: 'AdministratorGlobal',
          expires_at: result.expires_at,
          establishment_ids: result.establishment_id ? [result.establishment_id] : undefined,
        });

        return {
          ...result,
          email_delivery: emailDelivery,
        };
      } catch (err: any) {
        return {
          ...result,
          email_delivery: {
            ok: false,
            error: err?.message ?? 'Failed to invoke send-invite-email',
          },
        };
      }
    }

    return result;
  }

  async rejectRequest(requestId: number, reason?: string | null): Promise<any> {
    const note = String(reason ?? '').trim() || null;

    try {
      return await this.functions.invoke<any>('reject-establishment-request', {
        request_id: requestId,
        reason: note,
      });
    } catch {}

    try {
      const { data, error } = await this.supabase.client.rpc(
        'rpc_reject_establishment_request',
        {
          p_request_id: requestId,
          p_reason: note,
        },
      );

      if (!error) return data;
      if ((error as any)?.status !== 404) throw error;
    } catch (err: any) {
      if (err?.status && err.status !== 404) throw err;
    }

    const { data, error } = await this.supabase.client
      .from('establishment_requests')
      .update({
        status: 'rejected',
        decided_at: new Date().toISOString(),
        decision_note: note,
      })
      .eq('id', requestId)
      .select('*')
      .maybeSingle();

    if (error) throw error;
    return data;
  }
}
