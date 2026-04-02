import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';

export type GlobalAdminRow = {
  user_id: string;
  role: string;
  establishment_id: string | null;
  created_at?: string | null;
};

@Injectable({ providedIn: 'root' })
export class MembershipsService {
  constructor(private readonly supabase: SupabaseService) {}

  async listGlobalAdmins(): Promise<GlobalAdminRow[]> {
    const { data, error } = await this.supabase.client
      .from('memberships')
      .select('user_id,role,establishment_id,created_at')
      .eq('role', 'AdministratorGlobal')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data ?? []) as GlobalAdminRow[];
  }

  async resetGlobalAdminAccess(userId: string): Promise<void> {
    const { error } = await this.supabase.client.rpc('reset_global_admin_access', { p_user_id: userId });
    if (error) throw error;
  }
}
