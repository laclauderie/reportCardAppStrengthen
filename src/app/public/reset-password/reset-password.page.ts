import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule, ToastController } from '@ionic/angular';
import { RouterModule } from '@angular/router';
import { AuthExtendedService } from '../../services/auth-extended.service';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, RouterModule],
  templateUrl: './reset-password.page.html',
  styleUrls: ['./reset-password.page.scss'],
})
export class ResetPasswordPage {
  email = '';
  isBusy = false;

  constructor(private auth: AuthExtendedService, private toast: ToastController) {}

  async onSend() {
    if (!this.email) {
      await this.showToast('Please enter your email.');
      return;
    }

    this.isBusy = true;
    try {
      // If you want to force redirectTo in code, set it here:
      // const redirectTo = `${window.location.origin}/change-password`;
      const res = await this.auth.requestPasswordReset(this.email.trim());
      if (!res.ok) {
        await this.showToast(res.message);
        return;
      }
      await this.showToast('Password reset email sent. Check your inbox.');
    } finally {
      this.isBusy = false;
    }
  }

  private async showToast(message: string) {
    const t = await this.toast.create({ message, duration: 2600, position: 'bottom' });
    await t.present();
  }
}
