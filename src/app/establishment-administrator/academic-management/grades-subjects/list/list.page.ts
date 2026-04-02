import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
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
  IonRefresher,
  IonRefresherContent,
  IonSearchbar,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  chevronForwardOutline,
  layersOutline,
  refreshOutline,
  schoolOutline,
} from 'ionicons/icons';
import { GradesSubjectsService, GradeSubjectCoverageRow } from '../../../../services/grades-subjects.service';

@Component({
  selector: 'app-grades-subjects-list',
  templateUrl: './list.page.html',
  styleUrls: ['./list.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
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
    IonRefresher,
    IonRefresherContent,
    IonSearchbar,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
})
export class ListPage {
  private readonly router = inject(Router);
  private readonly gradesSubjectsService = inject(GradesSubjectsService);
  private readonly toastController = inject(ToastController);

  loading = false;
  errorMessage = '';
  searchTerm = '';
  rows: GradeSubjectCoverageRow[] = [];

  constructor() {
    addIcons({
      arrowBackOutline,
      chevronForwardOutline,
      layersOutline,
      refreshOutline,
      schoolOutline,
    });
  }

  ionViewWillEnter(): void {
    void this.load();
  }

  get filteredRows(): GradeSubjectCoverageRow[] {
    const q = this.searchTerm.trim().toLowerCase();
    if (!q) return this.rows;

    return this.rows.filter((row) => {
      const text = [
        row.gradeLevel.name,
        row.gradeLevel.code ?? '',
        row.gradeLevel.education_subsystem,
        row.gradeLevel.study_level,
        ...row.assignedSubjects.map((subject) => `${subject.name} ${subject.code ?? ''}`),
      ]
        .join(' ')
        .toLowerCase();

      return text.includes(q);
    });
  }

  get stats() {
    return {
      total: this.rows.length,
      empty: this.rows.filter((row) => row.coverageStatus === 'empty').length,
      partial: this.rows.filter((row) => row.coverageStatus === 'partial').length,
      ready: this.rows.filter((row) => row.coverageStatus === 'ready').length,
    };
  }

  async load(event?: CustomEvent): Promise<void> {
    this.loading = true;
    this.errorMessage = '';

    try {
      this.rows = await this.gradesSubjectsService.listCoverage();
    } catch (error) {
      this.rows = [];
      this.errorMessage = this.readErrorMessage(error, 'Unable to load grades and subjects coverage.');
      const toast = await this.toastController.create({
        message: this.errorMessage,
        color: 'danger',
        duration: 3200,
      });
      await toast.present();
    } finally {
      this.loading = false;
      event?.detail?.complete?.();
    }
  }

  goBack(): void {
    void this.router.navigate(['/establishment-admin/dashboard']);
  }

  openWorkspace(): void {
    void this.router.navigate(['/establishment-admin/academic-management']);
  }

  openDetail(row: GradeSubjectCoverageRow): void {
    void this.router.navigate(['/establishment-admin/grades-subjects', row.gradeLevel.id]);
  }

  coverageLabel(row: GradeSubjectCoverageRow): string {
    switch (row.coverageStatus) {
      case 'empty':
        return 'No subject assigned';
      case 'partial':
        return 'Needs review';
      default:
        return 'Ready';
    }
  }

  coverageColor(row: GradeSubjectCoverageRow): 'danger' | 'warning' | 'success' {
    switch (row.coverageStatus) {
      case 'empty':
        return 'danger';
      case 'partial':
        return 'warning';
      default:
        return 'success';
    }
  }

  trackByGradeLevelId(_: number, row: GradeSubjectCoverageRow): string {
    return row.gradeLevel.id;
  }

  private readErrorMessage(error: unknown, fallback: string): string {
    return String((error as { message?: string } | null)?.message ?? fallback);
  }
}
