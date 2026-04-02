import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  IonBackButton,
  IonBadge,
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonCol,
  IonContent,
  IonGrid,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonRow,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { AlertController } from '@ionic/angular';
import {
  ReportCardFlowService,
  ReportCardClassReadiness,
  ReportCardRunSummary,
  ReportCardGenerationMode,
} from 'src/app/services/report-card-flow.service';
import {
  GradeSheetCampaignDashboard,
  GradeSheetCampaignRecipient,
  GradeSheetWorkflowService,
} from 'src/app/services/grade-sheet-workflow.service';

@Component({
  selector: 'app-report-card-dashboard',
  templateUrl: './report-card-dashboard.page.html',
  styleUrls: ['./report-card-dashboard.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonBackButton,
    IonBadge,
    IonButton,
    IonButtons,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
    IonCol,
    IonContent,
    IonGrid,
    IonHeader,
    IonItem,
    IonLabel,
    IonList,
    IonNote,
    IonRow,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonText,
    IonTitle,
    IonToolbar,
  ],
})
export class ReportCardDashboardPage implements OnInit {
  private readonly flow = inject(ReportCardFlowService);
  private readonly gradeSheets = inject(GradeSheetWorkflowService);
  private readonly router = inject(Router);
  private readonly alertController = inject(AlertController);

  loading = true;
  busy = false;
  gradeSheetBusy = false;
  error = '';
  success = '';
  gradeSheetError = '';
  gradeSheetSuccess = '';

  dashboard: Awaited<ReturnType<ReportCardFlowService['loadDashboard']>> | null = null;
  runs: ReportCardRunSummary[] = [];
  readiness: ReportCardClassReadiness | null = null;
  gradeSheetDashboard: GradeSheetCampaignDashboard | null = null;

  selectedAcademicYearId = '';
  selectedPeriodId = '';
  selectedClassId = '';

  gradeSheetOrderDate = '';
  gradeSheetDueDate = '';
  gradeSheetNotes = '';

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    this.loading = true;
    this.error = '';
    this.success = '';

    try {
      this.dashboard = await this.flow.loadDashboard();
      this.selectedAcademicYearId = this.dashboard.currentAcademicYear?.id ?? this.dashboard.academicYears[0]?.id ?? '';

      if (this.selectedAcademicYearId) {
        await this.onAcademicYearChanged(this.selectedAcademicYearId, false);
      }
    } catch (error) {
      this.error = this.formatError(error);
    } finally {
      this.loading = false;
    }
  }

  async onAcademicYearChanged(academicYearId: string, resetClass = true): Promise<void> {
    if (!this.dashboard || !academicYearId) return;

    this.selectedAcademicYearId = academicYearId;
    this.dashboard.periods = await this.flow.listPeriods(academicYearId);
    this.dashboard.classes = await this.flow.listClasses(academicYearId);
    this.runs = await this.flow.listRuns(academicYearId);

    const currentPeriod = this.dashboard.periods.find((item) => item.is_current) ?? this.dashboard.periods[0] ?? null;
    this.selectedPeriodId = currentPeriod?.id ?? '';

    if (resetClass) {
      this.selectedClassId = this.dashboard.classes[0]?.id ?? '';
    } else if (!this.dashboard.classes.some((item) => item.id === this.selectedClassId)) {
      this.selectedClassId = this.dashboard.classes[0]?.id ?? '';
    }

    await this.refreshReadiness();
    await this.refreshGradeSheetDashboard();
  }

  async onScopeChanged(): Promise<void> {
    await this.refreshReadiness();
    await this.refreshGradeSheetDashboard();
  }

  async refreshReadiness(): Promise<void> {
    this.error = '';
    this.success = '';

    if (!this.selectedAcademicYearId || !this.selectedClassId) {
      this.readiness = null;
      return;
    }

    try {
      this.readiness = await this.flow.getClassReadiness(this.selectedClassId, this.selectedAcademicYearId);
    } catch (error) {
      this.readiness = null;
      this.error = this.formatError(error);
    }
  }

  async refreshGradeSheetDashboard(): Promise<void> {
    this.gradeSheetError = '';
    this.gradeSheetSuccess = '';
    this.gradeSheetDashboard = null;

    if (!this.selectedAcademicYearId || !this.selectedClassId) {
      return;
    }

    try {
      this.gradeSheetDashboard = await this.gradeSheets.loadDashboard({
        academicYearId: this.selectedAcademicYearId,
        classId: this.selectedClassId,
        periodOrTermId: this.selectedPeriodId || null,
      });

      this.gradeSheetOrderDate = this.gradeSheetDashboard.campaign?.order_date ?? this.todayIsoDate();
      this.gradeSheetDueDate = this.gradeSheetDashboard.campaign?.due_date ?? this.todayIsoDate();
      this.gradeSheetNotes = this.gradeSheetDashboard.campaign?.notes ?? '';
    } catch (error) {
      this.gradeSheetError = this.formatError(error);
    }
  }

  async saveGradeSheetCampaign(): Promise<void> {
    if (!this.selectedAcademicYearId || !this.selectedClassId) {
      this.gradeSheetError = 'Select an academic year and a class first.';
      return;
    }

    if (!this.gradeSheetOrderDate || !this.gradeSheetDueDate) {
      this.gradeSheetError = 'Set the grade-sheet order date and due date.';
      return;
    }

    this.gradeSheetBusy = true;
    this.gradeSheetError = '';
    this.gradeSheetSuccess = '';

    try {
      const result = await this.gradeSheets.createOrUpdateCampaign({
        academicYearId: this.selectedAcademicYearId,
        classId: this.selectedClassId,
        periodOrTermId: this.selectedPeriodId || null,
        orderDate: this.gradeSheetOrderDate,
        dueDate: this.gradeSheetDueDate,
        notes: this.gradeSheetNotes || null,
      });

      await this.refreshGradeSheetDashboard();
      this.gradeSheetSuccess = `Grade-sheet campaign saved. ${result.teachers_total ?? 0} teacher(s) linked, ${result.teachers_without_email ?? 0} without email.`;
    } catch (error) {
      this.gradeSheetError = this.formatError(error);
    } finally {
      this.gradeSheetBusy = false;
    }
  }

  async sendGradeSheetOrders(): Promise<void> {
    const campaignId = this.gradeSheetDashboard?.campaign?.id;
    if (!campaignId) {
      this.gradeSheetError = 'Save the grade-sheet campaign first.';
      return;
    }

    this.gradeSheetBusy = true;
    this.gradeSheetError = '';
    this.gradeSheetSuccess = '';

    try {
      const result = await this.gradeSheets.queueOrders(campaignId);
      await this.refreshGradeSheetDashboard();
      this.gradeSheetSuccess = `Grade-sheet orders queued: ${result?.queued_total ?? 0}. Teachers without email: ${result?.teachers_without_email ?? 0}.`;
    } catch (error) {
      this.gradeSheetError = this.formatError(error);
    } finally {
      this.gradeSheetBusy = false;
    }
  }

  async remindPendingTeachers(): Promise<void> {
    const campaignId = this.gradeSheetDashboard?.campaign?.id;
    if (!campaignId) {
      this.gradeSheetError = 'Save the grade-sheet campaign first.';
      return;
    }

    this.gradeSheetBusy = true;
    this.gradeSheetError = '';
    this.gradeSheetSuccess = '';

    try {
      const result = await this.gradeSheets.queueManualReminders(campaignId);
      await this.refreshGradeSheetDashboard();
      this.gradeSheetSuccess = `Teacher reminders queued: ${result?.queued_total ?? 0}. Teachers without email: ${result?.teachers_without_email ?? 0}.`;
    } catch (error) {
      this.gradeSheetError = this.formatError(error);
    } finally {
      this.gradeSheetBusy = false;
    }
  }

  async remindLateTeachers(): Promise<void> {
    const campaignId = this.gradeSheetDashboard?.campaign?.id;
    if (!campaignId) {
      this.gradeSheetError = 'Save the grade-sheet campaign first.';
      return;
    }

    this.gradeSheetBusy = true;
    this.gradeSheetError = '';
    this.gradeSheetSuccess = '';

    try {
      const result = await this.gradeSheets.queueLateTeacherReminders(campaignId);
      await this.refreshGradeSheetDashboard();
      this.gradeSheetSuccess = result?.message || `Late-teacher reminders queued: ${result?.queued_total ?? 0}.`;
    } catch (error) {
      this.gradeSheetError = this.formatError(error);
    } finally {
      this.gradeSheetBusy = false;
    }
  }

  async markReceived(recipient: GradeSheetCampaignRecipient): Promise<void> {
    const campaignId = this.gradeSheetDashboard?.campaign?.id;
    if (!campaignId) {
      this.gradeSheetError = 'Save the grade-sheet campaign first.';
      return;
    }

    const decision = await this.askReceivedDetails(recipient);
    if (!decision) return;

    this.gradeSheetBusy = true;
    this.gradeSheetError = '';
    this.gradeSheetSuccess = '';

    try {
      await this.gradeSheets.markReceived(
        campaignId,
        recipient.teacher_record_id,
        decision.receivedAt,
        decision.notes || null,
      );
      await this.refreshGradeSheetDashboard();
      this.gradeSheetSuccess = `Marked ${recipient.teacher_name ?? 'teacher'} as received on ${decision.receivedAt || this.todayIsoDate()}.`;
    } catch (error) {
      this.gradeSheetError = this.formatError(error);
    } finally {
      this.gradeSheetBusy = false;
    }
  }

  async generateDraftRun(mode: ReportCardGenerationMode = 'strict'): Promise<void> {
    if (!this.selectedAcademicYearId || !this.selectedClassId) {
      this.error = 'Select an academic year and a class first.';
      return;
    }

    if (mode === 'strict' && !this.readiness?.hasAllTeacherAssignments) {
      this.error = 'Strict generation requires a teacher assignment for every class-subject link. Use prototype generation to preview the layout now.';
      return;
    }

    if (mode === 'prototype' && !this.readiness?.canGeneratePrototype) {
      this.error = 'Prototype generation still requires at least one enrolled student and one linked subject.';
      return;
    }

    this.busy = true;
    this.error = '';
    this.success = '';

    try {
      const className = this.readiness?.className ?? 'Class';
      const selectedPeriod = this.dashboard?.periods.find((item) => item.id === this.selectedPeriodId);
      const yearName = this.dashboard?.academicYears.find((item) => item.id === this.selectedAcademicYearId)?.name ?? 'Academic year';
      const baseLabel = selectedPeriod?.label ?? yearName;
      const runName =
        mode === 'prototype'
          ? `Prototype report cards - ${className} - ${baseLabel}`
          : `Report cards - ${className} - ${baseLabel}`;

      const result = await this.flow.createDraftRun({
        academicYearId: this.selectedAcademicYearId,
        classId: this.selectedClassId,
        periodId: this.selectedPeriodId || null,
        generationMode: mode,
        runName,
        notes:
          mode === 'prototype'
            ? `Prototype generated from the establishment admin workflow for ${className}.`
            : `Draft generated from the establishment admin workflow for ${className}.`,
      });

      this.success =
        mode === 'prototype'
          ? `Prototype run created. ${result.reportCardsCreated} report cards and ${result.subjectRowsCreated} subject rows generated.`
          : `Draft run created. ${result.reportCardsCreated} report cards and ${result.subjectRowsCreated} subject rows generated.`;
      this.runs = await this.flow.listRuns(this.selectedAcademicYearId);

      await this.router.navigate(['/establishment-admin/report-cards/finalize'], {
        queryParams: {
          runId: result.runId,
          classId: this.selectedClassId,
          academicYearId: this.selectedAcademicYearId,
          periodId: this.selectedPeriodId || null,
        },
      });
    } catch (error) {
      this.error = this.formatError(error);
    } finally {
      this.busy = false;
    }
  }

  openClassPeriod(): void {
    this.router.navigate(['/establishment-admin/report-cards/class-period'], {
      queryParams: {
        classId: this.selectedClassId,
        academicYearId: this.selectedAcademicYearId,
        periodId: this.selectedPeriodId || null,
      },
    });
  }

  openRun(run: ReportCardRunSummary): void {
    this.router.navigate(['/establishment-admin/report-cards/finalize'], {
      queryParams: {
        runId: run.id,
        classId: this.selectedClassId || null,
        academicYearId: this.selectedAcademicYearId,
        periodId: this.selectedPeriodId || null,
      },
    });
  }

  get canGenerateStrict(): boolean {
    return Boolean(this.selectedClassId && this.readiness?.hasAllTeacherAssignments);
  }

  get canGeneratePrototype(): boolean {
    return Boolean(this.selectedClassId && this.readiness?.canGeneratePrototype);
  }

  isPrototypeRun(run: ReportCardRunSummary): boolean {
    const marker = `${run.run_name ?? ''} ${run.notes ?? ''}`.toLowerCase();
    return marker.includes('prototype');
  }

  isLateRecipient(recipient: GradeSheetCampaignRecipient): boolean {
    return this.gradeSheets.isLateRecipient(recipient, this.gradeSheetDashboard?.campaign?.due_date ?? null);
  }

  get lateRecipients(): GradeSheetCampaignRecipient[] {
    return (this.gradeSheetDashboard?.recipients ?? []).filter((recipient) => this.isLateRecipient(recipient));
  }

  get gradeSheetRecipients(): GradeSheetCampaignRecipient[] {
    return this.gradeSheetDashboard?.recipients ?? [];
  }

  get receivedRecipientsCount(): number {
    return this.gradeSheetRecipients.filter((recipient) => recipient.status === 'received' || recipient.status === 'completed' || !!recipient.received_at).length;
  }

  get teachersWithoutEmailCount(): number {
    return this.gradeSheetRecipients.filter((recipient) => !recipient.teacher_email || recipient.status === 'no_email').length;
  }

  trackByTeacher(_index: number, recipient: GradeSheetCampaignRecipient): string {
    return recipient.teacher_record_id;
  }

  private async askReceivedDetails(recipient: GradeSheetCampaignRecipient): Promise<{ receivedAt: string; notes: string } | null> {
    const alert = await this.alertController.create({
      header: `Receive ${recipient.teacher_name ?? 'grade sheet'}`,
      subHeader: 'Store the actual received date and an optional note.',
      inputs: [
        {
          name: 'receivedAt',
          type: 'date',
          value: this.todayIsoDate(),
          min: '2000-01-01',
          max: '2100-12-31',
        },
        {
          name: 'notes',
          type: 'textarea',
          value: recipient.received_notes ?? '',
          placeholder: 'Optional note (paper copy, WhatsApp confirmation, secretary desk, etc.)',
        },
      ],
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        { text: 'Save', role: 'confirm' },
      ],
    });

    await alert.present();
    const { role, data } = await alert.onDidDismiss();
    if (role !== 'confirm') return null;

    const receivedAt = String(data?.values?.receivedAt ?? '').trim() || this.todayIsoDate();
    const notes = String(data?.values?.notes ?? '').trim();
    return { receivedAt, notes };
  }

  private todayIsoDate(): string {
    return new Date().toISOString().slice(0, 10);
  }

  private formatError(error: unknown): string {
    return String((error as { message?: string } | null)?.message ?? error ?? 'An unexpected error occurred.');
  }
}
