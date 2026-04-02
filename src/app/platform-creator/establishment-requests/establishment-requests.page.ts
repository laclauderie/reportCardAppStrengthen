import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, AlertController, ToastController } from '@ionic/angular';
import { EstablishmentRequestsService, EstablishmentRequestRow } from '../../services/establishment-requests.service';

@Component({
  selector: 'app-establishment-requests',
  standalone: true,
  imports: [CommonModule, IonicModule],
  templateUrl: './establishment-requests.page.html',
  styleUrls: ['./establishment-requests.page.scss'],
})
export class EstablishmentRequestsPage implements OnInit {
  rows: EstablishmentRequestRow[] = [];
  loading = false;

  // used by template to disable buttons while one row is being processed
  processingId: number | null = null;

  constructor(
    private requests: EstablishmentRequestsService,
    private alerts: AlertController,
    private toast: ToastController
  ) {}

  async ngOnInit() {
    await this.refresh();
  }

  async reload(): Promise<void> {
    await this.refresh();
  }

  private async present(message: string, color: 'success' | 'warning' | 'danger' = 'success') {
    const t = await this.toast.create({ message, duration: 2800, color, position: 'top' });
    await t.present();
  }

  private async refresh() {
    this.loading = true;
    try {
      this.rows = await this.requests.listRequests('pending');
    } catch (e: any) {
      await this.present(e?.message ?? 'Failed to load requests.', 'danger');
    } finally {
      this.loading = false;
    }
  }

  async approve(row: EstablishmentRequestRow) {
    const alert = await this.alerts.create({
      header: 'Approve request',
      message: `Approve request for <b>${row.establishment_name}</b>?<br/><br/>Enter the AdministratorGlobal email to invite:`,
      inputs: [
        {
          name: 'adminEmail',
          type: 'email',
          placeholder: 'admin@example.com',
          value: row.requester_email || '',
        },
      ],
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Approve',
          role: 'confirm',
          handler: async (v) => {
            const adminEmail = (v?.adminEmail ?? '').trim();
            if (!adminEmail) {
              await this.present('Admin email is required.', 'warning');
              return false;
            }
            this.processingId = row.id;
            try {
              const result: any = await this.requests.approveRequest(row.id, adminEmail);
              const code = result?.invite_code ? ` Invite code: ${result.invite_code}` : '';
              await this.present(`Approved.${code}`, 'success');
              await this.refresh();
            } catch (e: any) {
              await this.present(e?.message ?? 'Approve failed.', 'danger');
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
      header: 'Reject request',
      inputs: [{ name: 'reason', type: 'textarea', placeholder: 'Reason (required)' }],
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Reject',
          role: 'confirm',
          handler: async (v) => {
            const reason = (v?.reason ?? '').trim();
            if (!reason) {
              await this.present('Please provide a reason.', 'warning');
              return false;
            }
            this.processingId = row.id;
            try {
              await this.requests.rejectRequest(row.id, reason);
              await this.present('Rejected.', 'success');
              await this.refresh();
            } catch (e: any) {
              await this.present(e?.message ?? 'Reject failed.', 'danger');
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
}
