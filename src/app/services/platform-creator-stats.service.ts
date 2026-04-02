import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';

export type PlatformCreatorStats = {
  establishments: number;
  pendingRequests: number;
  globalAdmins: number;
  activeSubscriptions: number;
};

@Injectable({ providedIn: 'root' })
export class PlatformCreatorStatsService {
  constructor(private readonly supabase: SupabaseService) {}

  async getStats(): Promise<PlatformCreatorStats> {
    const { data: rpcData, error: rpcErr } = await this.supabase.client.rpc('platform_creator_stats', {});
    if (!rpcErr && rpcData) return rpcData as PlatformCreatorStats;

    const { count: establishments, error: e1 } = await this.supabase.client
      .from('establishments')
      .select('*', { count: 'exact', head: true });
    if (e1) throw e1;

    const { count: pendingRequests, error: e2 } = await this.supabase.client
      .from('establishment_requests')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'pending');
    if (e2) throw e2;

    const { count: globalAdmins, error: e3 } = await this.supabase.client
      .from('memberships')
      .select('*', { count: 'exact', head: true })
      .eq('role', 'AdministratorGlobal');
    if (e3) throw e3;

    const { count: activeSubscriptions, error: e4 } = await this.supabase.client
      .from('establishment_billing')
      .select('*', { count: 'exact', head: true })
      .in('status', ['trial', 'active', 'past_due']);
    if (e4) throw e4;

    return {
      establishments: establishments ?? 0,
      pendingRequests: pendingRequests ?? 0,
      globalAdmins: globalAdmins ?? 0,
      activeSubscriptions: activeSubscriptions ?? 0,
    };
  }
}
