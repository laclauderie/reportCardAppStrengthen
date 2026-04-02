import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule, ToastController } from '@ionic/angular';
import { RouterModule } from '@angular/router';
import { BillingService, PaymentRow, SubscriptionRow } from '../../services/billing.service';
import { EstablishmentsService, EstablishmentRow } from '../../services/establishments.service';

@Component({
  selector: 'app-global-admin-billing',
  templateUrl: './billing.page.html',
  styleUrls: ['./billing.page.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule, FormsModule, RouterModule],
})
export class GlobalAdminBillingPage {
  loading = false;
  establishments: EstablishmentRow[] = [];
  subscriptions: SubscriptionRow[] = [];
  payments: PaymentRow[] = [];

  selectedEstablishmentId: string | 'all' = 'all';

  constructor(
    private readonly billing: BillingService,
    private readonly establishmentsSvc: EstablishmentsService,
    private readonly toastCtrl: ToastController
  ) {}

  ionViewWillEnter() {
    this.reload();
  }

  async reload() {
    this.loading = true;
    try {
      this.establishments = await this.establishmentsSvc.listScoped();
      this.subscriptions = await this.billing.listSubscriptions();
      this.payments = await this.billing.listPayments();
    } catch (e: any) {
      const t = await this.toastCtrl.create({
        message: e?.message ?? 'Failed to load billing',
        color: 'danger',
        duration: 3500,
      });
      await t.present();
    } finally {
      this.loading = false;
    }
  }

  nameOf(id: string) {
    return this.establishments.find((e) => e.id === id)?.name ?? id;
  }

  get filteredPayments(): PaymentRow[] {
    if (this.selectedEstablishmentId === 'all') return this.payments;
    return this.payments.filter((p) => p.establishment_id === this.selectedEstablishmentId);
  }

  get filteredSubscriptions(): SubscriptionRow[] {
    if (this.selectedEstablishmentId === 'all') return this.subscriptions;
    return this.subscriptions.filter((s) => s.establishment_id === this.selectedEstablishmentId);
  }
}
