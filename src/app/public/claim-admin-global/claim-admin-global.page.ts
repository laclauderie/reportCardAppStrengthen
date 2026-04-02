import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular/standalone';

import { AuthService } from '../../services/auth.service';
import { InviteClaimService } from '../../services/invite-claim.service';

@Component({
  selector: 'app-claim-admin-global',
  templateUrl: './claim-admin-global.page.html',
  styleUrls: ['./claim-admin-global.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,

    IonContent,
    IonHeader,
    IonToolbar,
    IonTitle,

    IonButtons,
    IonBackButton,
    IonButton,

    IonList,
    IonItem,
    IonLabel,
    IonInput,

    IonText,
    IonNote,
    IonSpinner,
  ],
})
export class ClaimAdminGlobalPage {
  code = '';
  fullName = '';
  phone = '';
  email = '';
  password = '';
  confirmPassword = '';
  existingAccount = false;

  busy = false;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly auth: AuthService,
    private readonly claim: InviteClaimService,
    private readonly toast: ToastController
  ) {
    this.route.queryParamMap.subscribe((qp) => {
      const c = qp.get('code');
      if (c) this.code = c;
    });
  }

  private async show(message: string, color: 'success' | 'warning' | 'danger' = 'warning') {
    const t = await this.toast.create({
      message,
      duration: 2500,
      position: 'top',
      color,
    });
    await t.present();
  }

  private validate(): string | null {
    if (!this.code?.trim()) return 'Invite code is required.';
    if (!this.fullName?.trim()) return 'Full name is required.';
    if (!this.email?.trim()) return 'Email is required.';
    if (!this.password) return 'Password is required.';
    if (!this.existingAccount && this.password !== this.confirmPassword) return 'Passwords do not match.';
    return null;
  }

  formatCode() {
    this.code = (this.code ?? '').replace(/\s+/g, '').toUpperCase();
  }

  /**
   * IMPORTANT FLOW:
   * - Always try SIGN IN first (avoids "user already registered" blocking claim)
   * - If sign-in fails AND user is creating a new account, try SIGN UP
   * - If sign-up says "already registered", fall back to SIGN IN
   * - Only after we have a session user -> call claimInvite() to set membership/scopes
   */
  private async ensureAuthenticated(emailRaw: string, password: string, allowSignup: boolean) {
    const email = emailRaw.trim().toLowerCase();

    // 1) Try sign in first
    try {
      await this.auth.signInWithPassword(email, password);
      return;
    } catch (signInErr: any) {
      if (!allowSignup) throw signInErr;
      // continue to signup attempt
    }

    // 2) Try sign up (new account path)
    try {
      await this.auth.signUp(email, password);
    } catch (signUpErr: any) {
      const msg = (signUpErr?.message ?? '').toLowerCase();

      // If already registered, fall back to sign-in
      const already =
        msg.includes('already registered') ||
        msg.includes('user already registered') ||
        msg.includes('already exists') ||
        msg.includes('user exists');

      if (!already) throw signUpErr;

      // Attempt sign in again
      await this.auth.signInWithPassword(email, password);
      return;
    }

    // 3) After successful sign up, attempt sign in.
    // If email confirmation is required, this may fail; we will handle it by checking session.
    try {
      await this.auth.signInWithPassword(email, password);
    } catch {
      // ignore here; session check below will handle "confirm email" cases
    }
  }

  async submit() {
    const err = this.validate();
    if (err) {
      await this.show(err, 'warning');
      return;
    }

    this.busy = true;
    try {
      await this.ensureAuthenticated(this.email, this.password, !this.existingAccount);

      const session = await this.auth.getSession();
      if (!session?.user) {
        await this.show('Please confirm your email, then sign in and claim again.', 'warning');
        return;
      }

      // ✅ membership/scopes are set here (RPC), after authentication exists
      await this.claim.claimInvite(this.code.trim(), this.fullName.trim(), this.phone?.trim() || null);

      await this.show('Invite claimed successfully!', 'success');
      await this.router.navigateByUrl('/global-admin/dashboard', { replaceUrl: true });
    } catch (e: any) {
      const msg = e?.message ?? 'Something went wrong';
      await this.show(msg, 'danger');
    } finally {
      this.busy = false;
    }
  }
}
