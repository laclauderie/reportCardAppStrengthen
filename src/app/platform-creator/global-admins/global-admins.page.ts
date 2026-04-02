import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, AlertController, ModalController, ToastController } from '@ionic/angular';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';

import { GlobalAdminsEnterpriseService, ActiveGlobalAdmin, PendingInvite } from '../../services/global-admins-enterprise.service';
import { EstablishmentRow } from '../../services/establishments.service';

import { CreateAdminGlobalModalComponent } from './components/create-admin-global-modal/create-admin-global-modal.component';
import { EditScopesModalComponent } from './components/edit-scopes-modal/edit-scopes-modal.component';
import { ReissueInviteModalComponent } from './components/reissue-invite-modal/reissue-invite-modal.component';

@Component({
  selector: 'app-global-admins',
  standalone: true,
  imports: [CommonModule, IonicModule, RouterModule, FormsModule],
  templateUrl: './global-admins.page.html',
  styleUrls: ['./global-admins.page.scss'],
})
export class GlobalAdminsPage {
  segment: 'active' | 'invites' = 'active';

  loading = false;
  establishments: EstablishmentRow[] = [];
  activeAdmins: ActiveGlobalAdmin[] = [];
  pendingInvites: PendingInvite[] = [];

  constructor(
    private readonly svc: GlobalAdminsEnterpriseService,
    private readonly modalCtrl: ModalController,
    private readonly alertCtrl: AlertController,
    private readonly toastCtrl: ToastController
  ) {}

  ionViewWillEnter() {
    this.reload();
  }

  async reload() {
    this.loading = true;
    try {
      this.establishments = await this.svc.listEstablishments();
      await this.loadActive();
      await this.loadInvites();
    } catch (e: any) {
      await (await this.toastCtrl.create({
        message: e?.message ?? 'Failed to load Global Admins',
        duration: 4500,
        color: 'danger',
      })).present();
    } finally {
      this.loading = false;
    }
  }

  async refresh(ev: any) {
    try {
      await this.reload();
    } finally {
      ev?.target?.complete?.();
    }
  }

  async loadActive() {
    this.activeAdmins = await this.svc.listActiveGlobalAdmins();
  }

  async loadInvites() {
    this.pendingInvites = await this.svc.listPendingAdminGlobalInvites();
  }

  async openCreateInvite() {
    const modal = await this.modalCtrl.create({
      component: CreateAdminGlobalModalComponent,
      componentProps: { establishments: this.establishments },
      breakpoints: [0, 0.6, 0.9],
      initialBreakpoint: 0.9,
    });

    await modal.present();
    const { role } = await modal.onWillDismiss();
    if (role === 'created') {
      await this.loadInvites();
      await this.loadActive();
    }
  }

  async openEditScopes(admin: ActiveGlobalAdmin) {
    const modal = await this.modalCtrl.create({
      component: EditScopesModalComponent,
      componentProps: { admin, establishments: this.establishments },
      breakpoints: [0, 0.6, 0.9],
      initialBreakpoint: 0.9,
    });

    await modal.present();
    const { role } = await modal.onWillDismiss();
    if (role === 'saved') await this.loadActive();
  }

  async confirmResetAccess(admin: ActiveGlobalAdmin) {
    const alert = await this.alertCtrl.create({
      header: 'Reset Global Admin access?',
      message: `This will remove AdministratorGlobal access for:<br/><strong>${admin.full_name ?? admin.user_id}</strong>`,
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Reset access',
          role: 'destructive',
          handler: async () => {
            try {
              await this.svc.resetAdminAccess(admin.user_id);
              await (await this.toastCtrl.create({ message: 'Access reset.', duration: 2500, color: 'success' })).present();
              await this.loadActive();
            } catch (e: any) {
              await (await this.toastCtrl.create({ message: e?.message ?? 'Reset failed', duration: 4500, color: 'danger' })).present();
            }
          },
        },
      ],
    });
    await alert.present();
  }

  async confirmReissue(inv: PendingInvite) {
    const modal = await this.modalCtrl.create({
      component: ReissueInviteModalComponent,
      componentProps: { invite: inv },
      breakpoints: [0, 1],
      initialBreakpoint: 1,
      handle: false,
      backdropDismiss: true,
      cssClass: 'reissue-invite-modal-sheet',
    });

    await modal.present();

    const { data, role } = await modal.onWillDismiss();
    if (role !== 'confirm' || !data?.confirmed) return;

    try {
      const res = await this.svc.reissueInvite(inv.id, Number(data.expires_hours ?? 168));
      await (await this.toastCtrl.create({
        message: `Reissued. New code: ${res.invite_code}`,
        duration: 4200,
        color: 'success',
      })).present();
      await this.loadInvites();
    } catch (e: any) {
      await (await this.toastCtrl.create({
        message: e?.message ?? 'Reissue failed',
        duration: 4500,
        color: 'danger',
      })).present();
    }
  }

  isExpired(expiresAt: string) {
    try {
      return new Date(expiresAt).getTime() < Date.now();
    } catch {
      return false;
    }
  }
}
