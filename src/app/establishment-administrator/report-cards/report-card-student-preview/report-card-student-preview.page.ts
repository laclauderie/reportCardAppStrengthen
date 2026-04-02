import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import {
  IonBackButton,
  IonBadge,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { ReportCardFlowService, ReportCardStudentPreview } from 'src/app/services/report-card-flow.service';

@Component({
  selector: 'app-report-card-student-preview',
  templateUrl: './report-card-student-preview.page.html',
  styleUrls: ['./report-card-student-preview.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    IonBackButton,
    IonBadge,
    IonButtons,
      IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
    IonContent,
    IonHeader,
    IonSpinner,
    IonText,
    IonTitle,
    IonToolbar,
  ],
})
export class ReportCardStudentPreviewPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly flow = inject(ReportCardFlowService);

  loading = true;
  error = '';
  runId = '';
  classId = '';
  previews: ReportCardStudentPreview[] = [];

  async ngOnInit(): Promise<void> {
    this.route.queryParamMap.subscribe(async (params) => {
      this.runId = params.get('runId') ?? '';
      this.classId = params.get('classId') ?? '';
      await this.load();
    });
  }

  async load(): Promise<void> {
    if (!this.runId) {
      this.error = 'Missing report-card run id.';
      this.loading = false;
      return;
    }

    this.loading = true;
    this.error = '';

    try {
      this.previews = await this.flow.getStudentPreview(this.runId, this.classId || null);
    } catch (error) {
      this.error = String((error as { message?: string } | null)?.message ?? error ?? 'Unable to load preview data.');
    } finally {
      this.loading = false;
    }
  }

  trackByReportCard(_: number, preview: ReportCardStudentPreview): string {
    return preview.reportCardId;
  }

  isPrototype(preview: ReportCardStudentPreview): boolean {
    if (preview.averageScore === null && preview.totalScore === null) return true;
    return preview.subjects.some((subject) => (subject.teacherComment ?? '').toLowerCase().includes('prototype'));
  }

  formatNumber(value: number | null): string {
    if (value === null || value === undefined) return '—';
    return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.00$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
  }

  countPendingSubjects(preview: ReportCardStudentPreview): number {
    return preview.subjects.filter((subject) => subject.averageScore === null).length;
  }
}
