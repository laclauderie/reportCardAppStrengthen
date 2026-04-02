// PATCH: add helper methods to retrieve and trigger email queue

import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';

@Injectable({
  providedIn: 'root'
})
export class EmailDebugService {

  constructor(private supabase: SupabaseService) {}

  // Fetch pending emails in queue
  async getPendingEmails(limit: number = 50) {
    const { data, error } = await this.supabase.client
      .from('email_queue')
      .select('*')
      .eq('status', 'pending')
      .limit(limit);

    if (error) {
      console.error('[EmailDebug] getPendingEmails error:', error);
      throw error;
    }

    return data;
  }

  // Fetch sent emails
  async getSentEmails(limit: number = 50) {
    const { data, error } = await this.supabase.client
      .from('email_queue')
      .select('*')
      .eq('status', 'sent')
      .limit(limit);

    if (error) {
      console.error('[EmailDebug] getSentEmails error:', error);
      throw error;
    }

    return data;
  }

  // Manually trigger processing via edge function
  async triggerEmailProcessing(limit: number = 12) {
    const { data, error } = await this.supabase.client.functions.invoke(
      'process-email-queue',
      { body: { limit } }
    );

    if (error) {
      console.error('[EmailDebug] triggerEmailProcessing error:', error);
      throw error;
    }

    return data;
  }
}
