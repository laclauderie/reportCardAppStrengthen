import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, ToastController } from '@ionic/angular';
import { EstablishmentsService } from '../../services/establishments.service';
import { BillingService, BillingRow } from '../../services/billing.service';

@Component({
  selector: 'app-dashboardglobal',
  templateUrl: './dashboardglobal.page.html',
  styleUrls: ['./dashboardglobal.page.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule],
})
export class DashboardglobalPage {
  loading = false;

  establishmentsCount = 0;
  billing: BillingRow[] = [];

  constructor(
    private readonly establishments: EstablishmentsService,
    private readonly billingSvc: BillingService,
    private readonly toastCtrl: ToastController
  ) {}

  ionViewWillEnter() {
    this.reload();
  }

  async reload() {
    this.loading = true;
    try {
      const ests = await this.establishments.listScoped();
      this.establishmentsCount = ests.length;
      this.billing = await this.billingSvc.listBilling();
    } catch (e: any) {
      const t = await this.toastCtrl.create({
        message: e?.message ?? 'Failed to load dashboard',
        color: 'danger',
        duration: 3500,
      });
      await t.present();
    } finally {
      this.loading = false;
    }
  }

  countByStatus(status: BillingRow['status']) {
    return this.billing.filter((b) => b.status === status).length;
  }
}
