import { Injectable } from '@angular/core';
import { SupabaseFunctionsService } from './supabase-functions.service';
import { SupabaseService } from './supabase.service';

export type ReportCardEmailQueueSummary = {
  queued: number;
  processing: number;
  sent: number;
  failed: number;
  dead_letter: number;
  total: number;
};

@Injectable({ providedIn: 'root' })
export class ReportCardDeliveryService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly functions: SupabaseFunctionsService,
  ) {}

  private get client() {
    return this.supabase.client;
  }

  private resolveEstablishmentId(establishmentId?: string): string {
    const value = String(establishmentId ?? localStorage.getItem('rc_establishment_id') ?? '').trim();
    if (!value) throw new Error('No establishment selected. Please pick or sign into an establishment first.');
    return value;
  }

  async getQueueSummary(runId: string, establishmentId?: string): Promise<ReportCardEmailQueueSummary> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.client.rpc('get_report_card_email_queue_summary', {
      p_establishment_id: estId,
      p_report_card_run_id: runId,
    });

    if (error) throw error;
    return {
      queued: Number((data as any)?.queued ?? 0),
      processing: Number((data as any)?.processing ?? 0),
      sent: Number((data as any)?.sent ?? 0),
      failed: Number((data as any)?.failed ?? 0),
      dead_letter: Number((data as any)?.dead_letter ?? 0),
      total: Number((data as any)?.total ?? 0),
    };
  }

  async queueAndProcess(params: {
    reportCardRunId: string;
    notifyStudents: boolean;
    notifyParents: boolean;
    establishmentId?: string;
  }): Promise<{ queuedTotal: number; processed: number; sent: number; failed: number; remaining: number }> {
    const estId = this.resolveEstablishmentId(params.establishmentId);
    const queued = await this.functions.invoke<any>('queue-report-card-email-jobs', {
      establishment_id: estId,
      report_card_run_id: params.reportCardRunId,
      notify_students: params.notifyStudents,
      notify_parents: params.notifyParents,
      source: 'report_card_finalize_manual',
    });

    let processed = { processed: 0, sent: 0, failed: 0, remaining: Number(queued?.queued_total ?? 0) };
    try {
      const immediate = await this.functions.invoke<any>('process-report-card-email-queue', {
        report_card_run_id: params.reportCardRunId,
        limit: 25,
        gap_ms: 900,
      });
      processed = {
        processed: Number(immediate?.processed ?? 0),
        sent: Number(immediate?.sent ?? 0),
        failed: Number(immediate?.failed ?? 0),
        remaining: Number(immediate?.remaining ?? 0),
      };
    } catch {
      // Queue created successfully even if immediate processing could not complete.
    }

    return {
      queuedTotal: Number(queued?.queued_total ?? 0),
      ...processed,
    };
  }

  async processPending(runId: string): Promise<{ processed: number; sent: number; failed: number; remaining: number }> {
    const result = await this.functions.invoke<any>('process-report-card-email-queue', {
      report_card_run_id: runId,
      limit: 25,
      gap_ms: 900,
    });
    return {
      processed: Number(result?.processed ?? 0),
      sent: Number(result?.sent ?? 0),
      failed: Number(result?.failed ?? 0),
      remaining: Number(result?.remaining ?? 0),
    };
  }
}
