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
  IonChip,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonRadio,
  IonRadioGroup,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToolbar,
  LoadingController,
  ToastController,
} from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  checkmarkCircleOutline,
  constructOutline,
  createOutline,
  schoolOutline,
  sparklesOutline,
} from 'ionicons/icons';
import { AcademicYearService } from '../../../services/academic-year.service';
import { AcademicStructureSetupService } from '../../../services/academic-structure-setup.service';
import { SetupContextService } from '../../../services/setup-context.service';
import { AcademicYearRow } from '../../../config/academic-year.types';
import {
  SETUP_WIZARD_DEFAULT_STUDY_LEVEL,
  SETUP_WIZARD_DEFAULT_SUBSYSTEM,
  SETUP_WIZARD_SUBSYSTEM_OPTIONS,
  getSetupWizardStudyLevelOptions,
} from '../../../config/setup-wizard.constant';
import {
  SetupWizardFormValue,
  SetupWizardPreviewBlock,
  SetupWizardPreviewGradeLevel,
  SetupWizardStudyLevel,
  SetupWizardStudyLevelOption,
} from '../../../config/setup-wizard.types';

@Component({
  selector: 'app-setup-wizard',
  templateUrl: './setup-wizard.page.html',
  styleUrls: ['./setup-wizard.page.scss'],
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
    IonChip,
    IonContent,
    IonHeader,
    IonIcon,
    IonItem,
    IonLabel,
    IonList,
    IonNote,
    IonRadio,
    IonRadioGroup,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
})
export class SetupWizardPage implements OnInit {
  private readonly router = inject(Router);
  private readonly toastController = inject(ToastController);
  private readonly loadingController = inject(LoadingController);
  private readonly academicYearService = inject(AcademicYearService);
  private readonly academicStructureSetupService = inject(AcademicStructureSetupService);
  private readonly setupContextService = inject(SetupContextService);

  loading = false;
  generating = false;
  previewLoading = false;
  errorMessage = '';
  step = 1;

  academicYears: AcademicYearRow[] = [];
  previewBlocks: SetupWizardPreviewBlock[] = [];
  previewUsesTemplateTable = false;

  form: SetupWizardFormValue = {
    educationSubsystem: SETUP_WIZARD_DEFAULT_SUBSYSTEM,
    studyLevels: [SETUP_WIZARD_DEFAULT_STUDY_LEVEL],
    academicYearId: null,
    replaceExisting: false,
  };

  readonly subsystemOptions = SETUP_WIZARD_SUBSYSTEM_OPTIONS;

  constructor() {
    addIcons({
      arrowBackOutline,
      checkmarkCircleOutline,
      constructOutline,
      createOutline,
      schoolOutline,
      sparklesOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    await this.initialize();
  }

  async ionViewWillEnter(): Promise<void> {
    await this.initialize(false);
  }

  get studyLevelOptions(): SetupWizardStudyLevelOption[] {
    return getSetupWizardStudyLevelOptions(this.form.educationSubsystem);
  }

  get canGoNext(): boolean {
    if (this.step === 1) return !!this.form.educationSubsystem;
    if (this.step === 2) return this.form.studyLevels.length > 0 && !!this.form.academicYearId;
    return false;
  }

  get canGenerate(): boolean {
    return !this.generating && this.form.studyLevels.length > 0 && !!this.form.academicYearId;
  }

  get selectedAcademicYearLabel(): string {
    return this.academicYears.find((year: AcademicYearRow) => year.id === this.form.academicYearId)?.name ?? 'No academic year selected';
  }

  trackBySubsystemOption = (_index: number, item: { value: string }): string => item.value;
  trackByStudyLevelOption = (_index: number, item: { value: string }): string => item.value;
  trackByAcademicYear = (_index: number, item: AcademicYearRow): string => item.id;
  trackByPreviewBlock = (_index: number, block: SetupWizardPreviewBlock): string => block.studyLevel;
  trackByPreviewGradeLevel = (_index: number, row: SetupWizardPreviewGradeLevel): string => row.code;

  async initialize(showLoading = true): Promise<void> {
    this.loading = showLoading;
    this.errorMessage = '';

    try {
      const ctx = this.setupContextService.snapshot();
      this.form.educationSubsystem =
        (ctx.educationSubsystem as SetupWizardFormValue['educationSubsystem']) || SETUP_WIZARD_DEFAULT_SUBSYSTEM;
      this.form.studyLevels = this.normalizeStudyLevels(ctx.studyLevels, ctx.studyLevel);
      this.form.academicYearId = ctx.academicYearId;

      this.academicYears = await this.academicYearService.list();
      if (!this.form.academicYearId && this.academicYears.length) {
        const currentYear = this.academicYears.find((row: AcademicYearRow) => row.is_current);
        this.form.academicYearId = currentYear ? currentYear.id : this.academicYears[0].id;
      }

      this.pushSharedContext();
      await this.refreshPreview();
    } catch (error) {
      this.errorMessage = this.asErrorMessage(error, 'Unable to load the setup wizard.');
    } finally {
      this.loading = false;
    }
  }

  private normalizeStudyLevel(value: string | null | undefined): SetupWizardStudyLevel {
    switch (String(value ?? '').trim()) {
      case 'Nursery':
        return 'Nursery';
      case 'Primary':
        return 'Primary';
      case 'Technical':
        return 'Technical';
      case 'Secondary':
      case 'Secondary1':
      case 'Secondary2':
      default:
        return 'Secondary';
    }
  }

  private normalizeStudyLevels(values: string[] | undefined, fallback?: string | null): SetupWizardStudyLevel[] {
    const allowed = getSetupWizardStudyLevelOptions(this.form.educationSubsystem).map((item) => item.value);
    const normalized = Array.from(
      new Set((Array.isArray(values) ? values : []).map((value) => this.normalizeStudyLevel(value)))
    ).filter((value) => allowed.includes(value));

    if (normalized.length) {
      return normalized;
    }

    const fallbackValue = this.normalizeStudyLevel(fallback);
    return allowed.includes(fallbackValue) ? [fallbackValue] : [allowed[0] ?? SETUP_WIZARD_DEFAULT_STUDY_LEVEL];
  }

  private pushSharedContext(): void {
    const primaryStudyLevel = this.form.studyLevels[0] ?? SETUP_WIZARD_DEFAULT_STUDY_LEVEL;

    this.setupContextService.setContext({
      academicYearId: this.form.academicYearId,
      educationSubsystem: this.form.educationSubsystem,
      studyLevel: primaryStudyLevel,
      studyLevels: this.form.studyLevels,
    });
  }

  async onSubsystemChanged(): Promise<void> {
    const allowed = this.studyLevelOptions.map((item: SetupWizardStudyLevelOption) => item.value);
    this.form.studyLevels = this.form.studyLevels.filter((item: SetupWizardStudyLevel) => allowed.includes(item));
    if (!this.form.studyLevels.length) {
      this.form.studyLevels = [allowed[0] ?? SETUP_WIZARD_DEFAULT_STUDY_LEVEL];
    }
    this.pushSharedContext();
    await this.refreshPreview();
  }

  async onAcademicYearChanged(): Promise<void> {
    this.pushSharedContext();
  }

  async toggleStudyLevel(level: SetupWizardStudyLevel, checked: boolean): Promise<void> {
    const next = new Set(this.form.studyLevels);
    if (checked) next.add(level);
    else next.delete(level);

    this.form.studyLevels = this.studyLevelOptions
      .map((item: SetupWizardStudyLevelOption) => item.value)
      .filter((item: SetupWizardStudyLevel) => next.has(item));

    this.pushSharedContext();
    await this.refreshPreview();
  }

  async next(): Promise<void> {
    if (!this.canGoNext) return;
    if (this.step === 2) {
      await this.refreshPreview();
    }
    this.step = Math.min(3, this.step + 1);
  }

  prev(): void {
    this.step = Math.max(1, this.step - 1);
  }

  async refreshPreview(): Promise<void> {
    this.previewLoading = true;
    this.errorMessage = '';
    try {
      const result = await this.academicStructureSetupService.preview(
        this.form.educationSubsystem,
        this.form.studyLevels
      );
      this.previewBlocks = result.blocks;
      this.previewUsesTemplateTable = result.usedTemplateTable;
    } catch (error) {
      this.previewBlocks = [];
      this.errorMessage = this.asErrorMessage(error, 'Unable to load the grade level preview.');
    } finally {
      this.previewLoading = false;
    }
  }

  async generate(): Promise<void> {
    if (!this.canGenerate) {
      this.errorMessage = 'Select an academic year and at least one study level before generating the structure.';
      await this.presentToast(this.errorMessage, 'warning');
      return;
    }

    const loader = await this.loadingController.create({
      message: 'Generating academic structure…',
    });

    this.generating = true;
    this.errorMessage = '';
    await loader.present();

    try {
      this.pushSharedContext();
      const result = await this.academicStructureSetupService.generate(this.form);
      const message = result.createdCount
        ? `${result.createdCount} grade level(s) generated successfully.`
        : 'No new grade levels were generated.';
      await this.presentToast(message, 'success');
      await this.router.navigate(['/establishment-admin/grade-levels']);
    } catch (error) {
      this.errorMessage = this.asErrorMessage(error, 'Unable to generate the academic structure.');
      await this.presentToast(this.errorMessage, 'danger');
    } finally {
      this.generating = false;
      await loader.dismiss();
    }
  }

  async goToAcademicYears(): Promise<void> {
    await this.router.navigate(['/establishment-admin/academic-years']);
  }

  private asErrorMessage(error: unknown, fallback: string): string {
    const message = String((error as Error | null)?.message ?? '').trim();
    return message || fallback;
  }

  private async presentToast(message: string, color: 'success' | 'danger' | 'warning' = 'success'): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 2800,
      color,
      position: 'top',
    });
    await toast.present();
  }

  goToDashboard(): void {
    this.router.navigateByUrl('/establishment-admin/dashboard');
  }
}
