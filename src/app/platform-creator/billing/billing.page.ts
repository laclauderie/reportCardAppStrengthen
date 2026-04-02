import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, ToastController } from '@ionic/angular';
import { RouterModule } from '@angular/router';
import { BillingService, BillingRow } from '../../services/billing.service';

@Component({
  selector: 'app-billing',
  templateUrl: './billing.page.html',
  styleUrls: ['./billing.page.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule, RouterModule],
})
export class BillingPage {
  loading = false;
  errorMsg: string | null = null;
  rows: BillingRow[] = [];
  togglingId: string | null = null;

  constructor(private readonly billing: BillingService, private readonly toastCtrl: ToastController) {}

  ionViewWillEnter() { this.reload(); }

  async reload() {
    this.loading = true;
    this.errorMsg = null;
    try { this.rows = await this.billing.listBilling(); }
    catch (e: any) { this.errorMsg = e?.message ?? 'Failed to load billing'; }
    finally { this.loading = false; }
  }

  async toggle(row: BillingRow) {
    this.togglingId = row.establishment_id;
    try {
      const next = row.status === 'suspended' ? 'active' : 'suspended';
      await this.billing.setStatus(row.establishment_id, next as any);
      (await this.toastCtrl.create({ message: `Billing set to ${next}.`, duration: 2200 })).present();
      await this.reload();
    } catch (e: any) {
      (await this.toastCtrl.create({ message: e?.message ?? 'Update failed', color: 'danger', duration: 3500 })).present();
    } finally {
      this.togglingId = null;
    }
  }
}
