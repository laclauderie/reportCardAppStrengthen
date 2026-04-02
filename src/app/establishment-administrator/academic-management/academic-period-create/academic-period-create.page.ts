import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonBadge,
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
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToolbar,
  LoadingController,
  ToastController,
} from '@ionic/angular/standalone';
import { ActivatedRoute, Router } from '@angular/router';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  copyOutline,
  informationCircleOutline,
  saveOutline,
  sparklesOutline,
} from 'ionicons/icons';
import { AcademicPeriodDraft, AcademicPeriodService } from '../../../services/academic-period.service';
import { AcademicYearService } from '../../../services/academic-year.service';
import { SmartAcademicSetupService } from '../../../services/smart-academic-setup.service';
import { AcademicPeriodCreateInput, AcademicPeriodType } from '../../../config/academic-period.types';
import { ACADEMIC_PERIOD_DEFAULTS, ACADEMIC_PERIOD_TYPE_LABELS } from '../../../config/academic-period.constant';
import { AcademicYearRow } from '../../../config/academic-year.types';
import { EducationSubsystem, StudyLevel } from '../../../config/academic-context.types';
import { SetupContextService } from '../../../services/setup-context.service';

type StudyLevelOption = {
  value: StudyLevel;
  label: string;
  hint?: string;
};


type ConfirmDialogState = {
  isOpen: boolean;
  title: string;
  message: string;
  chips: string[];
  confirmText: string;
  cancelText: string;
  tone: 'primary' | 'success';
  warning?: string;
};

@Component({
  selector: 'app-academic-period-create',
  templateUrl: './academic-period-create.page.html',
  styleUrls: ['./academic-period-create.page.scss'],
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
    IonCheckbox,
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
export class AcademicPeriodCreatePage implements OnInit {
  private readonly service = inject(AcademicPeriodService);
  private readonly academicYearService = inject(AcademicYearService);
  private readonly smartSetupService = inject(SmartAcademicSetupService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly loadingController = inject(LoadingController);
  private readonly toastController = inject(ToastController);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly setupContext = inject(SetupContextService);

  academicYears: AcademicYearRow[] = [];
  previewItems: AcademicPeriodDraft[] = [];

  readonly subsystemOptions: Array<{ value: EducationSubsystem; label: string; description: string }> = [
    {
      value: 'Francophone',
      label: 'Francophone',
      description: 'Maternelle, Primaire, Secondaire',
    },
    {
      value: 'Anglophone',
      label: 'Anglophone',
      description: 'Nursery, Primary, Secondary',
    },
    {
      value: 'Bilingual',
      label: 'Bilingual',
      description: 'Mixed or cross-subsystem setup',
    },
  ];

  creationMode: 'bulk' | 'single' = 'bulk';
  selectedPreviewIndex = 0;
  existingCount = 0;
  currentAcademicYearName = '';
  previewLoading = false;
  saving = false;
  validationMessage = '';
  confirmDialog: ConfirmDialogState = this.createClosedConfirmDialog();
  private confirmDialogResolver: ((value: boolean) => void) | null = null;

  context: { educationSubsystem: EducationSubsystem; studyLevel: StudyLevel } = {
    educationSubsystem: 'Francophone',
    studyLevel: 'Primary',
  };

  replaceExisting = false;

  form: AcademicPeriodCreateInput = {
    academic_year_id: '',
    name: '',
    period_type: ACADEMIC_PERIOD_DEFAULTS.period_type,
    sort_order: ACADEMIC_PERIOD_DEFAULTS.sort_order,
    start_date: null,
    end_date: null,
    is_current: ACADEMIC_PERIOD_DEFAULTS.is_current,
  };

  constructor() {
    addIcons({
      arrowBackOutline,
      copyOutline,
      informationCircleOutline,
      saveOutline,
      sparklesOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    await this.loadAcademicYears();
  }

  get studyLevelOptions(): StudyLevelOption[] {
    return this.getStudyLevelOptionsForSubsystem(this.context.educationSubsystem);
  }

  get selectedAcademicYear(): AcademicYearRow | null {
    return this.academicYears.find((item) => item.id === this.form.academic_year_id) ?? null;
  }

  get recommendedPeriodTypeLabel(): string {
    const first = this.previewItems[0];
    return first ? this.typeLabel(first.periodType) : '-';
  }

  get selectedStudyLevelLabel(): string {
    return this.studyLevelOptions.find((item) => item.value === this.context.studyLevel)?.label ?? this.context.studyLevel;
  }

  get selectedSubsystemDescription(): string {
    return this.subsystemOptions.find((item) => item.value === this.context.educationSubsystem)?.description ?? '';
  }

  get canSubmitSingle(): boolean {
    return !!this.form.academic_year_id && !this.saving;
  }

  get canSubmitBulk(): boolean {
    return !!this.form.academic_year_id && this.previewItems.length > 0 && !this.saving;
  }

  async loadAcademicYears(): Promise<void> {
    try {
      this.academicYears = await this.academicYearService.list();
      const queryAcademicYearId = String(this.route.snapshot.queryParamMap.get('academicYearId') ?? '').trim();
      const currentYear = await this.academicYearService.getCurrent();
      const shared = this.setupContext.snapshot();
      this.currentAcademicYearName = currentYear?.name ?? '';

      this.form.academic_year_id =
        this.setupContext.resolveAcademicYearId(
          [queryAcademicYearId, shared.academicYearId, currentYear?.id, this.academicYears[0]?.id],
          this.academicYears
        ) ?? '';

      const inferredSubsystem = this.inferSubsystemFromAcademicYearName(
        this.selectedAcademicYear?.name || this.currentAcademicYearName || ''
      );
      const nextSubsystem = shared.educationSubsystem
        ? this.setupContext.normalizeSubsystem(shared.educationSubsystem)
        : this.setupContext.normalizeSubsystem(inferredSubsystem);
      this.context.educationSubsystem = nextSubsystem;
      this.context.studyLevel = this.setupContext.alignStudyLevelForSubsystem(
        nextSubsystem,
        shared.studyLevel || this.context.studyLevel
      );
      this.pushSharedContext();

      if (!this.form.academic_year_id) {
        this.previewItems = [];
        this.existingCount = 0;
        return;
      }

      await this.refreshPreview();
    } catch (error) {
      await this.presentToast(this.readErrorMessage(error, 'Unable to load academic years.'), 'danger');
    }
  }

  goBack(): void {
    void this.router.navigate(['/establishment-admin/academic-periods']);
  }

  async onAcademicYearChanged(): Promise<void> {
    this.pushSharedContext();
    await this.refreshPreview();
  }

  async onSubsystemChanged(): Promise<void> {
    this.context.studyLevel = this.setupContext.alignStudyLevelForSubsystem(this.context.educationSubsystem, this.context.studyLevel);
    this.pushSharedContext();
    await this.refreshPreview();
  }

  async onStudyLevelChanged(): Promise<void> {
    this.context.studyLevel = this.setupContext.alignStudyLevelForSubsystem(this.context.educationSubsystem, this.context.studyLevel);
    this.pushSharedContext();
    await this.refreshPreview();
  }

  onCreationModeChanged(): void {
    if (this.creationMode === 'single' && this.previewItems.length) {
      this.applyPreviewItem(this.selectedPreviewIndex);
    }
  }

  async refreshPreview(): Promise<void> {
    this.previewItems = [];
    this.existingCount = 0;

    this.form.academic_year_id = this.resolvePreferredAcademicYearId([
      this.form.academic_year_id,
      this.setupContext.snapshot().academicYearId,
      this.academicYears[0]?.id,
    ]);

    if (!this.form.academic_year_id) {
      this.pushSharedContext();
      return;
    }

    this.previewLoading = true;
    try {
      const [previewResult, count] = await Promise.all([
        this.service.previewPlan({
          academic_year_id: this.form.academic_year_id,
          education_subsystem: this.context.educationSubsystem,
          study_level: this.context.studyLevel,
          replace_existing: false,
        }),
        this.service.count(undefined, this.form.academic_year_id),
      ]);

      this.previewItems = Array.isArray(previewResult?.items) ? previewResult.items : [];
      this.existingCount = Number(count ?? 0);

      if (this.previewItems.length) {
        this.selectedPreviewIndex = 0;
        this.applyPreviewItem(0);
      }
    } catch (error) {
      await this.presentToast(this.readErrorMessage(error, 'Unable to preview recommended academic periods.'), 'danger');
    } finally {
      this.previewLoading = false;
    }
  }

  applyPreviewItem(index: number): void {
    this.selectedPreviewIndex = index;
    const suggestion = this.previewItems[index];
    if (!suggestion) return;

    this.form.name = suggestion.name;
    this.form.period_type = suggestion.periodType as AcademicPeriodType;
    this.form.sort_order = Number(suggestion.sortOrder ?? index + 1);
    this.form.start_date = suggestion.startDate ?? null;
    this.form.end_date = suggestion.endDate ?? null;
    this.form.is_current = Boolean(suggestion.isCurrent ?? suggestion.sortOrder === 1);
  }

  async saveSingle(): Promise<void> {
    this.validationMessage = this.validateSingle();
    if (this.validationMessage) {
      await this.presentToast(this.validationMessage, 'warning');
      return;
    }

    const confirmed = await this.confirmSingleCreation();
    if (!confirmed) return;

    this.saving = true;
    const loader = await this.loadingController.create({ message: 'Creating academic period...' });
    await loader.present();

    try {
      const created = await this.service.create({
        ...this.form,
        name: String(this.form.name ?? '').trim(),
        sort_order: Number(this.form.sort_order),
      });

      await this.presentToast('Academic period created successfully.', 'success');
      void this.router.navigate(['/establishment-admin/academic-periods', created.id]);
    } catch (error) {
      await this.presentToast(this.readErrorMessage(error, 'Unable to create academic period.'), 'danger');
    } finally {
      this.saving = false;
      await loader.dismiss();
    }
  }

  async generateBulk(): Promise<void> {
    if (!this.form.academic_year_id) {
      await this.presentToast('Academic year is required.', 'warning');
      return;
    }

    if (!this.previewItems.length) {
      await this.presentToast('No recommended periods found for the selected context.', 'warning');
      return;
    }

    const confirmed = await this.confirmBulkGeneration();
    if (!confirmed) return;

    this.saving = true;
    const loader = await this.loadingController.create({ message: 'Generating academic periods...' });
    await loader.present();

    try {
      const result = await this.service.bulkGenerate({
        academic_year_id: this.form.academic_year_id,
        education_subsystem: this.context.educationSubsystem,
        study_level: this.context.studyLevel,
        replace_existing: this.replaceExisting,
      });

      const createdCount = Number((result as { created_count?: number } | null)?.created_count ?? this.previewItems.length);
      await this.presentToast(`${createdCount} academic period(s) generated successfully.`, 'success');
      void this.router.navigate(['/establishment-admin/academic-periods'], {
        queryParams: { academicYearId: this.form.academic_year_id },
      });
    } catch (error) {
      await this.presentToast(this.readErrorMessage(error, 'Unable to generate academic periods.'), 'danger');
    } finally {
      this.saving = false;
      await loader.dismiss();
    }
  }

  typeLabel(value: AcademicPeriodType | string | null | undefined): string {
    const key = String(value ?? '') as AcademicPeriodType;
    return ACADEMIC_PERIOD_TYPE_LABELS[key] ?? String(value ?? '-');
  }

  trackStudyLevel(_: number, item: StudyLevelOption): string {
    return item.value;
  }

  private async confirmSingleCreation(): Promise<boolean> {
    return this.openConfirmDialog({
      title: 'Create academic period',
      message: `You are about to create one academic period for ${this.selectedAcademicYear?.name ?? this.currentAcademicYearName ?? 'the selected academic year'}.`,
      chips: [
        `Name: ${String(this.form.name ?? '').trim() || 'Not specified'}`,
        `System: ${this.context.educationSubsystem}`,
        `Level: ${this.selectedStudyLevelLabel}`,
      ],
      confirmText: 'Create now',
      cancelText: 'Cancel',
      tone: 'primary',
    });
  }

  private async confirmBulkGeneration(): Promise<boolean> {
    const warning = this.replaceExisting
      ? 'Existing academic periods for this academic year will be replaced.'
      : '';

    return this.openConfirmDialog({
      title: 'Generate academic periods',
      message: `This will generate ${this.previewItems.length} recommended academic period(s) for ${this.selectedAcademicYear?.name ?? this.currentAcademicYearName ?? 'the selected academic year'}.`,
      chips: [
        `Academic year: ${this.selectedAcademicYear?.name ?? this.currentAcademicYearName ?? '-'}`,
        `Education system: ${this.context.educationSubsystem}`,
        `Study level: ${this.selectedStudyLevelLabel}`,
        `Recommended count: ${this.previewItems.length}`,
      ],
      confirmText: 'Generate now',
      cancelText: 'Review again',
      tone: 'success',
      warning,
    });
  }

  closeConfirmDialog(confirmed: boolean): void {
    if (!this.confirmDialog.isOpen) return;

    const resolver = this.confirmDialogResolver;
    this.confirmDialogResolver = null;
    this.confirmDialog = this.createClosedConfirmDialog();
    resolver?.(confirmed);
  }

  onConfirmBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closeConfirmDialog(false);
    }
  }

  private openConfirmDialog(config: Omit<ConfirmDialogState, 'isOpen'>): Promise<boolean> {
    this.confirmDialog = {
      isOpen: true,
      ...config,
      chips: Array.isArray(config.chips) ? config.chips.filter(Boolean) : [],
    };

    return new Promise<boolean>((resolve) => {
      this.confirmDialogResolver = resolve;
    });
  }


  private resolvePreferredAcademicYearId(candidates: Array<string | null | undefined>): string {
    return this.setupContext.resolveAcademicYearId(candidates, this.academicYears) ?? '';
  }

  private pushSharedContext(): void {
    this.setupContext.setContext({
      academicYearId: this.form.academic_year_id || null,
      educationSubsystem: this.context.educationSubsystem,
      studyLevel: this.context.studyLevel,
      studyLevels: this.setupContext.alignStudyLevelsForSubsystem(this.context.educationSubsystem, [this.context.studyLevel]),
    });
  }

  private createClosedConfirmDialog(): ConfirmDialogState {
    return {
      isOpen: false,
      title: '',
      message: '',
      chips: [],
      confirmText: 'Confirm',
      cancelText: 'Cancel',
      tone: 'primary',
      warning: '',
    };
  }

  private getStudyLevelOptionsForSubsystem(subsystem: EducationSubsystem): StudyLevelOption[] {
    switch (subsystem) {
      case 'Francophone':
        return [
          { value: 'Nursery', label: 'Maternelle', hint: 'Petite section, moyenne section, grande section' },
          { value: 'Primary', label: 'Primaire', hint: 'SIL, CP, CE1, CE2, CM1, CM2' },
          { value: 'Secondary', label: 'Secondaire', hint: 'Collège et lycée général' },
          { value: 'Technical', label: 'Technique', hint: 'Enseignement technique et professionnel' },
        ];
      case 'Anglophone':
        return [
          { value: 'Nursery', label: 'Nursery' },
          { value: 'Primary', label: 'Primary' },
          { value: 'Secondary', label: 'Secondary' },
          { value: 'Technical', label: 'Technical' },
        ];
      default:
        return [
          { value: 'Nursery', label: 'Nursery / Maternelle' },
          { value: 'Primary', label: 'Primary / Primaire' },
          { value: 'Secondary', label: 'Secondary / Secondaire' },
          { value: 'Technical', label: 'Technical / Technique' },
          { value: 'University', label: 'University / Université' },
          { value: 'Other', label: 'Other / Autre' },
        ];
    }
  }

  private validateSingle(): string {
    if (!this.form.academic_year_id) return 'Academic year is required.';
    if (!String(this.form.name ?? '').trim()) return 'Academic period name is required.';
    if (!this.form.period_type) return 'Academic period type is required.';
    if (!Number.isFinite(Number(this.form.sort_order))) return 'Sort order is required.';
    if (this.form.start_date && this.form.end_date && this.form.end_date < this.form.start_date) {
      return 'End date must be after or equal to the start date.';
    }
    return '';
  }

  private ensureStudyLevelMatchesSubsystem(): void {
    const allowed = this.studyLevelOptions.map((item) => item.value);
    if (!allowed.includes(this.context.studyLevel)) {
      this.context.studyLevel = this.getDefaultStudyLevelForSubsystem(this.context.educationSubsystem);
    }
  }

  private getDefaultStudyLevelForSubsystem(subsystem: EducationSubsystem): StudyLevel {
    switch (subsystem) {
      case 'Anglophone':
        return 'Primary';
      case 'Francophone':
        return 'Primary';
      case 'Bilingual':
        return 'Primary';
      default:
        return 'Primary';
    }
  }

  private async forceDefaultStudyLevelForSubsystem(subsystem: EducationSubsystem): Promise<void> {
    const defaultStudyLevel = this.getDefaultStudyLevelForSubsystem(subsystem);

    // Force ion-select to refresh its displayed label when two subsystems share
    // the same internal value (for example Francophone Primaire = Primary value).
    this.context.studyLevel = '__reset__' as StudyLevel;
    this.cdr.detectChanges();
    await Promise.resolve();

    this.context.studyLevel = defaultStudyLevel;
    this.ensureStudyLevelMatchesSubsystem();
    this.cdr.detectChanges();
  }

  private inferSubsystemFromAcademicYearName(name: string): EducationSubsystem {
    const lowered = String(name).toLowerCase();
    if (lowered.includes('franco') || lowered.includes('français') || lowered.includes('francophone')) {
      return 'Francophone';
    }
    if (lowered.includes('anglo') || lowered.includes('english') || lowered.includes('anglophone')) {
      return 'Anglophone';
    }
    return 'Francophone';
  }

  private readErrorMessage(error: unknown, fallback: string): string {
    return String((error as { message?: string } | null)?.message ?? fallback);
  }

  private async presentToast(message: string, color: 'danger' | 'success' | 'warning'): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 2800,
      color,
      position: 'top',
    });

    await toast.present();
  }
}
