import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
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
  IonNote,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTextarea,
  IonTitle,
  IonToolbar,
  ToastController,
  IonIcon

} from '@ionic/angular/standalone';
import { AuthService } from '../../../services/auth.service';
import { EstablishmentsService, EstablishmentRow } from '../../../services/establishments.service';
import { SupabaseService } from '../../../services/supabase.service';

type MembershipRow = {
  establishment_id: string | null;
};

@Component({
  selector: 'app-establishment-detail',
  standalone: true,
  templateUrl: './establishment-detail.page.html',
  styleUrls: ['./establishment-detail.page.scss'],
  imports: [
    CommonModule,
    FormsModule,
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
    IonNote,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonTextarea,
    IonTitle,
    IonToolbar,
    IonIcon
  ],
})
export class EstablishmentDetailPage {
  private readonly auth = inject(AuthService);
  private readonly establishments = inject(EstablishmentsService);
  private readonly supabase = inject(SupabaseService);
  private readonly toastCtrl = inject(ToastController);
  private readonly router = inject(Router);


  loading = false;
  saving = false;
  establishmentId = '';
  establishment: EstablishmentRow | null = null;

  form = {
    name: '',
    education_system: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    region: '',
    country: '',
    website: '',
    code: '',
    description: '',
    is_active: true,
  };

  ionViewWillEnter(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading = true;
    try {
      const user = await this.auth.getUser();
      if (!user) throw new Error('No authenticated user found');

      const preferredEstablishmentId = (localStorage.getItem('rc_establishment_id') || '').trim() || (await this.resolveEstablishmentId(user.id));
      const row = await this.establishments.getCurrentScopedEstablishment(preferredEstablishmentId);
      if (!row) throw new Error('Unable to load establishment details');

      this.establishmentId = row.id;
      localStorage.setItem('rc_establishment_id', row.id);

      this.establishment = row;
      this.form = {
        name: row.name ?? '',
        education_system: row.education_system ?? '',
        email: row.email ?? '',
        phone: row.phone ?? '',
        address: row.address ?? '',
        city: row.city ?? '',
        region: row.region ?? '',
        country: row.country ?? '',
        website: row.website ?? '',
        code: row.code ?? '',
        description: row.description ?? '',
        is_active: row.is_active !== false,
      };
    } catch (error) {
      await this.presentToast(this.readError(error, 'Failed to load establishment details.'), 'danger');
    } finally {
      this.loading = false;
    }
  }

  async save(): Promise<void> {
    if (!this.establishmentId) {
      await this.presentToast('Missing establishment id.', 'danger');
      return;
    }
    if (!this.form.name.trim()) {
      await this.presentToast('Establishment name is required.', 'warning');
      return;
    }
    if (!this.form.education_system.trim()) {
      await this.presentToast('Education system is required.', 'warning');
      return;
    }

    this.saving = true;
    try {
      const updated = await this.establishments.update(this.establishmentId, {
        name: this.form.name.trim(),
        education_system: this.form.education_system.trim(),
        email: this.nullable(this.form.email),
        phone: this.nullable(this.form.phone),
        address: this.nullable(this.form.address),
        city: this.nullable(this.form.city),
        region: this.nullable(this.form.region),
        country: this.nullable(this.form.country),
        website: this.nullable(this.form.website),
        code: this.nullable(this.form.code),
        description: this.nullable(this.form.description),
        is_active: this.form.is_active,
      });
      this.establishment = updated;
      await this.presentToast('Establishment information saved.', 'success');
    } catch (error) {
      await this.presentToast(this.readError(error, 'Failed to save establishment details.'), 'danger');
    } finally {
      this.saving = false;
    }
  }

  private async resolveEstablishmentId(userId: string): Promise<string> {
    const { data, error } = await this.supabase.client
      .from('memberships')
      .select('establishment_id')
      .eq('user_id', userId)
      .eq('role', 'AdministratorEstablishment')
      .not('establishment_id', 'is', null)
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    return String((data as MembershipRow | null)?.establishment_id ?? '').trim();
  }

  private nullable(value: string): string | null {
    const trimmed = value.trim();
    return trimmed ? trimmed : null;
  }

  private readError(error: unknown, fallback: string): string {
    return String((error as { message?: string } | null)?.message ?? fallback);
  }

  private async presentToast(message: string, color: 'danger' | 'success' | 'warning'): Promise<void> {
    const toast = await this.toastCtrl.create({
      message,
      duration: 2600,
      color,
      position: 'top',
    });
    await toast.present();
  }

  async goBack(): Promise<void> {
    await this.router.navigate(['/establishment-admin/dashboard']);
  }
}
