import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, MenuController } from '@ionic/angular';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { EstablishmentsService, EstablishmentRow } from '../../../services/establishments.service';

type MenuItem = { title: string; url: string; icon: string };

@Component({
  selector: 'app-global-admin-layout',
  templateUrl: './global-admin-layout.component.html',
  styleUrls: ['./global-admin-layout.component.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule, RouterModule],
})
export class GlobalAdminLayoutComponent {
  readonly appPages: MenuItem[] = [
    { title: 'Dashboard', url: '/global-admin/dashboard', icon: 'speedometer-outline' },
    { title: 'Establishments', url: '/global-admin/establishments', icon: 'business-outline' },
    { title: 'Billing', url: '/global-admin/billing', icon: 'card-outline' },
    { title: 'Invites', url: '/global-admin/invites', icon: 'mail-outline' },
  ];

  scopedEstablishments: EstablishmentRow[] = [];

  constructor(
    private readonly auth: AuthService,
    private readonly router: Router,
    private readonly menuCtrl: MenuController,
    private readonly establishments: EstablishmentsService,
  ) {}

  async ionViewWillEnter() {
    await this.loadScopedEstablishments();
  }

  async loadScopedEstablishments() {
    try {
      this.scopedEstablishments = await this.establishments.listScoped();
    } catch (error) {
      console.warn('[GlobalAdminLayout] failed to load scoped establishments', error);
      this.scopedEstablishments = [];
    }
  }

  async navigate(url: string) {
    await this.menuCtrl.close('ga-menu');
    await this.router.navigateByUrl(url);
  }

  async openScopedEstablishment(establishmentId: string) {
    await this.menuCtrl.close('ga-menu');
    await this.router.navigate(['/global-admin/establishments', establishmentId]);
  }

  async logout() {
    await this.menuCtrl.close('ga-menu');
    await this.auth.signOut();
    await this.router.navigateByUrl('/landing');
  }
}
