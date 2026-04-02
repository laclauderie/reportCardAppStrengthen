import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';

@Injectable({
  providedIn: 'root',
})
export class PlatformCreatorService {
  constructor(private supabaseService: SupabaseService) {}

  /**
   * Shortcut to Supabase client
   */
  private get supabase() {
    return this.supabaseService.client;
  }

  /**
   * Get pending establishment requests
   */
  async getPendingRequests() {
    const { data, error } = await this.supabase
      .from('establishment_requests')
      .select('*')
      .eq('status', 'pending')
      .order('created_at', { ascending: false });

    if (error) throw error;

    return data ?? [];
  }

  /**
   * Get all establishments
   */
  async getEstablishments() {
    const { data, error } = await this.supabase
      .from('establishments')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    return data ?? [];
  }

  /**
   * Get global admins
   */
  async getGlobalAdmins() {
    const { data, error } = await this.supabase
      .from('profiles')
      .select('*')
      .eq('role', 'AdministratorGlobal')
      .order('created_at', { ascending: false });

    if (error) throw error;

    return data ?? [];
  }

  /**
   * Approve establishment request
   */
  async approveRequest(requestId: number, adminEmail: string) {
    const { data, error } = await this.supabase.rpc(
      'approve_establishment_request',
      {
        p_request_id: requestId,
        p_admin_email: adminEmail,
      }
    );

    if (error) throw error;

    return data;
  }

  /**
   * Reject establishment request
   */
  async rejectRequest(requestId: number, reason?: string) {
    const { data, error } = await this.supabase.rpc(
      'reject_establishment_request',
      {
        p_request_id: requestId,
        p_reason: reason ?? null,
      }
    );

    if (error) throw error;

    return data;
  }
}