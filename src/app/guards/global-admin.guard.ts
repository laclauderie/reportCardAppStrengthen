import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from 'src/app/services/auth.service';

/**
 * Guards the Global Administrator (AdministratorGlobal) area.
 */
export const globalAdminGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const ok = await auth.isGlobalAdmin();
  if (!ok) {
    await router.navigateByUrl('/login');
    return false;
  }
  return true;
};
