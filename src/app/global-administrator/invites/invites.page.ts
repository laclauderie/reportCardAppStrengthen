import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule, ToastController } from '@ionic/angular';
import { RouterModule } from '@angular/router';
import { InvitesService, InviteRow } from '../../services/invites.service';
import { EstablishmentsService, EstablishmentRow } from '../../services/establishments.service';
import { GlobalAdminService } from '../../services/global-admin.service';

@Component({
  selector: 'app-global-admin-invites',
  templateUrl: './invites.page.html',
  styleUrls: ['./invites.page.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule, FormsModule, RouterModule],
})
export class GlobalAdminInvitesPage {
  loading = false;
  invites: InviteRow[] = [];
  establishments: EstablishmentRow[] = [];

  roleFilter: string | 'all' = 'all';

  constructor(
    private readonly invitesSvc: InvitesService,
    private readonly establishmentsSvc: EstablishmentsService,
    private readonly ga: GlobalAdminService,
    private readonly toastCtrl: ToastController
  ) {}

  ionViewWillEnter() {
    this.reload();
  }

  async reload() {
    this.loading = true;
    try {
      this.establishments = await this.establishmentsSvc.listScoped();
      this.invites = await this.invitesSvc.listRecent(80);
    } catch (e: any) {
      const t = await this.toastCtrl.create({
        message: e?.message ?? 'Failed to load invites',
        color: 'danger',
        duration: 3500,
      });
      await t.present();
    } finally {
      this.loading = false;
    }
  }

  nameOf(id: string | null) {
    if (!id) return '—';
    return this.establishments.find((e) => e.id === id)?.name ?? id;
  }

  get filtered(): InviteRow[] {
    const scopeIds = new Set(this.establishments.map((e) => e.id));
    let rows = this.invites.filter((i) => !i.establishment_id || scopeIds.has(i.establishment_id));
    if (this.roleFilter !== 'all') rows = rows.filter((i) => i.role === this.roleFilter);
    return rows;
  }

  isUsed(i: InviteRow) {
    return !!(i.used || i.used_at);
  }

  async resend(i: InviteRow) {
    if (this.isUsed(i)) return;
    try {
      await this.ga.resendInviteEmail(i.code);
      const t = await this.toastCtrl.create({ message: 'Invite resent.', duration: 2500, position: 'top' });
      await t.present();
    } catch (e: any) {
      const t = await this.toastCtrl.create({ message: e?.message ?? 'Resend failed', color: 'danger', duration: 3500 });
      await t.present();
    }
  }
}
