import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule, ToastController } from '@ionic/angular';
import { Router, RouterModule } from '@angular/router';
import { AuthExtendedService } from '../../services/auth-extended.service';

@Component({
  selector: 'app-change-password',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, RouterModule],
  templateUrl: './change-password.page.html',
  styleUrls: ['./change-password.page.scss'],
})
export class ChangePasswordPage implements OnInit {
  password = '';
  confirmPassword = '';
  isBusy = false;
  hasSession = false;

  constructor(
    private auth: AuthExtendedService,
    private toast: ToastController,
    private router: Router
  ) {}

  async ngOnInit() {
    const { data } = await this.auth.getSession();
    this.hasSession = !!data.session;
  }

  async onChange() {
    if (!this.password || !this.confirmPassword) {
      await this.showToast('Please fill all fields.');
      return;
    }
    if (this.password !== this.confirmPassword) {
      await this.showToast('Passwords do not match.');
      return;
    }
    if (this.password.length < 6) {
      await this.showToast('Password must be at least 6 characters.');
      return;
    }

    this.isBusy = true;
    try {
      const res = await this.auth.changePassword(this.password);
      if (!res.ok) {
        await this.showToast(res.message);
        return;
      }
      await this.showToast('Password updated.');
      // If this was a reset flow, user is now authenticated; send them to login/home
      await this.router.navigateByUrl('/login');
    } finally {
      this.isBusy = false;
    }
  }

  private async showToast(message: string) {
    const t = await this.toast.create({ message, duration: 2600, position: 'bottom' });
    await t.present();
  }
}
