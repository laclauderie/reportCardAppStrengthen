import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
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
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  arrowBackOutline,
  createOutline,
  saveOutline,
} from 'ionicons/icons';
import { AcademicYearService } from '../../../services/academic-year.service';
import { ClassesService } from '../../../services/classes.service';
import { GradeLevelsService } from '../../../services/grade-levels.service';
import { TeachersService } from '../../../services/teachers.service';
import { AcademicYearRow } from '../../../config/academic-year.types';
import {
  CLASS_DEFAULTS,
  CLASS_ROUTES,
  CLASS_STATUS_OPTIONS,
  CLASS_STUDY_LEVEL_BY_SUBSYSTEM,
  CLASS_STUDY_LEVEL_LABELS_BY_SUBSYSTEM,
} from '../../../config/classes.constant';
import { ClassFormValue, ClassSummaryRow } from '../../../config/classes.types';
import { GradeLevelRow } from '../../../config/grade-level.types';

type TeacherOption = { id: string; full_name: string };

@Component({
  selector: 'app-class-edit',
  standalone: true,
  templateUrl: './class-edit.component.html',
  styleUrls: ['./class-edit.component.scss'],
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
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonItem,
    IonLabel,
    
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
})
export class ClassEditComponent implements OnInit {
  private readonly classesService = inject(ClassesService);
  private readonly academicYearService = inject(AcademicYearService);
  private readonly gradeLevelsService = inject(GradeLevelsService);
  private readonly teachersService = inject(TeachersService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toastController = inject(ToastController);

  readonly isLoading = signal(true);
  readonly isSubmitting = signal(false);
  readonly loadError = signal('');
  readonly classId = signal('');
  readonly summary = signal<ClassSummaryRow | null>(null);
  readonly academicYears = signal<AcademicYearRow[]>([]);
  readonly gradeLevels = signal<GradeLevelRow[]>([]);
  readonly teachers = signal<TeacherOption[]>([]);

  statusOptions = CLASS_STATUS_OPTIONS;
  form: ClassFormValue = { ...CLASS_DEFAULTS };

  readonly structuralLocked = computed(() => {
    const summary = this.summary();
    if (!summary) return false;
    return summary.enrolled_student_count > 0 || summary.assigned_teacher_count > 0;
  });

  readonly filteredStudyLevels = computed(() => {
    return CLASS_STUDY_LEVEL_BY_SUBSYSTEM[this.form.education_subsystem] ?? [];
  });

  readonly filteredGradeLevels = computed(() => {
    return this.gradeLevels().filter((row) => {
      const matchesSubsystem = !this.form.education_subsystem || row.education_subsystem === this.form.education_subsystem;
      const matchesLevel = !this.form.study_level || row.study_level === this.form.study_level;
      return matchesSubsystem && matchesLevel;
    });
  });

  constructor() {
    addIcons({ alertCircleOutline, arrowBackOutline, createOutline, saveOutline });
  }

  async ngOnInit(): Promise<void> {
    this.classId.set(this.route.snapshot.paramMap.get('id') ?? '');
    await this.reload();
  }

  async reload(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set('');
    try {
      const id = this.classId();
      const [detail, academicYears, gradeLevels, teachers] = await Promise.all([
        this.classesService.getDetail(id),
        this.academicYearService.list(),
        this.gradeLevelsService.list(),
        this.teachersService.list(),
      ]);

      this.summary.set(detail.summary);
      this.academicYears.set(academicYears);
      this.gradeLevels.set(gradeLevels);
      this.teachers.set(teachers.map((item) => ({ id: item.id, full_name: item.full_name })));

      this.form = {
        ...CLASS_DEFAULTS,
        academic_year_id: detail.summary.academic_year_id,
        grade_level_id: detail.summary.grade_level_id ?? '',
        name_override: detail.summary.display_name || detail.summary.name || '',
        section: detail.summary.section ?? '',
        stream: detail.summary.stream ?? '',
        education_subsystem: detail.summary.education_subsystem ?? '',
        study_level: detail.summary.study_level ?? '',
        capacity: detail.summary.capacity,
        class_master_teacher_record_id: detail.summary.class_master_teacher_record_id ?? '',
        status: detail.summary.status ?? 'draft',
        apply_default_subjects: true,
      };
    } catch (error) {
      this.loadError.set(String((error as { message?: string } | null)?.message ?? 'Unable to load class.'));
    } finally {
      this.isLoading.set(false);
    }
  }

  studyLevelLabel(value: string): string {
    const labels = CLASS_STUDY_LEVEL_LABELS_BY_SUBSYSTEM[this.form.education_subsystem || 'Anglophone'] ?? {};
    return labels[value] ?? value;
  }

  onEducationSubsystemChange(): void {
    const levels = this.filteredStudyLevels();
    if (!levels.includes(this.form.study_level)) this.form.study_level = levels[0] ?? '';
  }

  onStudyLevelChange(): void {
    const first = this.filteredGradeLevels()[0];
    if (first) this.form.grade_level_id = first.id;
  }

  onGradeLevelChange(): void {
    const selected = this.gradeLevels().find((item) => item.id === this.form.grade_level_id);
    if (!selected) return;
    this.form.education_subsystem = selected.education_subsystem;
    this.form.study_level = selected.study_level;
  }

  async save(): Promise<void> {
    this.isSubmitting.set(true);
    try {
      await this.classesService.update(this.classId(), {
        academic_year_id: this.structuralLocked() ? undefined : this.form.academic_year_id,
        grade_level_id: this.structuralLocked() ? undefined : this.form.grade_level_id,
        section: this.normalizeNullable(this.form.section),
        stream: this.normalizeNullable(this.form.stream),
        capacity: this.form.capacity,
        class_master_teacher_record_id: this.normalizeNullable(this.form.class_master_teacher_record_id),
        status: this.form.status,
        name_override: this.normalizeNullable(this.form.name_override),
        display_name: this.normalizeNullable(this.form.name_override),
        education_subsystem: this.structuralLocked() ? undefined : this.normalizeNullable(this.form.education_subsystem),
        study_level: this.structuralLocked() ? undefined : this.normalizeNullable(this.form.study_level),
      });
      await this.presentToast('Class updated successfully.', 'success');
      void this.router.navigateByUrl(CLASS_ROUTES.detail(this.classId()));
    } catch (error) {
      await this.presentToast(String((error as { message?: string } | null)?.message ?? 'Unable to update class.'), 'danger');
    } finally {
      this.isSubmitting.set(false);
    }
  }

  normalizeNullable(value: string | null | undefined): string | null {
    const raw = String(value ?? '').trim();
    return raw ? raw : null;
  }

  goBack(): void {
    void this.router.navigateByUrl(CLASS_ROUTES.detail(this.classId()));
  }

  async presentToast(message: string, color: 'success' | 'danger'): Promise<void> {
    const toast = await this.toastController.create({ message, color, duration: 2500, position: 'top' });
    await toast.present();
  }
}
