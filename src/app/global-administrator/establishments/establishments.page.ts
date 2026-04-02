import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, ToastController } from '@ionic/angular';
import { Router, RouterModule } from '@angular/router';
import { EstablishmentsService, EstablishmentRow } from '../../services/establishments.service';

@Component({
  selector: 'app-global-admin-establishments',
  templateUrl: './establishments.page.html',
  styleUrls: ['./establishments.page.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule, RouterModule],
})
export class GlobalAdminEstablishmentsPage {
  loading = false;
  rows: EstablishmentRow[] = [];
  errorMsg: string | null = null;

  constructor(
    private readonly establishments: EstablishmentsService,
    private readonly router: Router,
    private readonly toastCtrl: ToastController,
  ) {}

  ionViewWillEnter() {
    void this.reload();
  }

  async reload() {
    try {
      this.loading = true;
      this.errorMsg = null;
      this.rows = await this.establishments.listScoped();
    } catch (e: any) {
      this.errorMsg = e?.message ?? 'Failed to load establishments';
      await this.toast(this.errorMsg ?? 'Failed to load establishments', 'danger');
    } finally {
      this.loading = false;
    }
  }

  openDetail(r: EstablishmentRow) {
    // Explicit navigation is the most reliable under split-pane + menu
    void this.router.navigate(['/global-admin/establishments', r.id]);
  }

  async toggleSuspended(r: EstablishmentRow) {
    try {
      const updated = await this.establishments.setSuspended(r.id, !r.is_suspended, r.suspended_reason ?? null);
      this.rows = this.rows.map((x) => (x.id === updated.id ? updated : x));
    } catch (e: any) {
      await this.toast(e?.message ?? 'Failed to update suspension', 'danger');
    }
  }

  private async toast(message: string, color: 'success' | 'danger' | 'warning' | 'medium' = 'medium') {
    const t = await this.toastCtrl.create({ message, color, duration: 2200, position: 'bottom' });
    await t.present();
  }
}
