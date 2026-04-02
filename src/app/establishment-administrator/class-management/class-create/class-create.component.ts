import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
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
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonTextarea,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  arrowBackOutline,
  checkmarkCircleOutline,
  layersOutline,
  peopleOutline,
  schoolOutline,
} from 'ionicons/icons';
import { AcademicYearService } from '../../../services/academic-year.service';
import { ClassesService } from '../../../services/classes.service';
import { GradeLevelsService } from '../../../services/grade-levels.service';
import { TeachersService } from '../../../services/teachers.service';
import { AcademicYearRow } from '../../../config/academic-year.types';
import {
  CLASS_CAPACITY,
  CLASS_DEFAULTS,
  CLASS_EDUCATION_SUBSYSTEM_OPTIONS,
  CLASS_FORM_MESSAGES,
  CLASS_PLACEHOLDERS,
  CLASS_ROUTES,
  CLASS_SECTION_STYLE_OPTIONS,
  CLASS_STATUS_OPTIONS,
  CLASS_STUDY_LEVEL_BY_SUBSYSTEM,
  CLASS_STUDY_LEVEL_LABELS_BY_SUBSYSTEM,
} from '../../../config/classes.constant';
import { BulkClassDraft, ClassFormValue, ClassRow } from '../../../config/classes.types';
import { GradeLevelRow } from '../../../config/grade-level.types';
import { SetupContextService } from '../../../services/setup-context.service';

type TeacherOption = { id: string; full_name: string };
type CreateMode = 'single' | 'bulk';
type SectionStyle = 'letters' | 'numbers' | 'manual';

type BulkPreviewRow = {
  name: string;
  section: string | null;
  stream: string | null;
  existsAlready: boolean;
  isValid: boolean;
  reason: string | null;
};

@Component({
  selector: 'app-class-create',
  templateUrl: './class-create.component.html',
  styleUrls: ['./class-create.component.scss'],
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
    IonTextarea,
    IonTitle,
    IonToolbar,
  ],
})
export class ClassCreateComponent implements OnInit {
  private readonly classesService = inject(ClassesService);
  private readonly academicYearService = inject(AcademicYearService);
  private readonly gradeLevelsService = inject(GradeLevelsService);
  private readonly teachersService = inject(TeachersService);
  private readonly router = inject(Router);
  private readonly toastController = inject(ToastController);
  private readonly setupContext = inject(SetupContextService);

  mode: CreateMode = 'single';
  isLoading = false;
  isSubmitting = false;

  academicYears: AcademicYearRow[] = [];
  gradeLevels: GradeLevelRow[] = [];
  teachers: TeacherOption[] = [];
  existingClasses: ClassRow[] = [];

  educationSubsystemOptions = CLASS_EDUCATION_SUBSYSTEM_OPTIONS;
  sectionStyles = CLASS_SECTION_STYLE_OPTIONS;
  statusOptions = CLASS_STATUS_OPTIONS;
  placeholders = CLASS_PLACEHOLDERS;

  form: ClassFormValue = { ...CLASS_DEFAULTS };
  classesPerGradeLevel = 1;
  sectionStyle: SectionStyle = 'letters';
  bulkDefaultCapacity: number | null = null;
  bulkText = '';
  bulkPreviewRows: BulkPreviewRow[] = [];

  constructor() {
    addIcons({
      alertCircleOutline,
      arrowBackOutline,
      checkmarkCircleOutline,
      layersOutline,
      peopleOutline,
      schoolOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    await this.loadDependencies();
  }

  get filteredStudyLevels(): string[] {
    return CLASS_STUDY_LEVEL_BY_SUBSYSTEM[this.form.education_subsystem] ?? [];
  }

  get filteredGradeLevels(): GradeLevelRow[] {
    return this.gradeLevels.filter((row) => {
      const matchesSubsystem = !this.form.education_subsystem || row.education_subsystem === this.form.education_subsystem;
      const matchesLevel = !this.form.study_level || row.study_level === this.form.study_level;
      return matchesSubsystem && matchesLevel;
    });
  }

  get selectedGradeLevel(): GradeLevelRow | undefined {
    return this.gradeLevels.find((item) => item.id === this.form.grade_level_id);
  }

  get generatedSingleName(): string {
    const grade = this.selectedGradeLevel?.name?.trim() ?? '';
    const section = String(this.form.section ?? '').trim();
    const stream = String(this.form.stream ?? '').trim();
    const custom = String(this.form.name_override ?? '').trim();
    if (custom) return custom;
    if (!grade) return '';
    return [grade, stream, section].filter(Boolean).join(' ');
  }

  get noTeachersYet(): boolean {
    return this.teachers.length === 0;
  }

  get canCreateSingle(): boolean {
    if (!this.form.academic_year_id || !this.form.grade_level_id) return false;
    if (!this.generatedSingleName) return false;
    if (this.form.capacity !== null && this.form.capacity < CLASS_CAPACITY.min) return false;
    return !this.existsAlready(this.generatedSingleName);
  }

  get canCreateBulk(): boolean {
    return this.bulkPreviewRows.length > 0 && this.bulkPreviewRows.every((row) => row.isValid);
  }

  async loadDependencies(): Promise<void> {
    this.isLoading = true;
    try {
      const [academicYears, currentYear, gradeLevels, teachers, existingClasses] = await Promise.all([
        this.academicYearService.list(),
        this.academicYearService.getCurrent(),
        this.gradeLevelsService.list(),
        this.teachersService.list(),
        this.classesService.list(),
      ]);

      this.academicYears = academicYears;
      this.gradeLevels = gradeLevels;
      this.teachers = teachers.map((t) => ({ id: t.id, full_name: t.full_name }));
      this.existingClasses = existingClasses;

      const shared = this.setupContext.snapshot();
      this.form.academic_year_id =
        this.setupContext.resolveAcademicYearId(
          [shared.academicYearId, currentYear?.id, academicYears[0]?.id],
          academicYears
        ) ?? '';
      this.form.education_subsystem = this.setupContext.normalizeSubsystem(
        shared.educationSubsystem || this.form.education_subsystem
      ) as string;
      this.form.study_level = this.setupContext.alignStudyLevelForSubsystem(
        this.form.education_subsystem as any,
        shared.studyLevel || this.form.study_level
      ) as string;

      const preferredGrade = gradeLevels.find((row) =>
        row.education_subsystem === this.form.education_subsystem && row.study_level === this.form.study_level
      ) ?? gradeLevels[0];
      if (preferredGrade) {
        this.form.grade_level_id = preferredGrade.id;
        this.form.education_subsystem = preferredGrade.education_subsystem ?? this.form.education_subsystem;
        this.form.study_level = preferredGrade.study_level ?? this.form.study_level;
      }

      this.pushSharedContext();
      this.regenerateBulkPreview();
    } catch (error) {
      await this.presentToast(String((error as { message?: string } | null)?.message ?? 'Unable to load dependencies.'), 'danger');
    } finally {
      this.isLoading = false;
    }
  }

  onModeChange(event: Event): void {
    this.mode = ((event as CustomEvent<{ value?: CreateMode }>).detail?.value ?? 'single') as CreateMode;
    this.regenerateBulkPreview();
  }

  onEducationSubsystemChange(): void {
    const studyLevels = this.filteredStudyLevels;
    if (!studyLevels.includes(this.form.study_level)) {
      this.form.study_level = studyLevels[0] ?? '';
    }
    const nextGrade = this.filteredGradeLevels[0];
    if (nextGrade) this.form.grade_level_id = nextGrade.id;
    this.pushSharedContext();
    this.regenerateBulkPreview();
  }

  onStudyLevelChange(): void {
    const nextGrade = this.filteredGradeLevels[0];
    if (nextGrade) this.form.grade_level_id = nextGrade.id;
    this.pushSharedContext();
    this.regenerateBulkPreview();
  }

  onGradeLevelChange(): void {
    const selected = this.selectedGradeLevel;
    if (!selected) return;
    this.form.education_subsystem = selected.education_subsystem ?? '';
    this.form.study_level = selected.study_level ?? '';
    this.pushSharedContext();
    this.regenerateBulkPreview();
  }


  private pushSharedContext(): void {
    if (!this.form.academic_year_id || !this.form.education_subsystem || !this.form.study_level) return;
    this.setupContext.setContext({
      academicYearId: this.form.academic_year_id,
      educationSubsystem: this.setupContext.normalizeSubsystem(this.form.education_subsystem),
      studyLevel: this.setupContext.alignStudyLevelForSubsystem(this.form.education_subsystem as any, this.form.study_level),
      studyLevels: this.setupContext.alignStudyLevelsForSubsystem(this.form.education_subsystem as any, [this.form.study_level]),
    });
  }

  studyLevelLabel(value: string): string {
    const labels = CLASS_STUDY_LEVEL_LABELS_BY_SUBSYSTEM[this.form.education_subsystem || 'Anglophone'] ?? {};
    return labels[value] ?? value;
  }

  existsAlready(name: string): boolean {
    const normalized = this.normalizeKey(name);
    return this.existingClasses.some(
      (item) => item.academic_year_id === this.form.academic_year_id && this.normalizeKey(item.name) === normalized
    );
  }

  regenerateBulkPreview(): void {
    const grade = this.selectedGradeLevel?.name?.trim() ?? '';
    if (!this.form.academic_year_id || !this.form.grade_level_id || !grade) {
      this.bulkPreviewRows = [];
      return;
    }

    const sections = this.buildBulkSections();
    this.bulkPreviewRows = sections.map((section) => {
      const trimmed = section.trim();
      const name = [grade, String(this.form.stream || '').trim(), trimmed].filter(Boolean).join(' ');
      const existsAlready = this.existsAlready(name);
      return {
        name,
        section: trimmed || null,
        stream: this.normalizeNullable(this.form.stream),
        existsAlready,
        isValid: !!name && !existsAlready,
        reason: existsAlready ? 'Already exists in this academic year' : null,
      };
    });
  }

  buildBulkSections(): string[] {
    if (this.sectionStyle === 'manual') {
      return this.bulkText
        .split(/[\n,;]+/)
        .map((item) => item.trim())
        .filter(Boolean);
    }

    const count = Math.max(0, Number(this.classesPerGradeLevel || 0));
    if (!count) return [];
    return Array.from({ length: count }, (_, index) =>
      this.sectionStyle === 'numbers' ? String(index + 1) : String.fromCharCode(65 + index)
    );
  }

  async save(): Promise<void> {
    this.isSubmitting = true;
    try {
      if (this.mode === 'single') {
        const created = await this.classesService.create({
          academic_year_id: this.form.academic_year_id,
          grade_level_id: this.form.grade_level_id,
          section: this.normalizeNullable(this.form.section),
          stream: this.normalizeNullable(this.form.stream),
          capacity: this.form.capacity,
          class_master_teacher_record_id: this.normalizeNullable(this.form.class_master_teacher_record_id),
          apply_default_subjects: this.form.apply_default_subjects,
          status: this.form.status,
          name_override: this.normalizeNullable(this.form.name_override),
          education_subsystem: this.normalizeNullable(this.form.education_subsystem),
          study_level: this.normalizeNullable(this.form.study_level),
        });
        await this.presentToast(CLASS_FORM_MESSAGES.saveSuccess, 'success');
        void this.router.navigateByUrl(CLASS_ROUTES.detail(created.id));
        return;
      }

      const payload: BulkClassDraft[] = this.bulkPreviewRows.map((row) => ({
        academic_year_id: this.form.academic_year_id,
        grade_level_id: this.form.grade_level_id,
        section: row.section,
        stream: row.stream,
        capacity: this.bulkDefaultCapacity,
        class_master_teacher_record_id: this.normalizeNullable(this.form.class_master_teacher_record_id),
        status: this.form.status,
        name_override: this.sectionStyle === 'manual' ? row.name : null,
      }));

      await this.classesService.bulkCreate(payload);
      await this.presentToast(CLASS_FORM_MESSAGES.bulkSuccess, 'success');
      void this.router.navigateByUrl(CLASS_ROUTES.list);
    } catch (error) {
      await this.presentToast(String((error as { message?: string } | null)?.message ?? 'Unable to save class.'), 'danger');
    } finally {
      this.isSubmitting = false;
    }
  }

  goBack(): void {
    void this.router.navigateByUrl(CLASS_ROUTES.list);
  }

  normalizeNullable(value: string | null | undefined): string | null {
    const raw = String(value ?? '').trim();
    return raw ? raw : null;
  }

  normalizeKey(value: string | null | undefined): string {
    return String(value ?? '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');
  }

  async presentToast(message: string, color: 'success' | 'danger' | 'warning'): Promise<void> {
    const toast = await this.toastController.create({ message, color, duration: 2600, position: 'top' });
    await toast.present();
  }
}
