import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { Router } from '@angular/router';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import {
  AlertController,
  IonicModule,
  LoadingController,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  informationCircleOutline,
  mailOpenOutline,
  schoolOutline,
  shieldCheckmarkOutline,
} from 'ionicons/icons';
import { EstablishmentRequestsService } from 'src/app/services/establishment-requests.service';

@Component({
  selector: 'app-request-establishment',
  templateUrl: './request-establishment.page.html',
  styleUrls: ['./request-establishment.page.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule, ReactiveFormsModule],
})
export class RequestEstablishmentPage {
  submitting = false;

  readonly form = this.fb.nonNullable.group({
    requester_name: ['', [Validators.required, Validators.minLength(2)]],
    requester_email: ['', [Validators.required, Validators.email]],
    establishment_name: ['', [Validators.required, Validators.minLength(2)]],
    education_system: ['CM-EN', [Validators.required]],
  });

  constructor(
    private readonly fb: FormBuilder,
    private readonly requests: EstablishmentRequestsService,
    private readonly toastCtrl: ToastController,
    private readonly loadingCtrl: LoadingController,
    private readonly alertCtrl: AlertController,
    private readonly router: Router,
  ) {
    addIcons({
      informationCircleOutline,
      mailOpenOutline,
      schoolOutline,
      shieldCheckmarkOutline,
    });
  }

  async submit(): Promise<void> {
    if (this.form.invalid || this.submitting) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting = true;
    const loading = await this.loadingCtrl.create({
      message: 'Submitting request...',
    });
    await loading.present();

    try {
      const value = this.form.getRawValue();

      const result = await this.requests.submitRequest({
        requester_name: value.requester_name,
        requester_email: value.requester_email,
        establishment_name: value.establishment_name,
        education_system: value.education_system,
      });

      await loading.dismiss();

      if (!result.success) {
        throw new Error('The request could not be submitted.');
      }

      this.form.reset({
        requester_name: '',
        requester_email: '',
        establishment_name: '',
        education_system: 'CM-EN',
      });

      const message = result.notification?.sent
        ? 'Request submitted successfully. The platform creator has been notified.'
        : result.notification?.skipped
          ? 'Request submitted successfully. Notification was skipped because no recipient is configured.'
          : 'Request submitted successfully, but the notification email could not be sent.';

      const alert = await this.alertCtrl.create({
        header: 'Request submitted',
        message,
        buttons: ['OK'],
      });
      await alert.present();
      await alert.onDidDismiss();

      await this.router.navigate(['/public/landing']);
    } catch (error: any) {
      await loading.dismiss();

      const toast = await this.toastCtrl.create({
        message: error?.message ?? 'Failed to submit establishment request.',
        duration: 3500,
        position: 'top',
        color: 'danger',
      });
      await toast.present();
    } finally {
      this.submitting = false;
    }
  }
}
