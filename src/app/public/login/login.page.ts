import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule, ToastController } from '@ionic/angular';
import { Router, RouterModule } from '@angular/router';
import { AuthExtendedService } from '../../services/auth-extended.service';
import { RoleRoutingService } from '../../services/role-routing.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, RouterModule],
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
})
export class LoginPage implements OnInit {
  email = '';
  password = '';

  rememberMe = false;
  showPassword = false;
  isBusy = false;

  constructor(
    private auth: AuthExtendedService,
    private roleRouting: RoleRoutingService,
    private toast: ToastController,
    private router: Router
  ) {}

  ngOnInit() {
    // Restore rememberMe + email only if enabled
    const remember = localStorage.getItem('rc_remember_me') === 'true';
    this.rememberMe = remember;

    if (remember) {
      const savedEmail = localStorage.getItem('rc_auth_email');
      if (savedEmail) this.email = savedEmail;
    } else {
      // ensure old values don't keep showing
      localStorage.removeItem('rc_auth_email');
    }
  }

  toggleShowPassword() {
    this.showPassword = !this.showPassword;
  }

  async onLogin() {
    const email = this.email.trim();
    if (!email || !this.password) {
      await this.showToast('Please enter email and password.', 'warning');
      return;
    }

    this.isBusy = true;
    try {
      const res = await this.auth.signIn(email, this.password);
      if (!res.ok) {
        await this.showToast(res.message, 'danger');
        return;
      }

      // Save preference
      localStorage.setItem('rc_remember_me', String(this.rememberMe));
      if (this.rememberMe) localStorage.setItem('rc_auth_email', email);
      else localStorage.removeItem('rc_auth_email');

      // ✅ Role-based redirect
      const url = await this.roleRouting.getPostLoginUrl();

      await this.router.navigateByUrl(url, { replaceUrl: true });
    } catch (e: any) {
      await this.showToast(e?.message ?? 'Login failed.', 'danger');
    } finally {
      this.isBusy = false;
    }
  }

  private async showToast(message: string, color: 'success' | 'warning' | 'danger' = 'success') {
    const t = await this.toast.create({ message, duration: 2600, color, position: 'bottom' });
    await t.present();
  }
}

