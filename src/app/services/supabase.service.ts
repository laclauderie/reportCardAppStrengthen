import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';

/**
 * Thin Supabase client wrapper.
 *
 * Expected environment structure:
 *   environment.supabase.url
 *   environment.supabase.anonKey
 *
 * (Falls back to legacy keys environment.supabaseUrl / environment.supabaseAnonKey if present.)
 */
@Injectable({
  providedIn: 'root',
})
export class SupabaseService {
  private readonly _client: SupabaseClient;

  constructor() {
    const url =
      (environment as any)?.supabase?.url ?? (environment as any)?.supabaseUrl ?? '';
    const anonKey =
      (environment as any)?.supabase?.anonKey ?? (environment as any)?.supabaseAnonKey ?? '';

    if (!url || !anonKey) {
      // eslint-disable-next-line no-console
      console.warn('[SupabaseService] Missing Supabase environment configuration (url/anonKey).');
    }

    this._client = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }

  get client(): SupabaseClient {
    return this._client;
  }
}
