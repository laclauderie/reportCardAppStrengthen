import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonicModule, ModalController, ToastController } from '@ionic/angular';
import { EstablishmentRow } from '../../../../services/establishments.service';
import { GlobalAdminsEnterpriseService } from '../../../../services/global-admins-enterprise.service';

@Component({
  selector: 'app-create-admin-global-modal',
  templateUrl: './create-admin-global-modal.component.html',
  styleUrls: ['./create-admin-global-modal.component.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule],
})
export class CreateAdminGlobalModalComponent {
  @Input() establishments: EstablishmentRow[] = [];

  email = '';
  selectedEstablishmentIds: string[] = [];
  saving = false;

  constructor(
    private readonly svc: GlobalAdminsEnterpriseService,
    private readonly modalCtrl: ModalController,
    private readonly toastCtrl: ToastController,
  ) {}

  async save() {
    const email = this.email.trim().toLowerCase();
    const establishmentIds = Array.from(new Set(this.selectedEstablishmentIds.filter(Boolean)));

    if (!email) {
      await this.toast('Please enter the Global Admin email.', 'warning');
      return;
    }

    if (establishmentIds.length === 0) {
      await this.toast('Please choose at least one establishment.', 'warning');
      return;
    }

    try {
      this.saving = true;
      const result = await this.svc.createAdminGlobalInvite({ email, establishmentIds });
      await this.toast(`Invite created. Code: ${result.invite_code}`, 'success', 4200);
      await this.modalCtrl.dismiss(result, 'created');
    } catch (e: any) {
      await this.toast(e?.message ?? 'Unable to create invite', 'danger', 4200);
    } finally {
      this.saving = false;
    }
  }

  dismiss() {
    return this.modalCtrl.dismiss(null, 'cancel');
  }

  private async toast(
    message: string,
    color: 'success' | 'danger' | 'warning' | 'medium' = 'medium',
    duration = 2500,
  ) {
    const toast = await this.toastCtrl.create({ message, color, duration, position: 'bottom' });
    await toast.present();
  }
}
