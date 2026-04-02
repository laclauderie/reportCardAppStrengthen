import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  IonBackButton,
  IonBadge,
  IonButtons,
  IonButton,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonText,
  IonTitle,
  IonToggle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { ReportCardFlowService, ReportCardRunDetails } from 'src/app/services/report-card-flow.service';
import { ReportCardDeliveryService, ReportCardEmailQueueSummary } from 'src/app/services/report-card-delivery.service';

@Component({
  selector: 'app-report-card-finalize',
  templateUrl: './report-card-finalize.page.html',
  styleUrls: ['./report-card-finalize.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonBackButton,
    IonBadge,
    IonButtons,
    IonButton,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
    IonContent,
    IonHeader,
    IonItem,
    IonLabel,
    IonList,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonText,
    IonTitle,
    IonToggle,
    IonToolbar,
  ],
})
export class ReportCardFinalizePage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly flow = inject(ReportCardFlowService);
  private readonly delivery = inject(ReportCardDeliveryService);

  runId = '';
  classId = '';
  academicYearId = '';
  loading = true;
  busy = false;
  queueBusy = false;
  error = '';
  success = '';
  deliveryError = '';
  deliverySuccess = '';
  notifyStudents = true;
  notifyParents = true;
  missingScorePolicy: 'skip' | 'zero' = 'skip';
  includeUnpublishedAssessments = false;
  details: ReportCardRunDetails | null = null;
  emailQueue: ReportCardEmailQueueSummary = {
    queued: 0,
    processing: 0,
    sent: 0,
    failed: 0,
    dead_letter: 0,
    total: 0,
  };

  async ngOnInit(): Promise<void> {
    this.route.queryParamMap.subscribe(async (params) => {
      this.runId = params.get('runId') ?? '';
      this.classId = params.get('classId') ?? '';
      this.academicYearId = params.get('academicYearId') ?? '';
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
    this.success = '';
    this.deliveryError = '';
    this.deliverySuccess = '';

    try {
      this.details = await this.flow.getRunDetails(this.runId);
      if (!this.details.run) {
        this.error = 'Report-card run not found.';
      }
      await this.refreshQueueSummary();
    } catch (error) {
      this.error = String((error as { message?: string } | null)?.message ?? error ?? 'Unable to load the report-card run.');
    } finally {
      this.loading = false;
    }
  }

  async refreshQueueSummary(): Promise<void> {
    if (!this.runId) return;
    try {
      this.emailQueue = await this.delivery.getQueueSummary(this.runId);
    } catch {
      this.emailQueue = {
        queued: 0,
        processing: 0,
        sent: 0,
        failed: 0,
        dead_letter: 0,
        total: 0,
      };
    }
  }

  async finalizeRun(): Promise<void> {
    if (!this.runId) return;
    this.busy = true;
    this.error = '';
    this.success = '';

    try {
      await this.flow.finalizeRun(this.runId);
      this.success = 'Run finalized. It is ready for publication.';
      await this.load();
    } catch (error) {
      this.error = String((error as { message?: string } | null)?.message ?? error ?? 'Unable to finalize the run.');
    } finally {
      this.busy = false;
    }
  }

  async publishRun(): Promise<void> {
    if (!this.runId) return;
    this.busy = true;
    this.error = '';
    this.success = '';

    try {
      const result = await this.flow.publishRun(this.runId, {
        notifyStudents: this.notifyStudents,
        notifyParents: this.notifyParents,
        sentVia: 'email',
      });

      this.success = `Run published. Notifications created: ${result.notifications_created ?? 0}. Emails queued: ${(result as any)?.emails_queued ?? 0}.`;
      await this.load();
    } catch (error) {
      this.error = String((error as { message?: string } | null)?.message ?? error ?? 'Unable to publish the run.');
    } finally {
      this.busy = false;
    }
  }

  async sendQueuedReportCards(): Promise<void> {
    if (!this.runId) return;
    this.queueBusy = true;
    this.deliveryError = '';
    this.deliverySuccess = '';

    try {
      const result = await this.delivery.queueAndProcess({
        reportCardRunId: this.runId,
        notifyStudents: this.notifyStudents,
        notifyParents: this.notifyParents,
      });

      this.deliverySuccess = `Report-card emails queued: ${result.queuedTotal}. Sent now: ${result.sent}. Remaining queued: ${result.remaining}.`;
      await this.refreshQueueSummary();
    } catch (error) {
      this.deliveryError = String((error as { message?: string } | null)?.message ?? error ?? 'Unable to queue report-card emails.');
    } finally {
      this.queueBusy = false;
    }
  }

  async processPendingEmails(): Promise<void> {
    if (!this.runId) return;
    this.queueBusy = true;
    this.deliveryError = '';
    this.deliverySuccess = '';

    try {
      const result = await this.delivery.processPending(this.runId);
      this.deliverySuccess = `Processed email queue: ${result.processed}. Sent: ${result.sent}. Failed: ${result.failed}. Remaining: ${result.remaining}.`;
      await this.refreshQueueSummary();
    } catch (error) {
      this.deliveryError = String((error as { message?: string } | null)?.message ?? error ?? 'Unable to process report-card email queue.');
    } finally {
      this.queueBusy = false;
    }
  }

  async recomputeGrades(): Promise<void> {
    if (!this.runId) return;
    this.busy = true;
    this.error = '';
    this.success = '';

    try {
      const result = await this.flow.recomputeRunGrades(this.runId, {
        includeUnpublishedAssessments: this.includeUnpublishedAssessments,
        missingScorePolicy: this.missingScorePolicy,
      });

      this.success = `Grades recomputed. ${result.subject_rows_updated ?? 0} subject rows updated, ${result.report_cards_updated ?? 0} report cards updated, ${result.class_ranks_updated ?? 0} class rank entries refreshed.`;
      await this.load();
    } catch (error) {
      this.error = String((error as { message?: string } | null)?.message ?? error ?? 'Unable to recompute grades from assessments.');
    } finally {
      this.busy = false;
    }
  }

  openPreview(): void {
    this.router.navigate(['/establishment-admin/report-cards/student-preview'], {
      queryParams: {
        runId: this.runId,
        classId: this.classId || null,
        academicYearId: this.academicYearId || null,
      },
    });
  }
}
