import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import {
  IonBadge,
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  createOutline,
  linkOutline,
  refreshOutline,
} from 'ionicons/icons';
import { GradesSubjectsService, GradeSubjectCoverageRow } from '../../../../services/grades-subjects.service';

@Component({
  selector: 'app-grades-subjects-detail',
  templateUrl: './detail.page.html',
  styleUrls: ['./detail.page.scss'],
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
    IonContent,
    IonHeader,
    IonIcon,
    IonItem,
    IonLabel,
    IonList,
    IonNote,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
})
export class DetailPage {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly gradesSubjectsService = inject(GradesSubjectsService);
  private readonly toastController = inject(ToastController);

  loading = false;
  errorMessage = '';
  row: GradeSubjectCoverageRow | null = null;

  constructor() {
    addIcons({
      arrowBackOutline,
      createOutline,
      linkOutline,
      refreshOutline,
    });
  }

  get id(): string {
    return String(this.route.snapshot.paramMap.get('id') ?? '').trim();
  }

  ionViewWillEnter(): void {
    void this.load();
  }

  async load(): Promise<void> {
    if (!this.id) {
      this.errorMessage = 'Missing grade level id.';
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    try {
      this.row = await this.gradesSubjectsService.getCoverageByGradeLevelId(this.id);
      if (!this.row) {
        this.errorMessage = 'Grade level not found.';
      }
    } catch (error) {
      this.row = null;
      this.errorMessage = this.readErrorMessage(error, 'Unable to load grade-level subject details.');
      const toast = await this.toastController.create({
        message: this.errorMessage,
        color: 'danger',
        duration: 3200,
      });
      await toast.present();
    } finally {
      this.loading = false;
    }
  }

  goBack(): void {
    void this.router.navigate(['/establishment-admin/grades-subjects']);
  }

  openAssignmentWorkspace(): void {
    if (!this.row) return;
    void this.router.navigate(['/establishment-admin/grade-levels', this.row.gradeLevel.id, 'subjects']);
  }

  coverageColor(): 'danger' | 'warning' | 'success' {
    switch (this.row?.coverageStatus) {
      case 'empty':
        return 'danger';
      case 'partial':
        return 'warning';
      default:
        return 'success';
    }
  }

  coverageLabel(): string {
    switch (this.row?.coverageStatus) {
      case 'empty':
        return 'No subject assigned';
      case 'partial':
        return 'Needs review';
      default:
        return 'Ready';
    }
  }

  private readErrorMessage(error: unknown, fallback: string): string {
    return String((error as { message?: string } | null)?.message ?? fallback);
  }
}
