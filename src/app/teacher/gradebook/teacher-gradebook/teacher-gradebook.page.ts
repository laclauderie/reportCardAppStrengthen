
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardSubtitle,
  IonCardTitle,
  IonChip,
  IonContent,
  IonHeader,
  IonIcon,
  IonGrid,
  IonRow,
  IonCol,
  IonItem,
  IonLabel,
  IonList,
  IonMenuButton,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular/standalone';
import { ActivatedRoute, Router } from '@angular/router';
import {
  TeacherPortalContext,
  TeacherPortalService,
  TeacherAssessment,
  TeacherAssessmentScoreRow,
  TeacherClassLink,
} from '../../../services/teacher-portal.service';

@Component({
  selector: 'app-teacher-gradebook',
  templateUrl: './teacher-gradebook.page.html',
  styleUrls: ['./teacher-gradebook.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonButton,
    IonButtons,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardSubtitle,
    IonCardTitle,
    IonChip,
    IonContent,
    IonHeader,
    IonIcon,
    IonGrid,
    IonRow,
    IonCol,
    IonItem,
    IonLabel,
    IonList,
    IonMenuButton,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
})
export class TeacherGradebookPage implements OnInit {
  private readonly teacherPortal = inject(TeacherPortalService);
  private readonly toastController = inject(ToastController);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  loading = false;
  previewLoading = false;
  context: TeacherPortalContext | null = null;
  classLinks: TeacherClassLink[] = [];
  assessments: TeacherAssessment[] = [];
  selectedAssessment: TeacherAssessment | null = null;
  scorePreview: TeacherAssessmentScoreRow[] = [];
  selectedClassId = '';
  selectedSubjectId = '';

  async ngOnInit(): Promise<void> {
    this.selectedClassId = String(this.route.snapshot.queryParamMap.get('classId') ?? '').trim();
    this.selectedSubjectId = String(this.route.snapshot.queryParamMap.get('subjectId') ?? '').trim();
    await this.loadData();
  }

  async loadData(): Promise<void> {
    this.loading = true;
    try {
      this.context = await this.teacherPortal.resolveContext();
      this.classLinks = await this.teacherPortal.listClasses(this.context.establishmentId, this.context.academicYearId);

      if (!this.selectedClassId && this.classLinks.length) {
        this.selectedClassId = this.classLinks[0].classId;
      }
      if (!this.selectedSubjectId) {
        this.selectedSubjectId = this.subjectOptions[0]?.subjectId ?? '';
      }

      await this.refreshAssessments();
    } catch (error) {
      console.error('[TeacherGradebookPage] loadData failed', error);
      await this.presentToast(this.getMessage(error, 'Unable to load gradebook.'), 'danger');
    } finally {
      this.loading = false;
    }
  }

  get classOptions(): Array<{ classId: string; className: string }> {
    const seen = new Set<string>();
    return this.classLinks
      .filter((item) => {
        if (seen.has(item.classId)) return false;
        seen.add(item.classId);
        return true;
      })
      .map((item) => ({ classId: item.classId, className: item.className }));
  }

  get subjectOptions(): TeacherClassLink[] {
    return this.classLinks.filter((item) => !this.selectedClassId || item.classId === this.selectedClassId);
  }

  get canOpenEntry(): boolean {
    return Boolean(this.selectedAssessment);
  }

  async onSelectionChange(): Promise<void> {
    if (!this.subjectOptions.some((item) => item.subjectId === this.selectedSubjectId)) {
      this.selectedSubjectId = this.subjectOptions[0]?.subjectId ?? '';
    }
    await this.refreshAssessments();
  }

  async refreshAssessments(): Promise<void> {
    if (!this.context) return;

    this.assessments = await this.teacherPortal.listAssessments({
      establishmentId: this.context.establishmentId,
      academicYearId: this.context.academicYearId,
      classId: this.selectedClassId || null,
      subjectId: this.selectedSubjectId || null,
    });

    this.selectedAssessment = this.assessments[0] ?? null;
    await this.loadAssessmentPreview();
  }

  async selectAssessment(assessment: TeacherAssessment): Promise<void> {
    this.selectedAssessment = assessment;
    await this.loadAssessmentPreview();
  }

  async loadAssessmentPreview(): Promise<void> {
    this.scorePreview = [];
    if (!this.selectedAssessment || !this.context) return;

    this.previewLoading = true;
    try {
      const sheet = await this.teacherPortal.getAssessmentScoreSheet(
        this.selectedAssessment.assessmentId,
        this.context.establishmentId,
      );
      this.scorePreview = sheet.rows;
    } catch (error) {
      await this.presentToast(this.getMessage(error, 'Unable to load assessment scores.'), 'danger');
    } finally {
      this.previewLoading = false;
    }
  }

  openEntry(): void {
    if (!this.selectedAssessment) return;
    void this.router.navigate(['/teacher/grade-entry'], {
      queryParams: {
        assessmentId: this.selectedAssessment.assessmentId,
        classId: this.selectedAssessment.classId,
        subjectId: this.selectedAssessment.subjectId,
      },
    });
  }

  publishedTone(assessment: TeacherAssessment): 'success' | 'warning' {
    return assessment.isPublished ? 'success' : 'warning';
  }

  scoreFilledCount(): number {
    return this.scorePreview.filter((row) => row.score !== null || row.isAbsent || row.teacherComment).length;
  }

  private getMessage(error: unknown, fallback: string): string {
    return typeof error === 'object' && error && 'message' in error
      ? String((error as { message?: unknown }).message ?? fallback)
      : fallback;
  }

  private async presentToast(message: string, color: 'danger' | 'success'): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 2600,
      color,
      position: 'top',
    });
    await toast.present();
  }
}
