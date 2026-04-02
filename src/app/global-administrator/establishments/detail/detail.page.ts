import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { IonicModule, ToastController } from '@ionic/angular';

import { EstablishmentsService, EstablishmentRow } from 'src/app/services/establishments.service';
import { EstablishmentRequestsService, EstablishmentRequestRow } from 'src/app/services/establishment-requests.service';
import { GlobalAdminService } from 'src/app/services/global-admin.service';

@Component({
  selector: 'app-global-admin-establishment-detail',
  templateUrl: './detail.page.html',
  styleUrls: ['./detail.page.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule, FormsModule, RouterModule],
})
export class GlobalAdminEstablishmentDetailPage implements OnInit {
  establishmentId: string | null = null;

  loading = true;
  savingEstablishment = false;
  savingRequest = false;
  creatingAdmin = false;

  row: EstablishmentRow | null = null;
  request: EstablishmentRequestRow | null = null;
  lastInviteCode: string | null = null;
  adminDialogOpen = false;

  establishmentForm: any = {
    name: '',
    education_system: '',
    country: '',
    city: '',
    system_code: '',
    language_preference: '',
    logo_url: '',
    is_suspended: false,
    suspended_reason: '',
  };

  requestForm: any = {
    requester_name: '',
    requester_email: '',
    establishment_name: '',
    education_system: '',
    status: '',
    decision_note: '',
  };

  adminForm: any = {
    full_name: '',
    email: '',
  };

  constructor(
    private readonly route: ActivatedRoute,
    private readonly establishments: EstablishmentsService,
    private readonly requests: EstablishmentRequestsService,
    private readonly globalAdmin: GlobalAdminService,
    private readonly toastCtrl: ToastController,
  ) {}

  async ngOnInit() {
    this.establishmentId = this.route.snapshot.paramMap.get('id');
    if (!this.establishmentId) {
      this.loading = false;
      await this.toast('Missing establishment id', 'danger');
      return;
    }
    await this.load(this.establishmentId);
  }

  async refresh(ev?: CustomEvent) {
    if (!this.establishmentId) {
      (ev?.target as any)?.complete?.();
      return;
    }
    await this.load(this.establishmentId);
    (ev?.target as any)?.complete?.();
  }

  private async load(id: string) {
    try {
      this.loading = true;
      this.lastInviteCode = null;

      const est = await this.establishments.getById(id);
      this.row = est;

      if (!est) {
        this.request = null;
        return;
      }

      this.establishmentForm = {
        name: est.name ?? '',
        education_system: est.education_system ?? '',
        country: est.country ?? '',
        city: est.city ?? '',
        system_code: est.system_code ?? '',
        language_preference: est.language_preference ?? '',
        logo_url: est.logo_url ?? '',
        is_suspended: !!est.is_suspended,
        suspended_reason: est.suspended_reason ?? '',
      };

      this.request = await this.requests.getLatestFor(est.name, est.education_system);
      this.requestForm = {
        requester_name: this.request?.requester_name ?? '',
        requester_email: this.request?.requester_email ?? '',
        establishment_name: this.request?.establishment_name ?? '',
        education_system: this.request?.education_system ?? '',
        status: this.request?.status ?? '',
        decision_note: this.request?.decision_note ?? '',
      };

      this.adminForm = {
        full_name: this.request?.requester_name ?? '',
        email: this.request?.requester_email ?? '',
      };
    } catch (e: any) {
      await this.toast(this.humanError(e), 'danger');
    } finally {
      this.loading = false;
    }
  }

  async saveEstablishmentDetails() {
    if (!this.row) return;
    try {
      this.savingEstablishment = true;
      const updated = await this.establishments.update(this.row.id, {
        name: (this.establishmentForm.name ?? '').trim(),
        education_system: (this.establishmentForm.education_system ?? '').trim(),
        country: (this.establishmentForm.country ?? '').trim() || null,
        city: (this.establishmentForm.city ?? '').trim() || null,
        system_code: (this.establishmentForm.system_code ?? '').trim() || null,
        language_preference: ((this.establishmentForm.language_preference ?? '').trim() || null) as any,
        logo_url: (this.establishmentForm.logo_url ?? '').trim() || null,
        is_suspended: !!this.establishmentForm.is_suspended,
        suspended_reason: (this.establishmentForm.suspended_reason ?? '').trim() || null,
      });
      this.row = updated;
      await this.toast('Establishment details saved', 'success');
    } catch (e: any) {
      await this.toast(this.humanError(e), 'danger');
      throw e;
    } finally {
      this.savingEstablishment = false;
    }
  }

  async saveRequestEstablishmentDetails() {
    if (!this.request?.id) return;

    try {
      this.savingRequest = true;
      const updated = await this.requests.updateRequest(this.request.id, {
        requester_name: (this.requestForm.requester_name ?? '').trim() || null,
        requester_email: (this.requestForm.requester_email ?? '').trim().toLowerCase() || null,
        establishment_name: (this.requestForm.establishment_name ?? '').trim(),
        education_system: (this.requestForm.education_system ?? '').trim(),
        status: (this.requestForm.status ?? '').trim(),
        decision_note: (this.requestForm.decision_note ?? '').trim() || null,
      });
      this.request = updated;
      this.adminForm.full_name = updated.requester_name ?? this.adminForm.full_name;
      this.adminForm.email = updated.requester_email ?? this.adminForm.email;
      await this.toast('Request establishment details saved', 'success');
    } catch (e: any) {
      await this.toast(this.humanError(e), 'warning');
    } finally {
      this.savingRequest = false;
    }
  }

  openCreateAdminDialog() {
    if (!this.row) return;
    this.adminDialogOpen = true;
  }

  closeCreateAdminDialog() {
    this.adminDialogOpen = false;
  }

  async createEstablishmentAdmin() {
    if (!this.row) return;

    const email = String(this.adminForm.email ?? '').trim().toLowerCase();
    const fullName = String(this.adminForm.full_name ?? '').trim() || null;

    if (!email) {
      await this.toast('Establishment admin email is required', 'warning');
      return;
    }

    try {
      this.creatingAdmin = true;
      await this.saveEstablishmentDetails();
      await this.saveRequestEstablishmentDetails();

      const res = await this.globalAdmin.createEstablishmentAdminAndEmail(this.row.id, email, fullName);
      this.lastInviteCode = res.code;
      await this.toast(`Establishment admin created. Invite code: ${res.code}`, 'success');
    } catch (e: any) {
      await this.toast(this.humanError(e), 'danger');
    } finally {
      this.creatingAdmin = false;
    }
  }

  async sendInviteToEstablishmentAdmin() {
    if (!this.row) return;

    const email = String(this.adminForm.email ?? '').trim().toLowerCase();
    const fullName = String(this.adminForm.full_name ?? '').trim() || null;

    if (!email) {
      await this.toast('Establishment admin email is required', 'warning');
      return;
    }

    try {
      this.creatingAdmin = true;
      const res = await this.globalAdmin.createEstablishmentAdminAndEmail(this.row.id, email, fullName);
      this.lastInviteCode = res.code;
      await this.toast(`Invite sent. Code: ${res.code}`, 'success');
    } catch (e: any) {
      await this.toast(this.humanError(e), 'danger');
    } finally {
      this.creatingAdmin = false;
    }
  }

  private async toast(message: string, color: 'success' | 'danger' | 'warning' | 'medium' = 'medium') {
    const t = await this.toastCtrl.create({ message, color, duration: 2600, position: 'bottom' });
    await t.present();
  }

  private humanError(e: any): string {
    const msg = e?.message || e?.error_description || e?.details || e?.hint || '';
    if (typeof msg === 'string' && msg.trim()) return msg;
    if (typeof e === 'string') return e;
    return 'Something went wrong';
  }
}
