import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';

@Injectable({ providedIn: 'root' })
export class SupabaseFunctionsService {
  constructor(private readonly supabase: SupabaseService) {}

  async invoke<T = any>(
    functionName: string,
    body?: Record<string, unknown>,
  ): Promise<T> {
    const { data, error } = await this.supabase.client.functions.invoke(functionName, {
      body: body ?? {},
    });

    if (error) {
      throw error;
    }

    return data as T;
  }
}
