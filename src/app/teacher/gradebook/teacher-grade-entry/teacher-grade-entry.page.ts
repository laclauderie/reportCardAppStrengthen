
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
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonNote,
  IonTextarea,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular/standalone';
import { ActivatedRoute, Router } from '@angular/router';
import { addIcons } from 'ionicons';
import { arrowBackOutline, checkmarkDoneOutline, cloudUploadOutline, saveOutline } from 'ionicons/icons';
import { BulkAcademicOpsService, BulkGradeRow } from '../../../services/bulk-academic-ops.service';
import {
  TeacherAssessment,
  TeacherAssessmentScoreRow,
  TeacherPortalService,
} from '../../../services/teacher-portal.service';

@Component({
  selector: 'app-teacher-grade-entry',
  templateUrl: './teacher-grade-entry.page.html',
  styleUrls: ['./teacher-grade-entry.page.scss'],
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
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonItem,
    IonLabel,
    IonNote,
    IonTextarea,
    IonTitle,
    IonToolbar,
  ],
})
export class TeacherGradeEntryPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly bulkOps = inject(BulkAcademicOpsService);
  private readonly teacherPortal = inject(TeacherPortalService);
  private readonly toastController = inject(ToastController);

  assessmentId = '';
  assessment: TeacherAssessment | null = null;
  rawRows = '';
  parsedRows: BulkGradeRow[] = [];
  scoreRows: TeacherAssessmentScoreRow[] = [];
  loading = false;
  saving = false;

  constructor() {
    addIcons({
      arrowBackOutline,
      checkmarkDoneOutline,
      cloudUploadOutline,
      saveOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    this.assessmentId = String(
      this.route.snapshot.paramMap.get('assessmentId') ??
      this.route.snapshot.queryParamMap.get('assessmentId') ??
      ''
    ).trim();
    await this.loadSheet();
  }

  async loadSheet(): Promise<void> {
    if (!this.assessmentId) return;

    this.loading = true;
    try {
      const sheet = await this.teacherPortal.getAssessmentScoreSheet(this.assessmentId);
      this.assessment = sheet.assessment;
      this.scoreRows = sheet.rows;
    } catch (error) {
      await this.presentToast(
        String((error as { message?: string } | null)?.message ?? 'Unable to load the assessment score sheet.'),
        'danger'
      );
    } finally {
      this.loading = false;
    }
  }

  goBack(): void {
    void this.router.navigate(['/teacher/gradebook'], {
      queryParams: {
        classId: this.assessment?.classId ?? null,
        subjectId: this.assessment?.subjectId ?? null,
      },
    });
  }

  previewRows(): void {
    this.parsedRows = this.bulkOps.parseDelimitedGradeRows(this.rawRows);
  }

  async saveVisibleSheet(): Promise<void> {
    if (!this.assessmentId) {
      await this.presentToast('Missing assessment id.', 'danger');
      return;
    }

    this.saving = true;
    try {
      const count = await this.teacherPortal.saveAssessmentScoreSheet(this.assessmentId, this.scoreRows);
      await this.presentToast(`${count} grade row(s) saved.`, 'success');
      await this.loadSheet();
    } catch (error) {
      await this.presentToast(
        String((error as { message?: string } | null)?.message ?? 'Unable to save grades.'),
        'danger'
      );
    } finally {
      this.saving = false;
    }
  }

  async submitBulkGrades(): Promise<void> {
    if (!this.assessmentId) {
      await this.presentToast('Missing assessment id.', 'danger');
      return;
    }

    this.previewRows();

    if (!this.parsedRows.length) {
      await this.presentToast('No valid grade rows found.', 'warning');
      return;
    }

    this.saving = true;
    try {
      const count = await this.bulkOps.bulkSaveAssessmentScores(this.assessmentId, this.parsedRows);
      await this.presentToast(`${count} grade row(s) saved.`, 'success');
      this.rawRows = '';
      this.parsedRows = [];
      await this.loadSheet();
    } catch (error) {
      await this.presentToast(
        String((error as { message?: string } | null)?.message ?? 'Unable to save grades.'),
        'danger'
      );
    } finally {
      this.saving = false;
    }
  }

  async pasteSample(): Promise<void> {
    this.rawRows = [
      'ENROLLMENT_UUID_1\t14.5\tfalse\tfalse\tGood progress',
      'ENROLLMENT_UUID_2\t18\tfalse\tfalse\tExcellent',
      'ENROLLMENT_UUID_3\t\ttrue\tfalse\tAbsent',
    ].join('\n');
    this.previewRows();
  }

  onAbsenceToggle(row: TeacherAssessmentScoreRow): void {
    if (row.isAbsent) {
      row.score = null;
    }
  }

  trackByEnrollment(_: number, row: TeacherAssessmentScoreRow): string {
    return row.studentEnrollmentId;
  }

  private async presentToast(
    message: string,
    color: 'danger' | 'success' | 'warning'
  ): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 2600,
      color,
      position: 'top',
    });
    await toast.present();
  }
}
