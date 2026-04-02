import { CommonModule, Location } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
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
  IonInput,
  IonItem,
  IonLabel,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addOutline,
  createOutline,
  eyeOutline,
  peopleOutline,
  refreshOutline,
  schoolOutline,
  arrowBackOutline,
} from 'ionicons/icons';
import { AcademicYearService } from '../../../services/academic-year.service';
import { ClassesService } from '../../../services/classes.service';
import { GradeLevelsService } from '../../../services/grade-levels.service';
import { AcademicYearRow } from '../../../config/academic-year.types';
import { GradeLevelRow } from '../../../config/grade-level.types';
import { CLASS_ROUTES, getClassReadinessMeta } from '../../../config/classes.constant';
import { ClassSummaryRow } from '../../../config/classes.types';
import { SetupContextService } from '../../../services/setup-context.service';

@Component({
  selector: 'app-class-list',
  standalone: true,
  templateUrl: './class-list.component.html',
  styleUrls: ['./class-list.component.scss'],
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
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
    IonInput,
    IonItem,
    IonLabel,
    IonNote,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
})
export class ClassListComponent implements OnInit {
  private readonly classesService = inject(ClassesService);
  private readonly academicYearService = inject(AcademicYearService);
  private readonly gradeLevelsService = inject(GradeLevelsService);
  private readonly toastController = inject(ToastController);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly setupContext = inject(SetupContextService);

  readonly isLoading = signal(true);
  readonly errorMessage = signal('');
  readonly classes = signal<ClassSummaryRow[]>([]);
  readonly academicYears = signal<AcademicYearRow[]>([]);
  readonly gradeLevels = signal<GradeLevelRow[]>([]);

  filters = {
    academic_year_id: '',
    grade_level_id: '',
    education_subsystem: '',
    study_level: '',
    readiness_status: '',
    search: '',
  };

  readonly filteredClasses = computed(() => {
    const search = this.filters.search.trim().toLowerCase();
    return this.classes().filter((item) => {
      if (this.filters.academic_year_id && item.academic_year_id !== this.filters.academic_year_id) return false;
      if (this.filters.grade_level_id && item.grade_level_id !== this.filters.grade_level_id) return false;
      if (this.filters.education_subsystem && item.education_subsystem !== this.filters.education_subsystem) return false;
      if (this.filters.study_level && item.study_level !== this.filters.study_level) return false;
      if (this.filters.readiness_status && item.readiness_status !== this.filters.readiness_status) return false;
      if (!search) return true;

      return [
        item.name,
        item.grade_level_name,
        item.academic_year_name,
        item.section,
        item.stream,
        item.class_master_teacher_name,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(search));
    });
  });

  constructor() {
    addIcons({ arrowBackOutline, refreshOutline, addOutline, schoolOutline, peopleOutline, eyeOutline, createOutline });
  }

  async ngOnInit(): Promise<void> {
    await this.reload();
  }

  async reload(): Promise<void> {
    this.isLoading.set(true);
    this.errorMessage.set('');
    try {
      const [classes, academicYears, gradeLevels] = await Promise.all([
        this.classesService.listSummaries(),
        this.academicYearService.list(),
        this.gradeLevelsService.list(),
      ]);
      this.classes.set(classes);
      this.academicYears.set(academicYears);
      this.gradeLevels.set(gradeLevels);

      const shared = this.setupContext.snapshot();
      this.filters.academic_year_id =
        this.setupContext.resolveAcademicYearId(
          [shared.academicYearId, this.filters.academic_year_id, academicYears.find((y) => y.is_current)?.id, academicYears[0]?.id],
          academicYears
        ) ?? '';
      this.filters.education_subsystem = this.setupContext.normalizeSubsystem(
        shared.educationSubsystem || this.filters.education_subsystem
      );
      this.filters.study_level = this.setupContext.alignStudyLevelForSubsystem(
        this.filters.education_subsystem as any,
        shared.studyLevel || this.filters.study_level
      ) as string;
    } catch (error) {
      this.errorMessage.set(String((error as { message?: string } | null)?.message ?? 'Unable to load classes.'));
    } finally {
      this.isLoading.set(false);
    }
  }

  goBack(): void {
    if (window.history.length > 1) {
      this.location.back();
      return;
    }

    void this.router.navigateByUrl('/establishment-admin/dashboard', { replaceUrl: true });
  }

  onAcademicYearChange(): void {
    this.pushSharedContext();
  }

  onEducationSubsystemChange(): void {
    if (this.filters.education_subsystem) {
      this.filters.study_level = this.setupContext.alignStudyLevelForSubsystem(
        this.filters.education_subsystem as any,
        this.filters.study_level || ''
      ) as string;
      if (
        this.filters.grade_level_id &&
        !this.gradeLevels().some(
          (row) =>
            row.id === this.filters.grade_level_id &&
            row.education_subsystem === this.filters.education_subsystem &&
            row.study_level === this.filters.study_level
        )
      ) {
        this.filters.grade_level_id = '';
      }
    } else {
      this.filters.study_level = '';
      this.filters.grade_level_id = '';
    }
    this.pushSharedContext();
  }

  onStudyLevelChange(): void {
    this.pushSharedContext();
  }

  private pushSharedContext(): void {
    if (!this.filters.academic_year_id || !this.filters.education_subsystem || !this.filters.study_level) return;
    this.setupContext.setContext({
      academicYearId: this.filters.academic_year_id,
      educationSubsystem: this.setupContext.normalizeSubsystem(this.filters.education_subsystem),
      studyLevel: this.setupContext.alignStudyLevelForSubsystem(this.filters.education_subsystem as any, this.filters.study_level),
      studyLevels: this.setupContext.alignStudyLevelsForSubsystem(this.filters.education_subsystem as any, [this.filters.study_level]),
    });
  }

  readinessMeta(value: string | null | undefined) {
    return getClassReadinessMeta(value);
  }

  async archive(item: ClassSummaryRow): Promise<void> {
    try {
      await this.classesService.update(item.id, { status: 'archived', is_active: false });
      await this.presentToast('Class archived.', 'success');
      await this.reload();
    } catch (error) {
      await this.presentToast(String((error as { message?: string } | null)?.message ?? 'Unable to archive class.'), 'danger');
    }
  }

  goToCreate(): void {
    void this.router.navigateByUrl(CLASS_ROUTES.create);
  }

  async presentToast(message: string, color: 'success' | 'danger' | 'warning' = 'success'): Promise<void> {
    const toast = await this.toastController.create({ message, color, duration: 2500, position: 'top' });
    await toast.present();
  }
}
