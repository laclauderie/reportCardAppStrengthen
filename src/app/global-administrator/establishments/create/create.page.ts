import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule, ToastController } from '@ionic/angular';
import { RouterModule, Router } from '@angular/router';
import { EstablishmentsService } from '../../../services/establishments.service';
import { BillingService } from '../../../services/billing.service';

@Component({
  selector: 'app-global-admin-establishment-create',
  templateUrl: './create.page.html',
  styleUrls: ['./create.page.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule, FormsModule, RouterModule],
})
export class GlobalAdminEstablishmentCreatePage {
  saving = false;

  name = '';
  country = 'Cameroon';
  city = '';
  systemCode: 'CM-FR' | 'CM-EN' = 'CM-FR';

  constructor(
    private readonly establishments: EstablishmentsService,
    private readonly billing: BillingService,
    private readonly router: Router,
    private readonly toastCtrl: ToastController
  ) {}

  async save() {
    const nm = this.name.trim();
    if (!nm) {
      const t = await this.toastCtrl.create({ message: 'Name is required', color: 'warning', duration: 2000 });
      await t.present();
      return;
    }
    if (!this.city.trim()) {
      const t = await this.toastCtrl.create({ message: 'City is required', color: 'warning', duration: 2000 });
      await t.present();
      return;
    }

    this.saving = true;
    try {
      const row = await this.establishments.create(nm, this.systemCode);

      await this.establishments.updateProfile(row.id, {
        country: this.country.trim() || null,
        city: this.city.trim() || null,
        system_code: this.systemCode,
        language_preference: this.systemCode === 'CM-FR' ? 'fr' : 'en',
      });

      await this.billing.ensureTrialSubscription(row.id);

      const t = await this.toastCtrl.create({ message: 'Establishment created', duration: 2000, position: 'top' });
      await t.present();
      await this.router.navigate(['/global-admin/establishments', row.id]);
    } catch (e: any) {
      const t = await this.toastCtrl.create({
        message: e?.message ?? 'Failed to create establishment',
        color: 'danger',
        duration: 3500,
        position: 'top',
      });
      await t.present();
    } finally {
      this.saving = false;
    }
  }
}
