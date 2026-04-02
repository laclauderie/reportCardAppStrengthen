import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AlertController, IonicModule, ToastController } from '@ionic/angular';

import {
  EstablishmentRequestRow,
  EstablishmentRequestsService,
} from '../../services/establishment-requests.service';
import {
  ActiveGlobalAdmin,
  GlobalAdminsEnterpriseService,
} from '../../services/global-admins-enterprise.service';

@Component({
  selector: 'app-dashboardcreator',
  standalone: true,
  imports: [CommonModule, IonicModule, FormsModule],
  templateUrl: './dashboardcreator.page.html',
  styleUrls: ['./dashboardcreator.page.scss'],
})
export class DashboardcreatorPage {
  loading = false;
  processingId: number | null = null;

  rows: EstablishmentRequestRow[] = [];
  activeAdmins: ActiveGlobalAdmin[] = [];

  constructor(
    private readonly requests: EstablishmentRequestsService,
    private readonly globalAdmins: GlobalAdminsEnterpriseService,
    private readonly alerts: AlertController,
    private readonly toastCtrl: ToastController,
  ) {}

  ionViewWillEnter() {
    void this.reload();
  }

  get workflowStatus(): string {
    if (!this.rows.length) return 'Quiet';
    return this.activeAdmins.length ? 'Ready' : 'Needs admin';
  }

  async reload() {
    this.loading = true;
    try {
      const [rows, admins] = await Promise.all([
        this.requests.listRequests('pending'),
        this.globalAdmins.listActiveGlobalAdmins(),
      ]);
      this.rows = rows;
      this.activeAdmins = admins;
    } catch (e: any) {
      await this.present(e?.message ?? 'Failed to load dashboard data.', 'danger');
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

  async approveWithInvite(row: EstablishmentRequestRow) {
    const alert = await this.alerts.create({
      cssClass: 'dashboardcreator-alert dashboardcreator-alert--invite',
      header: 'Approve and invite',
      subHeader: row.establishment_name,
      message: 'Send an invitation email to a new Global Admin for this establishment.',
      inputs: [
        {
          name: 'adminEmail',
          type: 'email',
          placeholder: 'Enter Global Admin email',
          attributes: {
            autocapitalize: 'off',
            autocomplete: 'email',
            inputmode: 'email',
          },
        },
      ],
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Approve',
          handler: async (value) => {
            const adminEmail = String(value?.adminEmail ?? '').trim().toLowerCase();
            if (!adminEmail) {
              await this.present('Global Admin email is required.', 'warning');
              return false;
            }

            this.processingId = row.id;
            try {
              const result: any = await this.requests.approveRequest(row.id, adminEmail);
              const inviteCode = result?.invite_code ? ` Invite code: ${result.invite_code}` : '';
              await this.present(`Request approved.${inviteCode}`, 'success', 4200);
              await this.reload();
            } catch (e: any) {
              await this.present(e?.message ?? 'Approval failed.', 'danger', 4200);
            } finally {
              this.processingId = null;
            }
            return true;
          },
        },
      ],
    });

    await alert.present();
  }

  async associateExistingAdmin(row: EstablishmentRequestRow) {
    if (this.activeAdmins.length === 0) {
      await this.present('No existing Global Admin found. Use the invite action instead.', 'warning', 3600);
      return;
    }

    const alert = await this.alerts.create({
      cssClass: 'dashboardcreator-alert dashboardcreator-alert--associate',
      header: 'Associate existing admin',
      subHeader: row.establishment_name,
      message: 'Select an existing Global Admin to manage this establishment.',
      inputs: this.activeAdmins.map((admin) => ({
        type: 'radio' as const,
        label: admin.full_name || admin.email || admin.user_id,
        value: admin.user_id,
      })),
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Approve and associate',
          handler: async (selectedUserId) => {
            const userId = String(selectedUserId ?? '').trim();
            if (!userId) {
              await this.present('Please select a Global Admin.', 'warning');
              return false;
            }

            const selectedAdmin = this.activeAdmins.find((a) => a.user_id === userId);
            if (!selectedAdmin) {
              await this.present('Selected Global Admin was not found.', 'danger');
              return false;
            }

            this.processingId = row.id;
            try {
              const result: any = await this.requests.approveRequest(row.id, null);
              const establishmentId = String(result?.establishment_id ?? '').trim();
              if (!establishmentId) {
                throw new Error('Approval succeeded but no establishment_id was returned.');
              }

              await this.globalAdmins.assignEstablishmentToAdmin({
                userId: selectedAdmin.user_id,
                establishmentId,
                existingScopes: selectedAdmin.scopes,
                adminEmail: selectedAdmin.email,
              });

              await this.present('Request approved and associated to the selected Global Admin.', 'success', 4200);
              await this.reload();
            } catch (e: any) {
              await this.present(e?.message ?? 'Association failed.', 'danger', 4200);
            } finally {
              this.processingId = null;
            }
            return true;
          },
        },
      ],
    });

    await alert.present();
  }

  async reject(row: EstablishmentRequestRow) {
    const alert = await this.alerts.create({
      cssClass: 'dashboardcreator-alert dashboardcreator-alert--reject',
      header: 'Reject request',
      subHeader: row.establishment_name,
      inputs: [
        {
          name: 'reason',
          type: 'textarea',
          placeholder: 'Why are you rejecting this request?',
        },
      ],
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Reject',
          role: 'destructive',
          handler: async (value) => {
            const reason = String(value?.reason ?? '').trim();
            if (!reason) {
              await this.present('Please provide a reason.', 'warning');
              return false;
            }

            this.processingId = row.id;
            try {
              await this.requests.rejectRequest(row.id, reason);
              await this.present('Request rejected.', 'success');
              await this.reload();
            } catch (e: any) {
              await this.present(e?.message ?? 'Reject failed.', 'danger', 4200);
            } finally {
              this.processingId = null;
            }
            return true;
          },
        },
      ],
    });

    await alert.present();
  }

  trackByRequestId(_: number, row: EstablishmentRequestRow) {
    return row.id;
  }

  private async present(
    message: string,
    color: 'success' | 'warning' | 'danger' | 'medium' = 'medium',
    duration = 2800,
  ) {
    const toast = await this.toastCtrl.create({
      message,
      color,
      duration,
      position: 'top',
    });
    await toast.present();
  }
}
