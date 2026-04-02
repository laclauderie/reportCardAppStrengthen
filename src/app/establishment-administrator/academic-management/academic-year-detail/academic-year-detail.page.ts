import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  AlertController,
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonCheckbox,
  IonChip,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonProgressBar,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
  LoadingController,
  ToastController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  calendarClearOutline,
  checkmarkCircleOutline,
  createOutline,
  lockClosedOutline,
  refreshOutline,
  timeOutline,
} from 'ionicons/icons';
import { AcademicYearService } from '../../../services/academic-year.service';
import { AcademicYearRow, AcademicYearUpdatePatch } from '../../../config/academic-year.types';

@Component({
  selector: 'app-academic-year-detail',
  templateUrl: './academic-year-detail.page.html',
  styleUrls: ['./academic-year-detail.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonButton,
    IonButtons,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
    IonCheckbox,
    IonChip,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonItem,
    IonLabel,
    IonProgressBar,
    IonSpinner,
    IonText,
    IonTitle,
    IonToolbar,
  ],
})
export class AcademicYearDetailPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly service = inject(AcademicYearService);
  private readonly loadingController = inject(LoadingController);
  private readonly toastController = inject(ToastController);
  private readonly alertController = inject(AlertController);

  academicYear: AcademicYearRow | null = null;
  form: AcademicYearUpdatePatch = {};
  loading = false;
  saving = false;
  notFound = false;

  /**
   * Stable timestamp used for all view-computed timeline values.
   * This avoids Angular NG0100 errors caused by calling new Date()
   * repeatedly inside template-bound getters during the same CD cycle.
   */
  private referenceTime = Date.now();

  constructor() {
    addIcons({
      arrowBackOutline,
      calendarClearOutline,
      checkmarkCircleOutline,
      createOutline,
      lockClosedOutline,
      refreshOutline,
      timeOutline,
    });
  }

  get yearId(): string {
    return String(this.route.snapshot.paramMap.get('id') ?? '').trim();
  }

  get effectiveIsCurrent(): boolean {
    return Boolean(this.form.is_current);
  }

  get effectiveIsClosed(): boolean {
    return Boolean(this.form.is_closed);
  }

  get canSetCurrentFromAction(): boolean {
    return !this.effectiveIsClosed && !this.effectiveIsCurrent;
  }

  get progressValue(): number {
    const start = this.parseDateOnly(this.form.start_date);
    const end = this.parseDateOnly(this.form.end_date);
    if (!start || !end || end <= start) return 0;
    if (this.effectiveIsClosed) return 1;

    const now = new Date(this.referenceTime);
    if (now <= start) return 0;
    if (now >= end) return 1;

    return (now.getTime() - start.getTime()) / (end.getTime() - start.getTime());
  }

  get lifecycleLabel(): string {
    const start = this.parseDateOnly(this.form.start_date);
    const end = this.parseDateOnly(this.form.end_date);
    if (!start || !end) return 'Dates incomplete';
    if (end < start) return 'Dates need correction';
    if (this.effectiveIsClosed) return 'Closed and archived';

    const now = new Date(this.referenceTime);
    if (now < start) return 'Planned';
    if (now > end) return 'Finished';
    return 'Active period';
  }

  ngOnInit(): void {
    void this.loadAcademicYear();
  }

  ionViewWillEnter(): void {
    void this.loadAcademicYear();
  }

  async loadAcademicYear(): Promise<void> {
    if (!this.yearId) {
      this.notFound = true;
      this.academicYear = null;
      this.form = {};
      return;
    }

    this.loading = true;
    this.notFound = false;

    try {
      const year = await this.service.getById(this.yearId);
      this.referenceTime = Date.now();
      this.academicYear = year;
      this.notFound = !year;

      if (year) {
        this.form = this.mapYearToForm(year);
      } else {
        this.form = {};
      }
    } catch (error) {
      await this.presentToast(this.readErrorMessage(error, 'Unable to load academic year.'), 'danger');
    } finally {
      this.loading = false;
    }
  }

  formatDate(value?: string): string {
    const date = this.parseDateOnly(value) ?? this.parseDateTime(value);
    return date ? date.toLocaleDateString() : String(value ?? '-');
  }

  onCurrentChanged(checked: boolean): void {
    this.form.is_current = Boolean(checked);

    if (this.form.is_current) {
      this.form.is_closed = false;
    }
  }

  onClosedChanged(checked: boolean): void {
    this.form.is_closed = Boolean(checked);

    if (this.form.is_closed) {
      this.form.is_current = false;
    }
  }

  async save(): Promise<void> {
    if (!this.academicYear || this.saving) return;

    const validationMessage = this.validateForm();
    if (validationMessage) {
      await this.presentToast(validationMessage, 'warning');
      return;
    }

    this.saving = true;
    const loader = await this.loadingController.create({ message: 'Saving changes...' });
    await loader.present();

    try {
      const updated = await this.service.update(this.academicYear.id, {
        name: String(this.form.name ?? '').trim(),
        start_date: String(this.form.start_date ?? ''),
        end_date: String(this.form.end_date ?? ''),
        is_current: Boolean(this.form.is_current),
        is_closed: Boolean(this.form.is_closed),
      });

      this.referenceTime = Date.now();
      this.academicYear = updated;
      this.form = this.mapYearToForm(updated);

      await this.presentToast('Academic year updated.', 'success');
    } catch (error) {
      await this.presentToast(this.readErrorMessage(error, 'Unable to update academic year.'), 'danger');
    } finally {
      this.saving = false;
      await loader.dismiss();
    }
  }

  async setCurrent(): Promise<void> {
    if (!this.academicYear) return;

    if (this.effectiveIsClosed) {
      await this.presentToast('Closed academic years cannot be set as current. Reopen it first.', 'warning');
      return;
    }

    try {
      const updated = await this.service.setCurrent(this.academicYear.id);
      this.referenceTime = Date.now();
      this.academicYear = updated;
      this.form = this.mapYearToForm(updated);
      await this.presentToast('Academic year set as current.', 'success');
    } catch (error) {
      await this.presentToast(this.readErrorMessage(error, 'Unable to set academic year as current.'), 'danger');
    }
  }

  async toggleClosed(): Promise<void> {
    if (!this.academicYear) return;

    const nextClosed = !this.academicYear.is_closed;
    const alert = await this.alertController.create({
      header: nextClosed ? 'Close academic year' : 'Reopen academic year',
      message: nextClosed
        ? 'This will archive the academic year and keep it available for history and report consultation. A closed year cannot stay current.'
        : 'This will reopen the academic year so it can be managed again.',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: nextClosed ? 'Close' : 'Reopen',
          handler: async () => {
            try {
              const updated = await this.service.archive(this.academicYear!.id, nextClosed);
              this.referenceTime = Date.now();
              this.academicYear = updated;
              this.form = this.mapYearToForm(updated);
              await this.presentToast(nextClosed ? 'Academic year closed.' : 'Academic year reopened.', 'success');
            } catch (error) {
              await this.presentToast(this.readErrorMessage(error, 'Unable to change year status.'), 'danger');
            }
          },
        },
      ],
    });

    await alert.present();
  }

  goBack(): void {
    void this.router.navigate(['/establishment-admin/academic-years']);
  }

  private validateForm(): string {
    if (!String(this.form.name ?? '').trim()) return 'Name is required.';

    const start = this.parseDateOnly(this.form.start_date);
    const end = this.parseDateOnly(this.form.end_date);
    if (!start) return 'Start date is required.';
    if (!end) return 'End date is required.';
    if (end < start) return 'End date must be after or equal to the start date.';
    if (this.effectiveIsClosed && this.effectiveIsCurrent) {
      return 'A closed academic year cannot be current.';
    }

    return '';
  }

  private mapYearToForm(year: AcademicYearRow): AcademicYearUpdatePatch {
    return {
      name: year.name,
      start_date: year.start_date,
      end_date: year.end_date,
      is_current: year.is_current,
      is_closed: year.is_closed,
    };
  }

  private parseDateOnly(value?: string): Date | null {
    const raw = String(value ?? '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;

    const [year, month, day] = raw.split('-').map(Number);
    const date = new Date(year, month - 1, day);

    if (
      Number.isNaN(date.getTime()) ||
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      return null;
    }

    return date;
  }

  private parseDateTime(value?: string): Date | null {
    const raw = String(value ?? '').trim();
    if (!raw) return null;

    const date = new Date(raw);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  private readErrorMessage(error: unknown, fallback: string): string {
    return String((error as { message?: string } | null)?.message ?? fallback);
  }

  private async presentToast(message: string, color: 'danger' | 'success' | 'warning'): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 2500,
      color,
      position: 'top',
    });

    await toast.present();
  }
}
