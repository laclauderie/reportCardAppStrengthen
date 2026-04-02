import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonicModule, ModalController, ToastController } from '@ionic/angular';
import { ActiveGlobalAdmin, GlobalAdminsEnterpriseService } from '../../../../services/global-admins-enterprise.service';
import { EstablishmentRow } from '../../../../services/establishments.service';

@Component({
  selector: 'app-edit-scopes-modal',
  templateUrl: './edit-scopes-modal.component.html',
  styleUrls: ['./edit-scopes-modal.component.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule],
})
export class EditScopesModalComponent {
  private _admin!: ActiveGlobalAdmin;
  private _establishments: EstablishmentRow[] = [];

  @Input()
  set admin(value: ActiveGlobalAdmin) {
    this._admin = value;
    this.syncSelectedEstablishmentIds();
  }
  get admin(): ActiveGlobalAdmin {
    return this._admin;
  }

  @Input()
  set establishments(value: EstablishmentRow[]) {
    this._establishments = Array.isArray(value) ? value : [];
    this.syncSelectedEstablishmentIds();
  }
  get establishments(): EstablishmentRow[] {
    return this._establishments;
  }

  selectedEstablishmentIds: string[] = [];
  saving = false;

  constructor(
    private readonly svc: GlobalAdminsEnterpriseService,
    private readonly modalCtrl: ModalController,
    private readonly toastCtrl: ToastController,
  ) {}

  get scopedEstablishments(): EstablishmentRow[] {
    const selected = new Set(this.selectedEstablishmentIds);
    return this.establishments
      .filter((est) => selected.has(est.id))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async save() {
    if (!this.admin?.user_id) {
      await this.toast('Missing Global Admin.', 'danger');
      return;
    }

    try {
      this.saving = true;
      await this.svc.setAdminScopes({
        userId: this.admin.user_id,
        establishmentIds: Array.from(new Set(this.selectedEstablishmentIds.filter(Boolean))),
        previousEstablishmentIds: (this.admin.scopes ?? []).map((scope) => scope.establishment_id),
        adminEmail: this.admin.email,
        notifyAddedScopes: true,
      });
      await this.toast('Scopes updated.', 'success');
      await this.modalCtrl.dismiss({ ok: true }, 'saved');
    } catch (e: any) {
      await this.toast(e?.message ?? 'Unable to update scopes', 'danger', 4200);
    } finally {
      this.saving = false;
    }
  }

  dismiss() {
    return this.modalCtrl.dismiss(null, 'cancel');
  }

  private syncSelectedEstablishmentIds() {
    const currentScopeIds = (this.admin?.scopes ?? []).map((scope) => scope.establishment_id).filter(Boolean);
    const merged = [...this.selectedEstablishmentIds, ...currentScopeIds];
    this.selectedEstablishmentIds = Array.from(new Set(merged));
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
