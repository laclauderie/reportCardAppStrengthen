import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, ToastController } from '@ionic/angular';
import { Router } from '@angular/router';
import {
  ReportCardSelfServiceService,
  SelfServiceReportCardListItem,
} from 'src/app/services/report-card-self-service.service';

@Component({
  selector: 'app-student-report-cards',
  templateUrl: './student-report-cards.component.html',
  styleUrls: ['./student-report-cards.component.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule],
})
export class StudentReportCardsComponent {
  loading = false;
  error = '';
  reportCards: SelfServiceReportCardListItem[] = [];

  constructor(
    private readonly reportCardsService: ReportCardSelfServiceService,
    private readonly toastCtrl: ToastController,
    private readonly router: Router,
  ) {}

  ionViewWillEnter(): void {
    void this.loadReportCards();
  }

  async loadReportCards(event?: CustomEvent): Promise<void> {
    this.loading = true;
    this.error = '';

    try {
      this.reportCards = await this.reportCardsService.listCurrentStudentReportCards();
    } catch (error: any) {
      this.error = error?.message ?? 'Unable to load report cards.';
      const toast = await this.toastCtrl.create({
        message: this.error,
        color: 'danger',
        duration: 3200,
      });
      await toast.present();
    } finally {
      this.loading = false;
      event?.detail?.complete?.();
    }
  }

  async openReportCard(item: SelfServiceReportCardListItem): Promise<void> {
    await this.router.navigate(['/student/report-cards/view'], {
      queryParams: { reportCardId: item.reportCardId },
    });
  }

  trackByReportCardId(_: number, item: SelfServiceReportCardListItem): string {
    return item.reportCardId;
  }

  statusLabel(item: SelfServiceReportCardListItem): string {
    if (item.publishedAt) return 'Published';
    if (item.runStatus) return this.toTitleCase(item.runStatus.replace(/_/g, ' '));
    return 'Draft';
  }

  buildMeta(item: SelfServiceReportCardListItem): string {
    return [item.academicYearName, item.periodLabel, item.className].filter(Boolean).join(' • ') || 'Academic context not set';
  }

  formatNumber(value: number | null): string {
    return value === null ? '—' : this.trimTrailingZeros(value);
  }

  formatDate(value: string | null): string {
    if (!value) return 'Not published yet';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
  }

  private trimTrailingZeros(value: number): string {
    return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.00$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
  }

  private toTitleCase(value: string): string {
    return value
      .split(' ')
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
      .join(' ');
  }
}
