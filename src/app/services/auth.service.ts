import { Injectable } from '@angular/core';
import type { Session, User } from '@supabase/supabase-js';
import { SupabaseService } from './supabase.service';

export type AppMembershipRole =
  | 'PlatformCreator'
  | 'AdministratorGlobal'
  | 'AdministratorEstablishment'
  | 'Teacher'
  | 'Student'
  | 'Parent';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  constructor(private readonly supabase: SupabaseService) {}

  async getSession(): Promise<Session | null> {
    const { data, error } = await this.supabase.client.auth.getSession();
    if (error) throw error;
    return data.session ?? null;
  }

  async getUser(): Promise<User | null> {
    const { data, error } = await this.supabase.client.auth.getUser();
    if (error) throw error;
    return data.user ?? null;
  }

  async signInWithPassword(email: string, password: string): Promise<void> {
    const { error } = await this.supabase.client.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }

  async signUp(email: string, password: string, emailRedirectTo?: string): Promise<void> {
    const { error } = await this.supabase.client.auth.signUp({
      email,
      password,
      options: emailRedirectTo ? { emailRedirectTo } : undefined,
    });
    if (error) throw error;
  }

  async signOut(): Promise<void> {
    const { error } = await this.supabase.client.auth.signOut();
    if (error) throw error;
  }

  async hasRole(role: AppMembershipRole, requireNullEstablishment = false): Promise<boolean> {
    const { data: sessionData } = await this.supabase.client.auth.getSession();
    const user = sessionData.session?.user;
    if (!user) return false;

    let query = this.supabase.client
      .from('memberships')
      .select('user_id', { count: 'exact', head: false })
      .eq('user_id', user.id)
      .eq('role', role)
      .limit(1);

    if (requireNullEstablishment) {
      query = query.is('establishment_id', null);
    }

    const { data, error } = await query;

    if (error) {
      console.error(`[AuthService] hasRole(${role}) memberships query failed`, error);
      return false;
    }

    return Array.isArray(data) && data.length > 0;
  }

  async isPlatformCreator(): Promise<boolean> {
    return this.hasRole('PlatformCreator', true);
  }

  async isGlobalAdmin(): Promise<boolean> {
    return this.hasRole('AdministratorGlobal');
  }

  async isAdministratorEstablishment(): Promise<boolean> {
    return this.hasRole('AdministratorEstablishment');
  }

  async isTeacher(): Promise<boolean> {
    return this.hasRole('Teacher');
  }

  async isStudent(): Promise<boolean> {
    return this.hasRole('Student');
  }

  async isParent(): Promise<boolean> {
    return this.hasRole('Parent');
  }

  async listRoles(): Promise<{ role: string; establishment_id: string | null }[]> {
    const { data: sessionData } = await this.supabase.client.auth.getSession();
    const user = sessionData.session?.user;
    if (!user) return [];

    const { data, error } = await this.supabase.client
      .from('memberships')
      .select('role, establishment_id')
      .eq('user_id', user.id);

    if (error) throw error;
    return (data ?? []) as any[];
  }
}
