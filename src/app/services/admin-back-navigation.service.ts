import { Injectable, inject } from '@angular/core';
import { Location } from '@angular/common';
import { Router } from '@angular/router';

@Injectable({ providedIn: 'root' })
export class AdminBackNavigationService {
  private readonly location = inject(Location);
  private readonly router = inject(Router);

  async backOrNavigate(fallbackUrl: string): Promise<void> {
    const hasHistory = typeof window !== 'undefined' && window.history.length > 1;

    if (hasHistory) {
      this.location.back();
      return;
    }

    await this.router.navigateByUrl(fallbackUrl, { replaceUrl: true });
  }
}
