import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { EstablishmentsService } from './establishments.service';

/**
 * Canonical billing row for the new schema (establishment_billing).
 */
export type BillingRow = {
  establishment_id: string;
  establishment_name: string;
  status: 'trial' | 'active' | 'past_due' | 'suspended';
  plan: string | null;
  current_period_end: string | null;
  updated_at: string | null;

  // Backward-compat alias used by older templates
  valid_until: string | null;
};

/**
 * Backward-compat type used by older pages.
 */
export type SubscriptionRow = BillingRow;

/**
 * Backward-compat type used by older GlobalAdmin billing pages.
 * NOTE: payments table is not in the new schema, so listPayments() returns [].
 */
export type PaymentRow = {
  establishment_id: string;
  amount: number | null;
  currency: string | null;
  paid_at: string | null;
  reference: string | null;
};

@Injectable({ providedIn: 'root' })
export class BillingService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly establishmentsService: EstablishmentsService,
  ) {}

  async listBilling(): Promise<BillingRow[]> {
    const scopedEstablishments = await this.establishmentsService.listScoped();
    const establishmentIds = scopedEstablishments.map((row) => row.id);

    if (!establishmentIds.length) return [];

    const { data: bill, error: e2 } = await this.supabase.client
      .from('establishment_billing')
      .select('establishment_id,status,plan,current_period_end,updated_at')
      .in('establishment_id', establishmentIds);

    if (e2) throw e2;

    const billMap = new Map((bill ?? []).map((b: any) => [b.establishment_id, b]));

    return scopedEstablishments.map((e: any) => {
      const b = billMap.get(e.id);
      const current = b?.current_period_end ?? null;

      const row: BillingRow = {
        establishment_id: e.id,
        establishment_name: e.name,
        status: (b?.status ?? 'trial') as any,
        plan: b?.plan ?? 'standard',
        current_period_end: current,
        updated_at: b?.updated_at ?? null,
        valid_until: current,
      };
      return row;
    });
  }

  async setStatus(establishmentId: string, status: BillingRow['status']): Promise<void> {
    const { error } = await this.supabase.client.rpc('set_billing_status', {
      p_establishment_id: establishmentId,
      p_status: status,
    });
    if (error) throw error;
  }

  async listSubscriptions(): Promise<SubscriptionRow[]> {
    return this.listBilling();
  }

  async listPayments(): Promise<PaymentRow[]> {
    return [];
  }

  async ensureTrialSubscription(establishmentId: string): Promise<void> {
    const { error } = await this.supabase.client
      .from('establishment_billing')
      .upsert({ establishment_id: establishmentId, status: 'trial' }, { onConflict: 'establishment_id' });
    if (error) throw error;
  }
}
