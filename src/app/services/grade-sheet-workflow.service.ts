import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { SupabaseFunctionsService } from './supabase-functions.service';

export type GradeSheetRecipientStatus = 'pending' | 'ordered' | 'reminded' | 'received' | 'completed' | 'no_email' | string;

export type GradeSheetCampaignRecipient = {
  teacher_record_id: string;
  teacher_name: string | null;
  teacher_email: string | null;
  status: GradeSheetRecipientStatus;
  ordered_at: string | null;
  reminded_at: string | null;
  received_at: string | null;
  received_notes: string | null;
};

export type GradeSheetCampaignQueueSummary = {
  queued: number;
  processing: number;
  sent: number;
  failed: number;
  dead_letter: number;
  total: number;
};

export type GradeSheetCampaignDashboard = {
  campaign: {
    id: string;
    order_date: string | null;
    due_date: string | null;
    status: string;
    notes: string | null;
    class_name: string | null;
    academic_year_name: string | null;
    term_name: string | null;
    created_at: string | null;
    updated_at: string | null;
  } | null;
  recipients: GradeSheetCampaignRecipient[];
  queue: GradeSheetCampaignQueueSummary;
};

export type GradeSheetScope = {
  academicYearId: string;
  classId: string;
  periodOrTermId?: string | null;
  establishmentId?: string;
};

@Injectable({ providedIn: 'root' })
export class GradeSheetWorkflowService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly functions: SupabaseFunctionsService,
  ) {}

  private get client() {
    return this.supabase.client;
  }

  resolveEstablishmentId(establishmentId?: string): string {
    const value = String(establishmentId ?? localStorage.getItem('rc_establishment_id') ?? '').trim();
    if (!value) throw new Error('No establishment selected. Please pick an establishment first.');
    return value;
  }

  async loadDashboard(scope: GradeSheetScope): Promise<GradeSheetCampaignDashboard> {
    const establishmentId = this.resolveEstablishmentId(scope.establishmentId);
    const { data, error } = await this.client.rpc('get_grade_sheet_campaign_dashboard', {
      p_establishment_id: establishmentId,
      p_academic_year_id: scope.academicYearId,
      p_class_id: scope.classId,
      p_period_or_term_id: scope.periodOrTermId ?? null,
    });

    if (error) throw error;

    const payload = (data ?? {}) as Partial<GradeSheetCampaignDashboard>;
    return {
      campaign: payload.campaign ?? null,
      recipients: Array.isArray(payload.recipients) ? payload.recipients : [],
      queue: {
        queued: Number((payload.queue as any)?.queued ?? 0),
        processing: Number((payload.queue as any)?.processing ?? 0),
        sent: Number((payload.queue as any)?.sent ?? 0),
        failed: Number((payload.queue as any)?.failed ?? 0),
        dead_letter: Number((payload.queue as any)?.dead_letter ?? 0),
        total: Number((payload.queue as any)?.total ?? 0),
      },
    };
  }

  async createOrUpdateCampaign(input: GradeSheetScope & { orderDate?: string | null; dueDate?: string | null; notes?: string | null }) {
    const establishmentId = this.resolveEstablishmentId(input.establishmentId);
    const { data, error } = await this.client.rpc('create_grade_sheet_campaign', {
      p_establishment_id: establishmentId,
      p_academic_year_id: input.academicYearId,
      p_class_id: input.classId,
      p_period_or_term_id: input.periodOrTermId ?? null,
      p_order_date: input.orderDate ?? null,
      p_due_date: input.dueDate ?? null,
      p_notes: input.notes ?? null,
    });

    if (error) throw error;
    return data as {
      ok?: boolean;
      campaign_id?: string;
      teachers_total?: number;
      teachers_with_email?: number;
      teachers_without_email?: number;
      academic_term_id?: string | null;
    };
  }

  async queueOrders(campaignId: string, establishmentId?: string) {
    const estId = this.resolveEstablishmentId(establishmentId);
    const result = await this.functions.invoke<any>('queue-grade-sheet-email-jobs', {
      establishment_id: estId,
      campaign_id: campaignId,
      email_type: 'order',
      source: 'report_card_dashboard_order',
    });

    await this.kickoffQueueProcessing(campaignId);
    return result;
  }

  async queueManualReminders(campaignId: string, establishmentId?: string) {
    const estId = this.resolveEstablishmentId(establishmentId);
    const result = await this.functions.invoke<any>('queue-grade-sheet-email-jobs', {
      establishment_id: estId,
      campaign_id: campaignId,
      email_type: 'reminder',
      source: 'report_card_dashboard_manual_reminder',
    });

    await this.kickoffQueueProcessing(campaignId);
    return result;
  }

  async queueLateTeacherReminders(campaignId: string, establishmentId?: string) {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.client.rpc('queue_late_grade_sheet_reminder_jobs', {
      p_establishment_id: estId,
      p_campaign_id: campaignId,
      p_source: 'report_card_dashboard_late_reminder',
    });

    if (error) throw error;
    await this.kickoffQueueProcessing(campaignId);
    return data as {
      ok?: boolean;
      campaign_id?: string;
      queued_total?: number;
      late_teachers?: number;
      teachers_without_email?: number;
      message?: string;
      due_date?: string | null;
    };
  }

  async markReceived(campaignId: string, teacherRecordId: string, receivedAt?: string | null, notes?: string | null, establishmentId?: string) {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.client.rpc('mark_grade_sheet_campaign_received', {
      p_establishment_id: estId,
      p_campaign_id: campaignId,
      p_teacher_record_id: teacherRecordId,
      p_received_at: receivedAt ? new Date(receivedAt).toISOString() : new Date().toISOString(),
      p_received_notes: notes ?? null,
    });

    if (error) throw error;
    return data as { ok?: boolean; campaign_status?: string };
  }

  async kickoffQueueProcessing(campaignId: string, limit = 25): Promise<void> {
    await this.functions.invoke('process-grade-sheet-email-queue', {
      campaign_id: campaignId,
      limit,
      gap_ms: 350,
    });
  }

  isLateRecipient(recipient: GradeSheetCampaignRecipient, dueDate?: string | null, now = new Date()): boolean {
    if (!dueDate) return false;
    if (recipient.received_at || recipient.status === 'received' || recipient.status === 'completed' || recipient.status === 'no_email') {
      return false;
    }

    const due = new Date(`${dueDate}T23:59:59`);
    if (Number.isNaN(due.getTime())) return false;
    return due.getTime() < now.getTime();
  }
}
