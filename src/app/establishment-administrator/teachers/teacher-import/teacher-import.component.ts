import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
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
  IonCardSubtitle,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonIcon,
  IonNote,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ToastController,
  AlertController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  cloudDownloadOutline,
  cloudUploadOutline,
  documentTextOutline,
  playOutline,
  refreshOutline,
} from 'ionicons/icons';
import { TeacherImportExecution, TeacherImportPreviewRow, TeacherImportRow, TeacherRow } from '../../../config/teachers.types';
import { TeacherInviteAvailabilityAssessment, TeachersService } from '../../../services/teachers.service';

@Component({
  selector: 'app-teacher-import',
  templateUrl: './teacher-import.component.html',
  styleUrls: ['./teacher-import.component.scss'],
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
    IonCardSubtitle,
    IonCardTitle,
    IonContent,
    IonHeader,
    IonIcon,
    IonNote,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
})
export class TeacherImportComponent {
  private readonly teachersService = inject(TeachersService);
  private readonly router = inject(Router);
  private readonly toastController = inject(ToastController);
  private readonly alertController = inject(AlertController);

  existingTeachers: TeacherRow[] = [];
  parsedRows: TeacherImportRow[] = [];
  previewRows: TeacherImportPreviewRow[] = [];
  importResult: TeacherImportExecution | null = null;
  inviteAssessment: TeacherInviteAvailabilityAssessment | null = null;
  fileName = '';
  fileError = '';
  isLoading = false;
  isImporting = false;

  constructor() {
    addIcons({
      arrowBackOutline,
      cloudDownloadOutline,
      cloudUploadOutline,
      documentTextOutline,
      playOutline,
      refreshOutline,
    });
  }

  async ionViewWillEnter(): Promise<void> {
    await this.loadExistingTeachers();
  }

  async ngOnInit(): Promise<void> {
    await this.loadExistingTeachers();
  }

  get validCount(): number {
    return this.previewRows.filter((row) => row.is_valid).length;
  }

  get invalidCount(): number {
    return this.previewRows.filter((row) => !row.is_valid).length;
  }

  get inviteEmailCount(): number {
    return this.previewRows.filter((row) => row.is_valid && row.send_invite && !!row.normalized_email).length;
  }

  async loadExistingTeachers(): Promise<void> {
    this.isLoading = true;
    try {
      this.existingTeachers = await this.teachersService.list();
    } catch (error: any) {
      await this.showToast(error?.message ?? 'Failed to load existing teachers.', 'danger');
    } finally {
      this.isLoading = false;
    }
  }

  downloadTemplate(): void {
    this.teachersService.downloadImportTemplateCsv();
  }

  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!file) return;

    this.fileName = file.name;
    this.fileError = '';
    this.importResult = null;

    try {
      this.parsedRows = await this.teachersService.parseSpreadsheetFile(file);
      this.previewRows = this.teachersService.validateImportRows(this.parsedRows, this.existingTeachers);

      if (!this.previewRows.length) {
        this.fileError = 'No import rows were detected in the uploaded file.';
        await this.showToast(this.fileError, 'warning');
      }
      await this.refreshInviteAssessment();
    } catch (error: any) {
      this.previewRows = [];
      this.inviteAssessment = null;
      this.fileError = error?.message ?? 'Failed to read the uploaded file.';
      await this.showToast(this.fileError, 'danger');
    } finally {
      if (input) input.value = '';
    }
  }

  async executeImport(): Promise<void> {
    if (!this.previewRows.some((row) => row.is_valid)) {
      await this.showToast('There are no valid rows to import.', 'warning');
      return;
    }

    const inviteMode = await this.resolveInviteModeBeforeImport();
    if (inviteMode === 'cancel') {
      return;
    }

    this.isImporting = true;
    try {
      this.importResult = await this.teachersService.importTeachers(this.previewRows, {
        sendEmails: inviteMode === 'send',
      });
      await this.loadExistingTeachers();
      this.previewRows = this.teachersService.validateImportRows(this.parsedRows, this.existingTeachers);
      await this.refreshInviteAssessment();
      const queuedInviteCount = (this.importResult?.rows ?? []).filter((item) => item.invite_id && !item.invite_sent).length;
      const message = inviteMode === 'send'
        ? queuedInviteCount > 0
          ? `Teacher import finished. ${queuedInviteCount} invite email(s) were queued for automatic retry.`
          : 'Teacher import finished. Invite emails were delivered immediately when available.'
        : 'Teachers were created. Invite emails were intentionally deferred and can be sent later from the queue.';
      await this.showToast(message, 'success');
    } catch (error: any) {
      await this.showToast(error?.message ?? 'Teacher import failed.', 'danger');
    } finally {
      this.isImporting = false;
    }
  }

  reset(): void {
    this.fileName = '';
    this.fileError = '';
    this.parsedRows = [];
    this.previewRows = [];
    this.importResult = null;
    this.inviteAssessment = null;
  }

  back(): void {
    void this.router.navigate(['/establishment-admin/teachers']);
  }


  planningGuide(level: string | null | undefined, subsystem: string | null | undefined): string {
    const estimate = this.teachersService.estimateTeachersNeededForClass({
      studyLevel: level,
      educationSubsystem: subsystem,
    });

    return `${estimate.recommendedTeachers} recommended teacher(s), based on ${estimate.weeklyHours}h/week and a maximum teacher load of ${estimate.maxTeacherHoursWeek}h/week.`;
  }

  async refreshInviteAssessment(): Promise<void> {
    try {
      this.inviteAssessment = await this.teachersService.assessTeacherInviteAvailability({
        emailsRequested: this.inviteEmailCount,
      });
    } catch {
      this.inviteAssessment = null;
    }
  }

  async resolveInviteModeBeforeImport(): Promise<'send' | 'pending' | 'cancel'> {
    await this.refreshInviteAssessment();
    const assessment = this.inviteAssessment;

    if (!assessment || this.inviteEmailCount <= 0) {
      return 'send';
    }

    if (assessment.canProbablySendNow && !assessment.likelyQuotaBlocked) {
      return 'send';
    }

    const nextWindow = assessment.nextPossibleSendAt
      ? `\n\nEstimated next sending window: ${assessment.nextPossibleSendAt}`
      : '';

    let selectedAction: 'send' | 'pending' | 'cancel' = 'cancel';

    const alert = await this.alertController.create({
      header: 'Email sending warning',
      message:
        `${assessment.availabilityMessage}\n\n` +
        `Teachers can still be created now. Invite emails can be sent later when email becomes available again.` +
        nextWindow,
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel',
          handler: () => {
            selectedAction = 'cancel';
          },
        },
        {
          text: 'Create now, send later',
          role: 'destructive',
          handler: () => {
            selectedAction = 'pending';
          },
        },
        {
          text: 'Try sending now',
          handler: () => {
            selectedAction = 'send';
          },
        },
      ],
    });

    await alert.present();
    await alert.onDidDismiss();
    return selectedAction;
  }


  private async showToast(message: string, color: 'success' | 'warning' | 'danger'): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 2600,
      color,
      position: 'top',
    });
    await toast.present();
  }

  
}
