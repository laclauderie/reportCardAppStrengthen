import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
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
  IonList,
  IonNote,
  IonText,
  IonTitle,
  IonToolbar,
  LoadingController,
  ToastController,
} from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  bulbOutline,
  calendarClearOutline,
  checkmarkCircleOutline,
  schoolOutline,
  sparklesOutline,
  timeOutline,
} from 'ionicons/icons';
import { AcademicYearService } from '../../../services/academic-year.service';
import { AcademicYearCreateInput } from '../../../config/academic-year.types';
import { ACADEMIC_YEAR_DEFAULTS } from '../../../config/academic-year.constant';

@Component({
  selector: 'app-academic-year-create',
  templateUrl: './academic-year-create.page.html',
  styleUrls: ['./academic-year-create.page.scss'],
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
    IonList,
    IonNote,
    IonText,
    IonTitle,
    IonToolbar,
  ],
})
export class AcademicYearCreatePage implements OnInit {
  private readonly service = inject(AcademicYearService);
  private readonly router = inject(Router);
  private readonly loadingController = inject(LoadingController);
  private readonly toastController = inject(ToastController);

  form: AcademicYearCreateInput = {
    name: '',
    start_date: '',
    end_date: '',
    is_current: ACADEMIC_YEAR_DEFAULTS.is_current,
  };

  validationMessage = '';
  saving = false;
  private nameWasEditedManually = false;

  constructor() {
    addIcons({
      arrowBackOutline,
      bulbOutline,
      calendarClearOutline,
      checkmarkCircleOutline,
      schoolOutline,
      sparklesOutline,
      timeOutline,
    });
  }

  ngOnInit(): void {
    this.applySmartDefaults();
    this.validationMessage = this.validate();
  }

  get academicWindowLabel(): string {
    return this.form.start_date && this.form.end_date
      ? `${this.formatDate(this.form.start_date)} - ${this.formatDate(this.form.end_date)}`
      : 'Choose the academic period';
  }

  get durationLabel(): string {
    if (!this.form.start_date || !this.form.end_date) return 'Dates not complete';

    const start = this.parseDateOnly(this.form.start_date);
    const end = this.parseDateOnly(this.form.end_date);
    if (!start || !end || end < start) return 'Check the selected dates';

    const diffMs = end.getTime() - start.getTime();
    const diffDays = Math.floor(diffMs / 86400000) + 1;
    const months = Math.round((diffDays / 30.4375) * 10) / 10;
    return `${diffDays} days • about ${months} months`;
  }

  get previewName(): string {
    return this.form.name.trim() || this.buildAcademicYearName(this.form.start_date, this.form.end_date);
  }

  onNameChanged(value: string | null | undefined): void {
    this.form.name = String(value ?? '');
    this.nameWasEditedManually = this.form.name.trim().length > 0;
    this.validationMessage = this.validate();
  }

  onDateChanged(): void {
    if (!this.nameWasEditedManually || !this.form.name.trim()) {
      this.form.name = this.buildAcademicYearName(this.form.start_date, this.form.end_date);
      this.nameWasEditedManually = false;
    }

    this.validationMessage = this.validate();
  }

  resetToSuggestedDates(): void {
    this.applySmartDefaults();
    this.validationMessage = this.validate();
  }

  async save(): Promise<void> {
    if (this.saving) return;

    this.validationMessage = this.validate();
    if (this.validationMessage) {
      await this.presentToast(this.validationMessage, 'warning');
      return;
    }

    this.saving = true;
    const loader = await this.loadingController.create({ message: 'Saving academic year...' });
    await loader.present();

    try {
      const created = await this.service.create({
        ...this.form,
        name: this.previewName.trim(),
      });

      await loader.dismiss();
      await this.presentToast('Academic year created successfully.', 'success');
      await this.router.navigate(['/establishment-admin/academic-years', created.id], { replaceUrl: true });
    } catch (error) {
      await loader.dismiss();
      await this.presentToast(this.readErrorMessage(error, 'Unable to create academic year.'), 'danger');
    } finally {
      this.saving = false;
    }
  }

  goBack(): void {
    void this.router.navigate(['/establishment-admin/academic-years']);
  }

  private validate(): string {
    if (!this.previewName.trim()) return 'Academic year name is required.';
    if (!this.form.start_date) return 'Start date is required.';
    if (!this.form.end_date) return 'End date is required.';

    const start = this.parseDateOnly(this.form.start_date);
    const end = this.parseDateOnly(this.form.end_date);
    if (!start || !end) return 'Please provide valid dates.';
    if (end < start) return 'End date must be after or equal to the start date.';

    return '';
  }

  private applySmartDefaults(): void {
    const today = new Date();
    const monthIndex = today.getMonth() + 1;
    const startYear = monthIndex >= ACADEMIC_YEAR_DEFAULTS.startMonth ? today.getFullYear() : today.getFullYear() - 1;
    const endYear = startYear + 1;

    this.form.start_date = this.toIsoDate(
      startYear,
      ACADEMIC_YEAR_DEFAULTS.startMonth,
      ACADEMIC_YEAR_DEFAULTS.startDay,
    );
    this.form.end_date = this.toIsoDate(
      endYear,
      ACADEMIC_YEAR_DEFAULTS.endMonth,
      ACADEMIC_YEAR_DEFAULTS.endDay,
    );

    if (!this.nameWasEditedManually) {
      this.form.name = this.buildAcademicYearName(this.form.start_date, this.form.end_date);
    }
  }

  private toIsoDate(year: number, month: number, day: number): string {
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  private buildAcademicYearName(startDate?: string, endDate?: string): string {
    const startYear = this.extractYear(startDate);
    const endYear = this.extractYear(endDate);
    if (startYear && endYear) return `${startYear} / ${endYear}`;
    if (startYear) return startYear;
    return '';
  }

  private extractYear(dateValue?: string): string {
    return String(dateValue ?? '').slice(0, 4);
  }

  private formatDate(value?: string): string {
    const date = this.parseDateOnly(value);
    return date ? date.toLocaleDateString() : String(value ?? '-');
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
