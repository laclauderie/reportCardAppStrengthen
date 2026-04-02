import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  IonBadge,
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTextarea,
  IonTitle,
  IonToolbar,
  ToastController,
  IonIcon
} from '@ionic/angular/standalone';
import { ParentEstablishmentAdminService, ParentInviteDispatchResult, ParentWorkspace } from '../../../../../services/parent-establishment-admin.service';
import { AdminBackNavigationService } from 'src/app/services/admin-back-navigation.service';

@Component({
  selector: 'app-parent-detail',
  standalone: true,
  templateUrl: './parent-detail.component.html',
  styleUrls: ['./parent-detail.component.scss'],
  imports: [
    CommonModule,
    FormsModule,
    IonBadge,
    IonButton,
    IonButtons,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
    IonContent,
    IonHeader,
    IonInput,
    IonItem,
    IonLabel,
    IonList,
    IonSegment,
    IonSegmentButton,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonTextarea,
    IonTitle,
    IonToolbar,
    IonIcon
  ],
})
export class ParentDetailComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly adminService = inject(ParentEstablishmentAdminService);
  private readonly toastController = inject(ToastController);
  private readonly backNavigation = inject(AdminBackNavigationService);

  workspace: ParentWorkspace | null = null;
  form: any = {};
  tab: 'overview' | 'profile' | 'children' = 'overview';
  isLoading = false;
  isSaving = false;
  isSendingInvite = false;
  lastInviteDispatch: ParentInviteDispatchResult | null = null;

  async ionViewWillEnter(): Promise<void> { await this.load(); }
  async ngOnInit(): Promise<void> { await this.load(); }

  async load(): Promise<void> {
    const id = String(this.route.snapshot.paramMap.get('id') ?? '').trim();
    if (!id) return;
    this.isLoading = true;
    try {
      this.workspace = await this.adminService.getWorkspace(id);
      this.form = { ...this.workspace.parent };
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Failed to load parent.', 'danger');
    } finally {
      this.isLoading = false;
    }
  }

  get hasAutomaticRetryMessage(): boolean {
    return this.lastInviteDispatch?.autoRetryActive === true;
  }

  get lastInviteStatusLabel(): string | null {
    if (!this.lastInviteDispatch) return null;
    if (this.lastInviteDispatch.deliveryState === 'sent') return 'sent now';
    if (this.lastInviteDispatch.deliveryState === 'queued') return 'queued for automatic retry';
    return 'delivery issue';
  }

  async resendInvite(): Promise<void> {
    if (!this.workspace) return;
    this.isSendingInvite = true;
    try {
      const dispatch = await this.adminService.resendLatestParentInviteQueued(this.workspace.parent.id);
      this.lastInviteDispatch = dispatch;
      await this.load();
      await this.presentToast(this.buildInviteMessage(dispatch), dispatch.deliveryState === 'failed' ? 'danger' : 'success');
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Failed to send parent invite.', 'danger');
    } finally {
      this.isSendingInvite = false;
    }
  }

  private buildInviteMessage(dispatch: ParentInviteDispatchResult): string {
    const code = dispatch.invite?.code ? ` Code: ${String(dispatch.invite.code)}.` : '';

    if (dispatch.deliveryState === 'sent') {
      return `Parent registration email sent now.${code}`;
    }

    if (dispatch.deliveryState === 'queued') {
      return `Parent registration email queued for automatic retry.${code} No manual retry is required unless you want to force another attempt.`;
    }

    return `Parent registration email could not be confirmed.${code} Check the queue status and retry if needed.`;
  }

  async saveProfile(): Promise<void> {
    if (!this.workspace) return;
    this.isSaving = true;
    try {
      await this.adminService.updateParent(this.workspace.parent.id, {
        full_name: this.form.full_name,
        email: this.form.email || null,
        phone: this.form.phone || null,
        whatsapp_number: this.form.whatsapp_number || null,
        alternate_phone: this.form.alternate_phone || null,
        address: this.form.address || null,
        occupation: this.form.occupation || null,
        preferred_contact_channel: this.form.preferred_contact_channel,
        status: this.form.status,
        notes: this.form.notes || null,
      });
      await this.load();
      await this.presentToast('Parent profile updated.', 'success');
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Failed to save parent profile.', 'danger');
    } finally {
      this.isSaving = false;
    }
  }

  async presentToast(message: string, color: 'success' | 'danger'): Promise<void> {
    const toast = await this.toastController.create({ message, color, duration: 3200, position: 'top' });
    await toast.present();
  }

  async goBack(): Promise<void> {
    await this.backNavigation.backOrNavigate('/establishment-admin/students');
  }
}
