import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from 'src/app/services/auth.service';

export const platformCreatorGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const ok = await auth.isPlatformCreator();
  if (!ok) {
    await router.navigateByUrl('/login'); // or /not-authorized
    return false;
  }
  return true;
};