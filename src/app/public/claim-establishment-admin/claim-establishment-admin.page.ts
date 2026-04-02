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
  selector: 'app-claim-establishment-admin',
  templateUrl: './claim-establishment-admin.page.html',
  styleUrls: ['./claim-establishment-admin.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonContent,
    IonHeader,
    IonTitle,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonList,
    IonItem,
    IonLabel,
    IonInput,
    IonButton,
    IonText,
    IonNote,
    IonSpinner,
  ],
})
export class ClaimEstablishmentAdminPage {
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
    // Cross-browser: enforce uppercase invite codes without relying on 
    this.code = (this.code ?? '').replace(/\s+/g, '').toUpperCase();
  }

  async submit() {
    const err = this.validate();
    if (err) {
      await this.show(err, 'warning');
      return;
    }

    this.busy = true;
    try {
      if (this.existingAccount) {
        await this.auth.signInWithPassword(this.email.trim(), this.password);
      } else {
        await this.auth.signUp(this.email.trim(), this.password);
        // If email confirmations are disabled, we can sign in immediately.
        try {
          await this.auth.signInWithPassword(this.email.trim(), this.password);
        } catch {
          // Ignore; if confirmation is required, user must confirm then sign in.
        }
      }

      const session = await this.auth.getSession();
      if (!session?.user) {
        await this.show('Please confirm your email, then sign in and claim again.', 'warning');
        return;
      }

      await this.claim.claimInvite(this.code.trim(), this.fullName.trim(), this.phone?.trim() || null);

      await this.show('Invite claimed successfully!', 'success');
      await this.router.navigateByUrl('/establishment-admin/dashboard', { replaceUrl: true });
    } catch (e: any) {
      const msg = e?.message ?? 'Something went wrong';
      await this.show(msg, 'danger');
    } finally {
      this.busy = false;
    }
  }
}
