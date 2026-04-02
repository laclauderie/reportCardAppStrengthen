import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { IonicModule, ToastController } from '@ionic/angular';
import { InviteResolverService } from '../../services/invite-resolver.service';

type CodeKind =
  | 'establishment-admin'
  | 'admin-global'
  | 'teacher'
  | 'student'
  | 'parent'
  | 'unknown';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, IonicModule, FormsModule, RouterModule],
  templateUrl: './register.page.html',
  styleUrls: ['./register.page.scss'],
})
export class RegisterPage {
  code = '';
  resolving = false;

  // Confirmed from your current routes
  readonly requestEstablishmentRoute = '/request-establishment';

  constructor(
    private router: Router,
    private toast: ToastController,
    private resolver: InviteResolverService
  ) {}

  formatCode() {
    // Cross-browser, avoids autocapitalize/inputmode warnings
    this.code = (this.code ?? '').replace(/\s+/g, '').toUpperCase();
  }

  /** Prefix-based routing (optional). If your backend codes are random, we resolve by edge function. */
  get codeKind(): CodeKind {
    const v = (this.code ?? '').trim().toUpperCase();
    if (v.startsWith('EST-')) return 'establishment-admin';
    if (v.startsWith('GLO-') || v.startsWith('ADM-') || v.startsWith('GAD-')) return 'admin-global';
    if (v.startsWith('TCH-')) return 'teacher';
    if (v.startsWith('STU-')) return 'student';
    if (v.startsWith('PAR-')) return 'parent';
    return 'unknown';
  }

  get isCodeValid(): boolean {
    const v = (this.code ?? '').trim().toUpperCase();
    // Accept either:
    // 1) Prefixed codes (if you enforce prefixes later)
    const prefixed = /^(EST|GLO|ADM|GAD|TCH|STU|PAR)-[A-Z0-9]{5,16}$/;
    // 2) Raw invite codes from rpc_create_invite (currently 8 chars by default)
    const raw = /^[A-Z0-9]{6,16}$/;
    return prefixed.test(v) || raw.test(v);
  }

  async continueWithCode() {
    this.formatCode();

    if (!this.isCodeValid) {
      await this.presentToast('Invalid code format. Example: ABC12345');
      return;
    }

    const code = this.code;
    const kind = this.codeKind;

    // If you ever decide to enforce prefixes, route directly.
    const directRoute =
      kind === 'establishment-admin'
        ? '/claim/establishment-admin'
        : kind === 'admin-global'
          ? '/claim/admin-global'
          : kind === 'teacher'
            ? '/claim/teacher'
            : kind === 'student'
              ? '/claim/student'
              : kind === 'parent'
                ? '/claim/parent'
                : null;

    if (directRoute) {
      await this.router.navigate([directRoute], { queryParams: { code } });
      return;
    }

    // Otherwise: resolve by looking up the invite role securely (no login required).
    try {
      this.resolving = true;
      const info = await this.resolver.resolve(code);

      if (!info.found) {
        await this.presentToast('Invite not found. Please check your code.');
        return;
      }
      if (info.is_used) {
        await this.presentToast('This code has already been used.');
        return;
      }
      if (info.is_expired) {
        await this.presentToast('This code has expired. Please request a new one.');
        return;
      }

      // Navigate to role-specific claim page returned by resolver
      await this.router.navigate([info.claim_path], { queryParams: { code } });
    } catch (e: any) {
      await this.presentToast(e?.message ?? 'Unable to verify code. Please try again.');
    } finally {
      this.resolving = false;
    }
  }

  async goRequestEstablishment() {
    await this.router.navigate([this.requestEstablishmentRoute]);
  }

  private async presentToast(message: string) {
    const t = await this.toast.create({ message, duration: 2600, position: 'bottom' });
    await t.present();
  }
}
