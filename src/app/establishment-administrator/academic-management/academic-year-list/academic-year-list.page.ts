import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  IonBadge,
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonChip,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonRefresher,
  IonRefresherContent,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addOutline,
  arrowBackOutline,
  calendarOutline,
  checkmarkCircleOutline,
  chevronForwardOutline,
  createOutline,
  lockClosedOutline,
  refreshOutline,
  sparklesOutline,
  timeOutline,
} from 'ionicons/icons';
import { Router } from '@angular/router';
import { AcademicYearService } from '../../../services/academic-year.service';
import { AcademicYearRow } from '../../../config/academic-year.types';

@Component({
  selector: 'app-academic-year-list',
  templateUrl: './academic-year-list.page.html',
  styleUrls: ['./academic-year-list.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    IonBadge,
    IonButton,
    IonButtons,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
    IonChip,
    IonContent,
    IonHeader,
    IonIcon,
    IonItem,
    IonLabel,
    IonList,
    IonNote,
    IonRefresher,
    IonRefresherContent,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
})
export class AcademicYearListPage implements OnInit {
  private readonly service = inject(AcademicYearService);
  private readonly router = inject(Router);
  private readonly toastController = inject(ToastController);

  years: AcademicYearRow[] = [];
  loading = false;
  errorMessage = '';

  constructor() {
    addIcons({
      addOutline,
      arrowBackOutline,
      calendarOutline,
      checkmarkCircleOutline,
      chevronForwardOutline,
      createOutline,
      lockClosedOutline,
      refreshOutline,
      sparklesOutline,
      timeOutline,
    });
  }

  get currentYear(): AcademicYearRow | null {
    return this.years.find((year) => year.is_current) ?? null;
  }

  get openYearsCount(): number {
    return this.years.filter((year) => !year.is_closed).length;
  }

  get closedYearsCount(): number {
    return this.years.filter((year) => year.is_closed).length;
  }

  ngOnInit(): void {
    void this.loadAcademicYears();
  }

  ionViewWillEnter(): void {
    void this.loadAcademicYears();
  }

  async loadAcademicYears(event?: CustomEvent): Promise<void> {
    this.loading = true;
    this.errorMessage = '';

    try {
      this.years = await this.service.list();
    } catch (error) {
      this.errorMessage = this.readErrorMessage(error, 'Unable to load academic years.');
      await this.presentToast(this.errorMessage, 'danger');
    } finally {
      this.loading = false;
      event?.detail?.complete?.();
    }
  }

  goBackToDashboard(): void {
    void this.router.navigate(['/establishment-admin/dashboard']);
  }

  openCreatePage(): void {
    void this.router.navigate(['/establishment-admin/academic-years/create']);
  }

  openDetails(year: AcademicYearRow): void {
    void this.router.navigate(['/establishment-admin/academic-years', year.id]);
  }

  formatRange(year: AcademicYearRow): string {
    return `${this.formatDate(year.start_date)} - ${this.formatDate(year.end_date)}`;
  }

  getStatusTone(year: AcademicYearRow): 'success' | 'medium' | 'warning' {
    if (year.is_current && !year.is_closed) return 'success';
    if (year.is_closed) return 'medium';
    return 'warning';
  }

  getStatusLabel(year: AcademicYearRow): string {
    if (year.is_current && !year.is_closed) return 'Current';
    if (year.is_closed) return 'Closed';
    return 'Planned';
  }

  trackById(_: number, year: AcademicYearRow): string {
    return year.id;
  }

  private formatDate(value: string): string {
    const raw = String(value ?? '').trim();
    if (!raw) return '-';

    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      const [year, month, day] = raw.split('-').map(Number);
      const date = new Date(year, month - 1, day);
      return Number.isNaN(date.getTime()) ? raw : date.toLocaleDateString();
    }

    const date = new Date(raw);
    return Number.isNaN(date.getTime()) ? raw : date.toLocaleDateString();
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
