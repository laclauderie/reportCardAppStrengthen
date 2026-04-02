import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  IonBadge,
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardSubtitle,
  IonCardTitle,
  IonCheckbox,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTextarea,
  IonTitle,
  IonToolbar,
  ToastController,
  AlertController,
} from '@ionic/angular/standalone';
import {
  StudentImportExecution,
  StudentImportPreviewRow,
  StudentImportProcessingService,
} from '../../../../../services/student-import-processing.service';
import { StudentEstablishmentAdminService } from '../../../../../services/student-establishment-admin.service';
import { AdminBackNavigationService } from '../../../../../services/admin-back-navigation.service';



type InviteDeliveryStatusView = {
  establishmentId: string;
  classId: string | null;
  counts: {
    queued: number;
    processing: number;
    sent: number;
    failed: number;
    dead_letter: number;
    total: number;
  };
  recentFailures: Array<{
    inviteId: number;
    deliveryKind: 'student' | 'generic' | 'parent';
    status: string;
    attemptCount: number;
    maxAttempts: number;
    recipientEmail: string | null;
    recipientName: string | null;
    recipientPhone: string | null;
    recipientWhatsappNumber: string | null;
    inviteCode: string | null;
    claimLink: string | null;
    whatsappLink: string | null;
    whatsappMessage: string | null;
    suggestedChannel: 'email' | 'whatsapp' | 'manual';
    lastError: string | null;
    nextAttemptAt: string | null;
    updatedAt: string | null;
  }>;
  processingConfig: {
    gapMs: number;
    timeBetweenTwoDeliveriesSeconds: number;
    recommendedBatchLimit: number;
    recommendedSchedulerFrequencyMinutes: number;
  };
  interpretation?: string | null;
};

type InviteEmailBucket = {
  studentEmails: string[];
  parentEmails: string[];
};

type ClassContext = {
  classId: string;
  academicYearId: string;
  className: string;
  academicYearName: string;
  returnToClass: boolean;
};

@Component({
  selector: 'app-student-import',
  standalone: true,
  templateUrl: './student-import.component.html',
  styleUrls: ['./student-import.component.scss'],
  imports: [
    CommonModule,
    FormsModule,
    IonBadge,
    IonButton,
    IonButtons,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardSubtitle,
    IonCardTitle,
    IonCheckbox,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonItem,
    IonLabel,
    IonNote,
    IonSegment,
    IonSegmentButton,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonTextarea,
    IonTitle,
    IonToolbar,
  ],
})
export class StudentImportComponent {
  private readonly processor = inject(StudentImportProcessingService);
  private readonly adminService = inject(StudentEstablishmentAdminService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toastController = inject(ToastController);
  private readonly alertController = inject(AlertController);
  private readonly backNavigation = inject(AdminBackNavigationService);

  mode: 'single' | 'bulk' = 'single';
  isBusy = false;
  isImporting = false;
  isReadingFile = false;
  selectedFileName = '';
  csvText = '';
  previewRows: StudentImportPreviewRow[] = [];
  importResult: StudentImportExecution | null = null;
  referenceData = { classes: [] as any[], academicYears: [] as any[], parents: [] as any[] };
  classContext: ClassContext | null = null;
  deliveryStatus: InviteDeliveryStatusView | null = null;
  deliveryStatusLoading = false;
  deliveryStatusError = '';

  get singleInviteEmails(): InviteEmailBucket {
    return this.collectSingleInviteEmails();
  }

  get bulkInviteEmails(): InviteEmailBucket {
    return this.collectBulkInviteEmails(this.previewRows.filter((row) => row.level !== 'error'));
  }

  single = {
    full_name: '',
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    whatsapp_number: '',
    preferred_contact_channel: 'email',
    sex: '',
    date_of_birth: '',
    place_of_birth: '',
    education_subsystem: '',
    admission_date: '',
    is_repeater: false,
    notes: '',
    class_id: '',
    academic_year_id: '',
    enrollment_number: '',
    enrollment_date: '',
    send_student_invite: true,
    father_full_name: '',
    father_email: '',
    father_phone: '',
    father_whatsapp_number: '',
    father_send_invite: true,
    mother_full_name: '',
    mother_email: '',
    mother_phone: '',
    mother_whatsapp_number: '',
    mother_send_invite: true,
  };

  async ionViewWillEnter(): Promise<void> {
    this.readRouteContext();
    await this.loadReferenceData();
  }

  async ngOnInit(): Promise<void> {
    this.readRouteContext();
    await this.loadReferenceData();
  }

  get isClassScoped(): boolean {
    return !!this.classContext;
  }

  get classScopeLabel(): string {
    if (!this.classContext) return '';
    const parts = [this.classContext.className, this.classContext.academicYearName].filter(Boolean);
    return parts.join(' · ');
  }

  async goBack(): Promise<void> {
    if (this.classContext?.returnToClass) {
      await this.router.navigate(['/establishment-admin/classes', this.classContext.classId], {
        queryParams: { segment: 'students' },
      });
      return;
    }
    await this.backNavigation.backOrNavigate('/establishment-admin/students');
  }

  get validPreviewCount(): number {
    return this.previewRows.filter((row) => row.level !== 'error').length;
  }

  get templateText(): string {
    if (this.classContext) {
      return [
        'full_name,email,phone,whatsapp_number,sex,date_of_birth,education_subsystem,father_full_name,father_email,father_phone,father_send_invite,mother_full_name,mother_email,mother_phone,mother_send_invite,send_student_invite',
        'John Doe,john@example.com,,,,2012-05-01,Anglophone,Mr Doe,father@example.com,677001122,true,Mrs Doe,mother@example.com,677001133,true,true',
      ].join('\n');
    }

    return [
      'full_name,email,phone,whatsapp_number,sex,date_of_birth,education_subsystem,father_full_name,father_email,father_phone,father_send_invite,mother_full_name,mother_email,mother_phone,mother_send_invite,send_student_invite',
      'John Doe,john@example.com,,,,2012-05-01,Anglophone,Mr Doe,father@example.com,677001122,true,Mrs Doe,mother@example.com,677001133,true,true',
    ].join('\n');
  }

  private readRouteContext(): void {
    const qp = this.route.snapshot.queryParamMap;
    const requestedMode = (qp.get('mode') ?? '').trim();
    if (requestedMode === 'single' || requestedMode === 'bulk') {
      this.mode = requestedMode;
    }

    const classId = String(qp.get('class_id') ?? '').trim();
    const academicYearId = String(qp.get('academic_year_id') ?? '').trim();

    if (classId && academicYearId) {
      this.classContext = {
        classId,
        academicYearId,
        className: String(qp.get('class_name') ?? '').trim(),
        academicYearName: String(qp.get('academic_year_name') ?? '').trim(),
        returnToClass: String(qp.get('return_to_class') ?? '').trim() === '1',
      };
      this.single.class_id = classId;
      this.single.academic_year_id = academicYearId;
      this.single.enrollment_date = this.single.enrollment_date || new Date().toISOString().slice(0, 10);
    } else {
      this.classContext = null;
    }
  }

  async loadReferenceData(): Promise<void> {
    this.isBusy = true;
    try {
      this.referenceData = await this.adminService.listReferenceData();
      await this.refreshDeliveryStatus();
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Failed to load reference data.', 'danger');
    } finally {
      this.isBusy = false;
    }
  }

  useTemplate(): void {
    this.selectedFileName = 'sample-template.csv';
    this.csvText = this.templateText;
    this.previewRows = [];
    this.importResult = null;
  }

  downloadTemplate(): void {
    const blob = new Blob([this.templateText], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = this.classContext ? 'students-import-template-for-class.csv' : 'students-import-template.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  }

  openCsvPicker(fileInput: HTMLInputElement): void {
    fileInput.click();
  }

  async onCsvFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0] ?? null;

    if (!file) {
      return;
    }

    const lowerName = file.name.toLowerCase();
    const isSupported =
      lowerName.endsWith('.csv') ||
      lowerName.endsWith('.tsv') ||
      lowerName.endsWith('.txt') ||
      file.type.includes('csv') ||
      file.type.startsWith('text/');

    if (!isSupported) {
      if (input) input.value = '';
      await this.presentToast('Please select a CSV, TSV, or text file.', 'warning');
      return;
    }

    this.isReadingFile = true;
    try {
      const content = await file.text();
      this.selectedFileName = file.name;
      this.csvText = content.replace(/^\uFEFF/, '');
      this.previewRows = [];
      this.importResult = null;

      if (!this.csvText.trim()) {
        await this.presentToast('The selected file is empty.', 'warning');
        return;
      }

      await this.presentToast(`Loaded ${file.name}.`, 'success');
      await this.previewBulkImport();
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Failed to read the selected file.', 'danger');
    } finally {
      this.isReadingFile = false;
      if (input) input.value = '';
    }
  }

  clearSelectedFile(): void {
    this.selectedFileName = '';
    this.csvText = '';
    this.previewRows = [];
    this.importResult = null;
  }

  async previewBulkImport(): Promise<void> {
    if (!this.csvText.trim()) {
      this.previewRows = [];
      this.importResult = null;
      await this.presentToast('Add or choose a CSV file first.', 'warning');
      return;
    }

    this.isBusy = true;
    try {
      const rows = this.processor.parseRawText(this.csvText);
      let previewRows = await this.processor.validateRows(rows);
      if (this.classContext) {
        previewRows = previewRows.map((row) => ({
          ...row,
          resolved_class_id: this.classContext!.classId,
          resolved_academic_year_id: this.classContext!.academicYearId,
          messages: [
            ...row.messages.filter((message) => !message.includes('Student can still be created without enrollment and assigned later from the detail page.')),
            `Enrollment target forced from current class context: ${this.classContext!.className || 'Selected class'}${this.classContext!.academicYearName ? ` · ${this.classContext!.academicYearName}` : ''}.`,
          ],
          level: row.level === 'warning' ? 'valid' : row.level,
        }));
      }
      this.previewRows = previewRows;
      this.importResult = null;
      if (!this.previewRows.length) {
        await this.presentToast('No rows were detected.', 'warning');
      }
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Failed to preview import.', 'danger');
    } finally {
      this.isBusy = false;
    }
  }

  async executeImport(): Promise<void> {
    if (!this.validPreviewCount) {
      await this.presentToast('There are no valid rows to import.', 'warning');
      return;
    }

    const proceed = await this.confirmBulkImportWhenQuotaReached();
    if (!proceed) return;

    this.isImporting = true;
    try {
      this.importResult = await this.processor.executeImport(this.previewRows);
      await this.refreshDeliveryStatus();
      await this.presentToast('Student import completed. Students and parents were created. Invite emails were sent only when the provider allowed it; any remaining ones stay queued for retry.', 'success');
      if (this.classContext?.returnToClass) {
        await this.router.navigate(['/establishment-admin/classes', this.classContext.classId], {
          queryParams: { segment: 'students' },
        });
      }
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Student import failed.', 'danger');
    } finally {
      this.isImporting = false;
    }
  }

  async saveSingle(): Promise<void> {
    const proceed = await this.confirmSingleCreateWhenQuotaReached();
    if (!proceed) return;

    this.isBusy = true;
    try {
      const parents = [
        this.single.father_full_name || this.single.father_email || this.single.father_phone || this.single.father_whatsapp_number
          ? {
              full_name: this.single.father_full_name || null,
              email: this.single.father_email || null,
              phone: this.single.father_phone || null,
              whatsapp_number: this.single.father_whatsapp_number || null,
              occupation: null,
              relationship_type: 'parent' as const,
              send_invite: !!this.single.father_send_invite,
              role_label: 'father' as const,
            }
          : null,
        this.single.mother_full_name || this.single.mother_email || this.single.mother_phone || this.single.mother_whatsapp_number
          ? {
              full_name: this.single.mother_full_name || null,
              email: this.single.mother_email || null,
              phone: this.single.mother_phone || null,
              whatsapp_number: this.single.mother_whatsapp_number || null,
              occupation: null,
              relationship_type: 'parent' as const,
              send_invite: !!this.single.mother_send_invite,
              role_label: 'mother' as const,
            }
          : null,
      ].filter((item) => !!item);

      const result = await this.processor.createSingle({
        student: {
          full_name: this.single.full_name,
          first_name: this.single.first_name || null,
          last_name: this.single.last_name || null,
          email: this.single.email || null,
          phone: this.single.phone || null,
          whatsapp_number: this.single.whatsapp_number || null,
          preferred_contact_channel: this.single.preferred_contact_channel as any,
          sex: this.single.sex || null,
          date_of_birth: this.single.date_of_birth || null,
          place_of_birth: this.single.place_of_birth || null,
          education_subsystem: (this.single.education_subsystem || null) as any,
          admission_date: this.single.admission_date || null,
          is_repeater: this.single.is_repeater,
          notes: this.single.notes || null,
          matricule: null,
        },
        enrollment: this.classContext
          ? {
              class_id: this.classContext.classId,
              academic_year_id: this.classContext.academicYearId,
              enrollment_number: this.single.enrollment_number || null,
              enrollment_date: this.single.enrollment_date || null,
              status: 'active',
            }
          : null,
        parents: parents as any,
        send_student_invite: this.single.send_student_invite,
      });

      await this.refreshDeliveryStatus();
      const inviteSummary = result.inviteDeliverySummary;
      const inviteMessage = inviteSummary.totalRequested > 0
        ? [
            inviteSummary.totalSentNow > 0
              ? `${inviteSummary.totalSentNow} invite email(s) were delivered now`
              : 'No invite email could be delivered immediately',
            inviteSummary.totalQueued > 0
              ? `${inviteSummary.totalQueued} invite email(s) remain queued for automatic retry`
              : 'no invite email remains queued',
            inviteSummary.parentRequested > 0
              ? `(students sent now: ${inviteSummary.studentSentNow}/${inviteSummary.studentRequested}, parents sent now: ${inviteSummary.parentSentNow}/${inviteSummary.parentRequested})`
              : `(student sent now: ${inviteSummary.studentSentNow}/${inviteSummary.studentRequested})`,
          ].join('. ')
        : 'No invite email was requested for this student.';
      await this.presentToast(
        this.classContext
          ? `Student created, enrolled in ${this.classContext.className || 'the class'}. ${inviteMessage}. (${Math.round((result.deliveryGapMs ?? 4000) / 1000)} seconds between 2 deliveries when sending is available).`
          : `Student created. ${inviteMessage}. (${Math.round((result.deliveryGapMs ?? 4000) / 1000)} seconds between 2 deliveries when sending is available).`,
        'success',
      );

      if (this.classContext?.returnToClass) {
        await this.router.navigate(['/establishment-admin/classes', this.classContext.classId], {
          queryParams: { segment: 'students' },
        });
        return;
      }

      await this.router.navigate(['/establishment-admin/students', result.student.id]);
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Failed to create student.', 'danger');
    } finally {
      this.isBusy = false;
    }
  }


  private normalizeEmail(value: unknown): string | null {
    const cleaned = String(value ?? '').trim().toLowerCase();
    if (!cleaned) return null;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned) ? cleaned : null;
  }

  private uniqueEmails(values: Array<string | null | undefined>): string[] {
    return [...new Set(values.map((value) => this.normalizeEmail(value)).filter((value): value is string => !!value))];
  }

  private collectSingleInviteEmails(): InviteEmailBucket {
    return {
      studentEmails: this.single.send_student_invite ? this.uniqueEmails([this.single.email]) : [],
      parentEmails: this.uniqueEmails([
        this.single.father_send_invite ? this.single.father_email : null,
        this.single.mother_send_invite ? this.single.mother_email : null,
      ]),
    };
  }

  private collectBulkInviteEmails(rows: StudentImportPreviewRow[]): InviteEmailBucket {
    const studentEmails: string[] = [];
    const parentEmails: string[] = [];

    rows.forEach((row) => {
      if (row.draft.send_student_invite) {
        studentEmails.push(row.draft.email ?? '');
      }
      row.draft.parents.forEach((parent) => {
        if (parent.send_invite) {
          parentEmails.push(parent.email ?? '');
        }
      });
    });

    return {
      studentEmails: this.uniqueEmails(studentEmails),
      parentEmails: this.uniqueEmails(parentEmails),
    };
  }


  deliveryInterpretation(status: InviteDeliveryStatusView | null): string {
    if (!status) return '';
    if (status.interpretation) return status.interpretation;
    const rateLimitedRows = (status.recentFailures ?? []).filter((item) => this.isRateLimited(item.lastError));
    const nextAttempt = this.findEarliestRetryAt(status);
    if (rateLimitedRows.length) {
      return nextAttempt
        ? `${status.counts.queued} invite email(s) are queued because the provider quota or rate limit was reached. Automatic retry is active and should resume after ${nextAttempt}.`
        : `${status.counts.queued} invite email(s) are queued because the provider quota or rate limit was reached. Automatic retry is active and will resume when the provider allows new sends again.`;
    }
    return `Sent: ${status.counts.sent}, queued: ${status.counts.queued}, processing: ${status.counts.processing}.`;
  }

  isRateLimited(message: string | null | undefined): boolean {
    const value = String(message ?? '').toLowerCase();
    return ['too many requests', 'daily email sending quota', 'quota', 'rate limit', '429', 'limit reached', 'exceeded']
      .some((pattern) => value.includes(pattern));
  }

  deliveryAvailabilityText(): string {
    const status = this.deliveryStatus;
    if (!status) return '';
    const nextAttempt = this.findEarliestRetryAt(status);
    if (nextAttempt) return `Automatic retry is active and should resume after ${nextAttempt}.`;
    if ((status.recentFailures ?? []).some((item) => this.isRateLimited(item.lastError))) {
      return 'Automatic retry is active and will resume once the provider quota resets.';
    }
    return 'Automatic retry is active. No quota delay is currently blocking queued email sends.';
  }

  private findEarliestRetryAt(status: InviteDeliveryStatusView | null): string | null {
    if (!status) return null;
    const nextAttemptValues = (status.recentFailures ?? [])
      .filter((item) => this.isRateLimited(item.lastError) && !!item.nextAttemptAt)
      .map((item) => item.nextAttemptAt as string)
      .sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
    return nextAttemptValues[0] ?? null;
  }

  private async confirmSingleCreateWhenQuotaReached(): Promise<boolean> {
    const assessment = await this.processor.assessInviteQuotaRisk({
      studentEmailCount: this.singleInviteEmails.studentEmails.length,
      parentEmailCount: this.singleInviteEmails.parentEmails.length,
      establishmentId: localStorage.getItem('rc_establishment_id') ?? undefined,
      classId: this.classContext?.classId ?? null,
    });

    if (!assessment.quotaLikelyReached) return true;

    const actionText = this.classContext
      ? 'create and enroll the student and create parent records now'
      : 'create the student and create parent records now';

    const alert = await this.alertController.create({
      header: 'Email quota reached',
      subHeader: 'Continue creation anyway?',
      message: [
        assessment.interpretation ?? 'The email provider quota appears to be reached.',
        `This action is about to notify up to ${assessment.estimatedStudentInviteCount} student email(s) and ${assessment.estimatedParentInviteCount} parent email(s) (${assessment.estimatedEmailCount} total email(s)).`,
        `Choose “Continue creation” to ${actionText}. Invite emails will remain queued and can be retried later.`,
        'Choose “Cancel” to stop without creating anything.',
        assessment.availabilityText ?? '',
      ].filter(Boolean).join(' '),
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        { text: 'Continue creation', role: 'confirm' },
      ],
    });

    await alert.present();
    const result = await alert.onDidDismiss();
    return result.role === 'confirm';
  }

  private async confirmBulkImportWhenQuotaReached(): Promise<boolean> {
    const assessment = await this.processor.assessBulkImportQuotaRisk(
      this.previewRows.filter((row) => row.level !== 'error'),
      localStorage.getItem('rc_establishment_id') ?? undefined,
      this.classContext?.classId ?? null,
    );

    if (!assessment.quotaLikelyReached) return true;

    const actionText = this.classContext
      ? 'create and enroll students and create parents now'
      : 'create students and create parents now';

    const alert = await this.alertController.create({
      header: 'Email quota reached',
      subHeader: 'Continue import anyway?',
      message: [
        assessment.interpretation ?? 'The email provider quota appears to be reached.',
        `This import is about to create ${this.validPreviewCount} valid student record(s), with up to ${assessment.estimatedStudentInviteCount} student invite email(s) and ${assessment.estimatedParentInviteCount} parent invite email(s) (${assessment.estimatedEmailCount} total email(s)).`,
        `Choose “Continue creation” to ${actionText}. Invite emails will stay queued and can be retried later.`,
        'Choose “Cancel” to stop without creating anything.',
        assessment.availabilityText ?? '',
      ].filter(Boolean).join(' '),
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        { text: 'Continue creation', role: 'confirm' },
      ],
    });

    await alert.present();
    const result = await alert.onDidDismiss();
    return result.role === 'confirm';
  }

  async refreshDeliveryStatus(): Promise<void> {

    this.deliveryStatusLoading = true;
    this.deliveryStatusError = '';
    try {
      const establishmentId = localStorage.getItem('rc_establishment_id') ?? undefined;
      this.deliveryStatus = await this.processor.getInviteQueueStatus(establishmentId, this.classContext?.classId ?? null);
    } catch (error: any) {
      this.deliveryStatusError = error?.message ?? 'Unable to load invite delivery status.';
    } finally {
      this.deliveryStatusLoading = false;
    }
  }

  async presentToast(message: string, color: 'success' | 'warning' | 'danger' | 'primary'): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 2800,
      color,
      position: 'top',
    });
    await toast.present();
  }


  hasWhatsappOption(item: any): boolean {
    const phone = item?.whatsappNumber || item?.whatsapp_number || item?.phone || item?.phoneNumber;
    return !!phone && String(phone).trim().length > 0;
  }

  openWhatsappLink(item: any): void {
    const rawPhone = item?.whatsappNumber || item?.whatsapp_number || item?.phone || item?.phoneNumber || '';
    const inviteCode = item?.inviteCode || item?.invite_code || item?.code || '';
    const fullName = item?.fullName || item?.full_name || item?.name || 'Hello';
    const phone = String(rawPhone).replace(/[^\d]/g, '');
    if (!phone) {
      return;
    }

    const message = inviteCode
      ? `Hello ${fullName}, your registration code is: ${inviteCode}`
      : `Hello ${fullName}`;
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;

    if (typeof window !== 'undefined') {
      window.open(url, '_blank', 'noopener');
    }
  }

  async copyInviteCode(item: any): Promise<void> {
    const inviteCode = item?.inviteCode || item?.invite_code || item?.code || '';
    if (!inviteCode) {
      return;
    }

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(String(inviteCode));
        return;
      }
    } catch {}

    try {
      const textarea = document.createElement('textarea');
      textarea.value = String(inviteCode);
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    } catch {}
  }

}
