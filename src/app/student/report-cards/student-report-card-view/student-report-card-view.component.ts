import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { IonicModule, ToastController } from '@ionic/angular';
import {
  ReportCardSelfServiceService,
  SelfServiceReportCardDetail,
} from 'src/app/services/report-card-self-service.service';

@Component({
  selector: 'app-student-report-card-view',
  templateUrl: './student-report-card-view.component.html',
  styleUrls: ['./student-report-card-view.component.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule],
})
export class StudentReportCardViewComponent {
  loading = false;
  error = '';
  reportCard: SelfServiceReportCardDetail | null = null;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly reportCardsService: ReportCardSelfServiceService,
    private readonly toastCtrl: ToastController,
  ) {}

  ionViewWillEnter(): void {
    void this.loadReportCard();
  }

  async loadReportCard(): Promise<void> {
    const reportCardId = String(this.route.snapshot.queryParamMap.get('reportCardId') ?? '').trim();
    if (!reportCardId) {
      this.error = 'Missing report card id.';
      return;
    }

    this.loading = true;
    this.error = '';

    try {
      this.reportCard = await this.reportCardsService.getCurrentStudentReportCard(reportCardId);
    } catch (error: any) {
      this.error = error?.message ?? 'Unable to load the report card.';
      const toast = await this.toastCtrl.create({
        message: this.error,
        color: 'danger',
        duration: 3200,
      });
      await toast.present();
    } finally {
      this.loading = false;
    }
  }

  async goBack(): Promise<void> {
    await this.router.navigateByUrl('/student/report-cards');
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
}
