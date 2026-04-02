import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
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
  IonList,
  IonNote,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular/standalone';
import { ActivatedRoute, Router } from '@angular/router';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  arrowBackOutline,
  bookOutline,
  calendarOutline,
  layersOutline,
  linkOutline,
  searchOutline,
  trashOutline,
} from 'ionicons/icons';
import { GradeLevelsService } from '../../../services/grade-levels.service';
import { GradeLevelSubjectsService } from '../../../services/grade-level-subjects.service';
import { AcademicYearService } from '../../../services/academic-year.service';
import { AcademicPeriodService } from '../../../services/academic-period.service';
import { SetupContextService } from '../../../services/setup-context.service';
import { GradeLevelRow } from '../../../config/grade-level.types';
import { SubjectRow } from '../../../config/subject.types';
import { AcademicYearRow } from '../../../config/academic-year.types';
import { AcademicPeriodRow } from '../../../config/academic-period.types';
import { GRADE_LEVEL_STUDY_LEVEL_OPTIONS_BY_SUBSYSTEM } from '../../../config/grade-level.constant';

@Component({
  selector: 'app-grade-level-subject-assignment',
  standalone: true,
  templateUrl: './grade-level-subject-assignment.page.html',
  styleUrls: ['./grade-level-subject-assignment.page.scss'],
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
    IonList,
    IonNote,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
})
export class GradeLevelSubjectAssignmentPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly gradeLevelsService = inject(GradeLevelsService);
  private readonly assignmentsService = inject(GradeLevelSubjectsService);
  private readonly academicYearService = inject(AcademicYearService);
  private readonly academicPeriodService = inject(AcademicPeriodService);
  private readonly setupContext = inject(SetupContextService);
  private readonly toastController = inject(ToastController);

  readonly gradeLevel = signal<GradeLevelRow | null>(null);
  readonly assignedSubjects = signal<SubjectRow[]>([]);
  readonly availableSubjects = signal<SubjectRow[]>([]);
  readonly loading = signal<boolean>(true);
  readonly saving = signal<boolean>(false);
  readonly errorMessage = signal<string>('');

  currentAcademicYear: AcademicYearRow | null = null;
  currentAcademicPeriod: AcademicPeriodRow | null = null;
  contextSource: 'setup-wizard' | 'current-year' | 'none' = 'none';

  searchTerm = '';
  selectedSubjectIds = new Set<string>();

  get id(): string {
    return String(this.route.snapshot.paramMap.get('id') ?? '').trim();
  }

  constructor() {
    addIcons({
      alertCircleOutline,
      arrowBackOutline,
      bookOutline,
      calendarOutline,
      layersOutline,
      linkOutline,
      searchOutline,
      trashOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async ionViewWillEnter(): Promise<void> {
    await this.load();
  }

  filteredAvailableSubjects(): SubjectRow[] {
    const q = this.searchTerm.trim().toLowerCase();
    return this.availableSubjects().filter((row) => {
      if (!q) return true;
      return [row.name, row.code ?? '', row.subject_group ?? ''].join(' ').toLowerCase().includes(q);
    });
  }

  studyLevelLabel(): string {
    const grade = this.gradeLevel();
    if (!grade) return '';
    const option = (GRADE_LEVEL_STUDY_LEVEL_OPTIONS_BY_SUBSYSTEM[grade.education_subsystem] ?? []).find(
      (row) => row.value === grade.study_level
    );
    return option?.label ?? grade.study_level;
  }

  smartContextNote(): string {
    const year = this.currentAcademicYear?.name ?? 'No academic year';
    const period = this.currentAcademicPeriod?.name ?? 'No current academic period';
    const source = this.contextSource === 'setup-wizard'
      ? 'Setup wizard context applied.'
      : this.contextSource === 'current-year'
        ? 'Current establishment year applied.'
        : 'No academic year context was resolved.';

    return `${source} Operational context: ${year} • ${period}. Available subjects are filtered by education system and study level because that is the relationship supported by the current backend.`;
  }

  async load(): Promise<void> {
    if (!this.id) {
      this.errorMessage.set('Missing grade level id.');
      return;
    }

    this.loading.set(true);
    this.errorMessage.set('');

    try {
      const shared = this.setupContext.snapshot();
      const academicYears = await this.academicYearService.list().catch(() => []);
      const requestedAcademicYearId = this.setupContext.resolveAcademicYearId(
        [shared.academicYearId],
        academicYears
      );

      const [gradeLevel, requestedYear, currentYear] = await Promise.all([
        this.gradeLevelsService.getById(this.id),
        requestedAcademicYearId ? this.academicYearService.getById(requestedAcademicYearId).catch(() => null) : Promise.resolve(null),
        this.academicYearService.getCurrent().catch(() => null),
      ]);

      if (!gradeLevel) {
        throw new Error('Grade level not found.');
      }

      this.gradeLevel.set(gradeLevel);

      this.currentAcademicYear = requestedYear ?? currentYear ?? null;
      this.contextSource = requestedYear ? 'setup-wizard' : currentYear ? 'current-year' : 'none';
      this.currentAcademicPeriod = this.currentAcademicYear?.id
        ? await this.academicPeriodService.getCurrent(undefined, this.currentAcademicYear.id).catch(() => null)
        : null;

      this.setupContext.syncGradeScopedContext({
        academicYearId: this.currentAcademicYear?.id ?? null,
        educationSubsystem: gradeLevel.education_subsystem,
        studyLevel: gradeLevel.study_level,
      });

      const [assigned, available] = await Promise.all([
        this.assignmentsService.listAssignedSubjects(gradeLevel.id),
        this.assignmentsService.listAvailableSubjectsForGradeLevel(gradeLevel),
      ]);

      this.assignedSubjects.set(Array.isArray(assigned) ? assigned : []);
      this.availableSubjects.set(Array.isArray(available) ? available : []);
      this.selectedSubjectIds.clear();
    } catch (error) {
      this.assignedSubjects.set([]);
      this.availableSubjects.set([]);
      this.errorMessage.set(
        String((error as { message?: string } | null)?.message ?? 'Unable to load subject assignment workspace.')
      );
    } finally {
      this.loading.set(false);
    }
  }

  goBack(): void {
    if (!this.id) {
      void this.router.navigate(['/establishment-admin/grade-levels']);
      return;
    }
    void this.router.navigate(['/establishment-admin/grade-levels', this.id]);
  }

  toggleSelection(subjectId: string, checked: boolean): void {
    if (checked) this.selectedSubjectIds.add(subjectId);
    else this.selectedSubjectIds.delete(subjectId);
    this.selectedSubjectIds = new Set(this.selectedSubjectIds);
  }

  isSelected(subjectId: string): boolean {
    return this.selectedSubjectIds.has(subjectId);
  }

  async assignSelected(): Promise<void> {
    const gradeLevel = this.gradeLevel();
    if (!gradeLevel) return;

    const subjectIds = Array.from(this.selectedSubjectIds);
    if (!subjectIds.length) {
      await this.toast('Select at least one subject.', 'warning');
      return;
    }

    this.saving.set(true);
    try {
      await this.assignmentsService.assignManySubjects(gradeLevel.id, subjectIds);
      await this.toast(`${subjectIds.length} subject(s) assigned.`, 'success');
      await this.load();
    } catch (error) {
      await this.toast(
        String((error as { message?: string } | null)?.message ?? 'Unable to assign subjects.'),
        'danger'
      );
    } finally {
      this.saving.set(false);
    }
  }

  async assignOne(subjectId: string): Promise<void> {
    const gradeLevel = this.gradeLevel();
    if (!gradeLevel) return;

    this.saving.set(true);
    try {
      await this.assignmentsService.assignSubject(gradeLevel.id, subjectId);
      await this.toast('Subject assigned.', 'success');
      await this.load();
    } catch (error) {
      await this.toast(
        String((error as { message?: string } | null)?.message ?? 'Unable to assign subject.'),
        'danger'
      );
    } finally {
      this.saving.set(false);
    }
  }

  async unassignOne(subjectId: string): Promise<void> {
    const gradeLevel = this.gradeLevel();
    if (!gradeLevel) return;

    this.saving.set(true);
    try {
      await this.assignmentsService.unassignSubject(gradeLevel.id, subjectId);
      await this.toast('Subject unassigned.', 'success');
      await this.load();
    } catch (error) {
      await this.toast(
        String((error as { message?: string } | null)?.message ?? 'Unable to unassign subject.'),
        'danger'
      );
    } finally {
      this.saving.set(false);
    }
  }


  private async toast(message: string, color: 'success' | 'warning' | 'danger'): Promise<void> {
    const t = await this.toastController.create({
      message,
      duration: 2400,
      color,
      position: 'top',
    });
    await t.present();
  }
}
