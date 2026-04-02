import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';

export type AppRole =
  | 'PlatformCreator'
  | 'AdministratorGlobal'
  | 'AdministratorEstablishment'
  | 'Teacher'
  | 'Student'
  | 'Parent';

const ROLE_PRIORITY: AppRole[] = [
  'PlatformCreator',
  'AdministratorGlobal',
  'AdministratorEstablishment',
  'Teacher',
  'Student',
  'Parent',
];

@Injectable({ providedIn: 'root' })
export class RoleRoutingService {
  constructor(private sb: SupabaseService) {}

  /**
   * Source of truth: memberships table.
   * NOTE: In the new schema, profiles.role / preferred_establishment_id do NOT exist.
   */
  async getPostLoginUrl(): Promise<string> {
    const { data: userRes } = await this.sb.client.auth.getUser();
    const user = userRes?.user;
    if (!user) return '/landing';

    const { data: rows, error } = await this.sb.client
      .from('memberships')
      .select('role, establishment_id')
      .eq('user_id', user.id);

    if (error) {
      console.error('[RoleRouting] memberships query failed', error);
      return '/landing';
    }

    if (!rows || rows.length === 0) return '/landing';

    const roles = rows
      .map((r: any) => r.role as AppRole)
      .filter((r: any) => ROLE_PRIORITY.includes(r));

    const chosen = this.pickHighestRole(roles);

    // Persist a default establishment id for scoped views (first non-null)
    const estRow = rows.find((r: any) => !!r.establishment_id);
    if (estRow?.establishment_id) localStorage.setItem('rc_establishment_id', estRow.establishment_id);

    return this.routeForRole(chosen);
  }

  private pickHighestRole(roles: AppRole[]): AppRole {
    for (const r of ROLE_PRIORITY) if (roles.includes(r)) return r;
    return 'Student';
  }

  /**
   * IMPORTANT: match app.routes.ts.
   * platform-creator is mounted under /platform-creator with child path 'dashboard'
   * (component file name is dashboardcreator, but route path is 'dashboard').
   */
  private routeForRole(role: AppRole): string {
    switch (role) {
      case 'PlatformCreator':
        return '/platform-creator/dashboard';
      case 'AdministratorGlobal':
        return '/global-admin/dashboard';
      case 'AdministratorEstablishment':
        return '/establishment-admin/dashboard';
      case 'Teacher':
        return '/teacher/dashboard';
      case 'Student':
        return '/student/dashboard';
      case 'Parent':
        return '/parent/dashboard';
      default:
        return '/landing';
    }
  }
}
