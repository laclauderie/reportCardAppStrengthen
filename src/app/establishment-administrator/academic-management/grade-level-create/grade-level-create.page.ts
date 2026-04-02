import { ChangeDetectorRef, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  AlertController,
  IonBadge,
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
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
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
  checkmarkCircleOutline,
  eyeOutline,
  informationCircleOutline,
  layersOutline,
  listOutline,
  refreshOutline,
  schoolOutline,
  shieldCheckmarkOutline,
} from 'ionicons/icons';
import { AcademicYearService } from '../../../services/academic-year.service';
import { GradeLevelsService } from '../../../services/grade-levels.service';
import { SmartAcademicSetupService } from '../../../services/smart-academic-setup.service';
import { SupabaseService } from '../../../services/supabase.service';
import { AcademicYearRow } from '../../../config/academic-year.types';
import {
  GradeLevelCreateInput,
  GradeLevelEducationSubsystem,
  GradeLevelRow,
  GradeLevelStudyLevel,
} from '../../../config/grade-level.types';
import { EducationSubsystem, StudyLevel } from '../../../config/academic-context.types';
import { SetupContextService } from '../../../services/setup-context.service';

type CreateMode = 'single' | 'bulk';
type SmartStudyLevel = StudyLevel;

type StudyLevelOption = {
  value: SmartStudyLevel;
  label: string;
  hint: string;
};

type PreviewRow = {
  name: string;
  code: string;
  is_terminal_class: boolean;
  cycle_stage: number;
  sort_order: number;
  existsAlready: boolean;
};

type UndoBatch = {
  rows: GradeLevelRow[];
  mode: CreateMode;
  createdAt: string;
};

const CONTEXT_STORAGE_KEY = 'rc_grade_level_create_context';

@Component({
  selector: 'app-grade-level-create',
  standalone: true,
  templateUrl: './grade-level-create.page.html',
  styleUrls: ['./grade-level-create.page.scss'],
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
    IonChip,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonItem,
    IonLabel,
    IonList,
    IonNote,
    IonSegment,
    IonSegmentButton,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    
    IonTitle,
    IonToolbar,
  ],
})
export class GradeLevelCreatePage implements OnInit {
  private readonly academicYearService = inject(AcademicYearService);
  private readonly gradeLevelsService = inject(GradeLevelsService);
  private readonly smartAcademicSetupService = inject(SmartAcademicSetupService);
  private readonly supabase = inject(SupabaseService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toastController = inject(ToastController);
  private readonly alertController = inject(AlertController);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly mode = signal<CreateMode>('single');
  readonly saving = signal(false);
  readonly loading = signal(false);
  readonly rollingBack = signal(false);
  readonly selectedTemplateIndex = signal(0);


  undoBatch: UndoBatch | null = null;

  academicYears: AcademicYearRow[] = [];
  existingRows: GradeLevelRow[] = [];

  setup = {
    academic_year_id: '',
    education_subsystem: 'Francophone' as GradeLevelEducationSubsystem,
    study_level: 'Primary' as SmartStudyLevel,
  };

  singleDraft = {
    name: '',
    code: '',
  };

  studyLevelOptions(): StudyLevelOption[] {
    return this.getStudyLevelOptionsForSubsystem(this.setup.education_subsystem);
  }

  previewRows(): PreviewRow[] {
    return this.buildPreviewRows();
  }

  singlePreviewRow(): PreviewRow | null {
    return this.buildSinglePreviewRow();
  }

  selectedAcademicYear(): AcademicYearRow | null {
    return this.academicYears.find((year) => year.id === this.setup.academic_year_id) ?? null;
  }

  constructor(
    private setupContext: SetupContextService
  ) {
    addIcons({
      alertCircleOutline,
      arrowBackOutline,
      checkmarkCircleOutline,
      eyeOutline,
      informationCircleOutline,
      layersOutline,
      listOutline,
      refreshOutline,
      schoolOutline,
      shieldCheckmarkOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    this.setupContext.getContext().subscribe((ctx) => {
      this.applySharedContext(ctx);
    });
    await this.loadContext();
  }

  async ionViewWillEnter(): Promise<void> {
    await this.loadExistingRows();
  }

  async loadContext(): Promise<void> {
    this.loading.set(true);
    try {
      const [years, rows] = await Promise.all([
        this.academicYearService.list(),
        this.gradeLevelsService.list(),
      ]);
      this.academicYears = years;
      this.existingRows = rows;

      const shared = this.setupContext.snapshot();
      const savedContext = this.readSavedContext();
      const queryAcademicYearId = String(this.route.snapshot.queryParamMap.get('academicYearId') ?? '').trim();
      const currentYear = years.find((year) => year.is_current) ?? years[0] ?? null;

      this.setup.academic_year_id =
        queryAcademicYearId ||
        shared.academicYearId ||
        savedContext.academic_year_id ||
        currentYear?.id ||
        '';

      this.setup.education_subsystem = this.normalizeSubsystem(
        shared.educationSubsystem ?? savedContext.education_subsystem ?? this.setup.education_subsystem
      );

      await this.forceStudyLevelForSubsystem(
        this.setup.education_subsystem,
        this.normalizeStudyLevel(
          shared.studyLevel ?? savedContext.study_level ?? this.setup.study_level,
          this.setup.education_subsystem
        )
      );

      this.selectedTemplateIndex.set(0);
      this.syncSingleDraftFromTemplate();
      this.pushSharedContext();
      this.persistContext();
    } catch (error) {
      await this.toast(this.readError(error, 'Unable to load academic setup.'), 'danger');
    } finally {
      this.loading.set(false);
    }
  }

  async loadExistingRows(): Promise<void> {
    try {
      this.existingRows = await this.gradeLevelsService.list();
    } catch {
      // keep current UI stable even when refresh fails
    }
  }

  goBack(): void {
    void this.router.navigate(['/establishment-admin/grade-levels']);
  }

  onModeChange(event: CustomEvent): void {
    this.mode.set((event.detail.value as CreateMode) || 'single');
  }

  async onAcademicYearChange(): Promise<void> {
    this.selectedTemplateIndex.set(0);
    this.syncSingleDraftFromTemplate();
    this.pushSharedContext();
    this.persistContext();
  }

  async onEducationSystemChange(): Promise<void> {
    this.setup.education_subsystem = this.normalizeSubsystem(this.setup.education_subsystem);
    await this.forceStudyLevelForSubsystem(
      this.setup.education_subsystem,
      this.normalizeStudyLevel(this.setup.study_level, this.setup.education_subsystem)
    );
    this.selectedTemplateIndex.set(0);
    this.syncSingleDraftFromTemplate();
    this.pushSharedContext();
    this.persistContext();
  }

  onStudyLevelChange(): void {
    this.setup.study_level = this.normalizeStudyLevel(this.setup.study_level, this.setup.education_subsystem);
    this.selectedTemplateIndex.set(0);
    this.syncSingleDraftFromTemplate();
    this.pushSharedContext();
    this.persistContext();
  }

  onTemplateChange(): void {
    this.syncSingleDraftFromTemplate();
  }

  onTemplateIndexChange(index: number): void {
    this.selectedTemplateIndex.set(Number(index ?? 0));
    this.onTemplateChange();
  }

  currentTemplates(): GradeLevelCreateInput[] {
    return this.smartAcademicSetupService.buildRecommendedGradeLevels({
      educationSubsystem: this.setup.education_subsystem as EducationSubsystem,
      studyLevel: this.setup.study_level,
    });
  }

  currentStudyLevelLabel(): string {
    return (
      this.studyLevelOptions().find((item) => item.value === this.setup.study_level)?.label ??
      this.setup.study_level
    );
  }

  currentStudyLevelHint(): string {
    return (
      this.studyLevelOptions().find((item) => item.value === this.setup.study_level)?.hint ?? ''
    );
  }

  singleCreateDisabled(): boolean {
    const preview = this.singlePreviewRow();
    return (
      this.saving() ||
      this.rollingBack() ||
      !this.setup.academic_year_id ||
      !preview ||
      preview.existsAlready ||
      !this.singleDraft.name.trim()
    );
  }

  bulkCreateDisabled(): boolean {
    return this.saving() || this.rollingBack() || !this.setup.academic_year_id || this.validBulkPreviewRows().length === 0;
  }

  validBulkPreviewRows(): PreviewRow[] {
    return this.previewRows().filter((row) => !row.existsAlready);
  }

  async createSingle(): Promise<void> {
    if (this.singleCreateDisabled()) return;

    const preview = this.singlePreviewRow();
    if (!preview) return;

    const confirmed = await this.confirmCreation('single', [preview]);
    if (!confirmed) return;

    this.saving.set(true);
    try {
      const createdRow = await this.gradeLevelsService.create(
        this.toCreateInput(preview, this.singleDraft.name.trim(), this.singleDraft.code.trim()),
      );
      await this.loadExistingRows();
      this.selectedTemplateIndex.set(0);
      this.syncSingleDraftFromTemplate();
      this.setUndoBatch([createdRow], 'single');
      this.persistContext();
      await this.toast('Grade level created. You can undo it below.', 'success');
    } catch (error) {
      await this.toast(this.readError(error, 'Unable to create grade level.'), 'danger');
    } finally {
      this.saving.set(false);
    }
  }

  async createBulk(): Promise<void> {
    const rows = this.validBulkPreviewRows();
    if (this.bulkCreateDisabled() || rows.length === 0) return;

    const confirmed = await this.confirmCreation('bulk', rows);
    if (!confirmed) return;

    this.saving.set(true);
    try {
      const createdRows: GradeLevelRow[] = [];
      for (const row of rows) {
        const created = await this.gradeLevelsService.create(this.toCreateInput(row, row.name, row.code));
        createdRows.push(created);
      }
      await this.loadExistingRows();
      this.setUndoBatch(createdRows, 'bulk');
      this.persistContext();
      await this.toast(`${createdRows.length} grade level(s) created. You can undo them below.`, 'success');
    } catch (error) {
      await this.toast(this.readError(error, 'Unable to create grade levels.'), 'danger');
      await this.loadExistingRows();
    } finally {
      this.saving.set(false);
    }
  }

  previewContextText(): string {
    const year = this.selectedAcademicYear();
    if (!year) {
      return 'Select or create an academic year first. The grade level setup uses the academic year as smart context.';
    }

    return `Preview for ${year.name} • ${this.setup.education_subsystem} • ${this.currentStudyLevelLabel()}`;
  }

  existingWarningText(): string {
    const count = this.previewRows().filter((row) => row.existsAlready).length;
    if (!count) return 'All suggested rows are new for this establishment.';
    return `${count} suggested row(s) already exist and will be skipped.`;
  }

  trackByPreviewName(_: number, row: PreviewRow): string {
    return `${row.code}-${row.name}`;
  }

  hasUndoBatch(): boolean {
    return !!this.undoBatch && Array.isArray(this.undoBatch.rows) && this.undoBatch.rows.length > 0;
  }

  undoRowCount(): number {
    return this.undoBatch?.rows?.length ?? 0;
  }

  undoModeLabel(): string {
    return this.undoBatch?.mode === 'single' ? 'single' : 'bulk';
  }

  undoPreviewRows(): GradeLevelRow[] {
    return this.undoBatch?.rows?.slice(0, 6) ?? [];
  }

  undoHasMoreThanPreview(): boolean {
    return this.undoRowCount() > 6;
  }

  undoExtraCount(): number {
    return Math.max(0, this.undoRowCount() - 6);
  }

  private async confirmCreation(mode: CreateMode, rows: PreviewRow[]): Promise<boolean> {
    const names = rows.map((row) => row.name);
    const previewText = names.slice(0, 6).join(', ');
    const extraCount = Math.max(0, names.length - 6);
    const actionText = mode === 'single' ? 'create this grade level' : `create ${rows.length} grade levels`;

    const alert = await this.alertController.create({
      header: mode === 'single' ? 'Confirm grade level creation' : 'Confirm bulk creation',
      message:
        extraCount > 0
          ? `You are about to ${actionText}: ${previewText}, and ${extraCount} more. You can undo right after creation.`
          : `You are about to ${actionText}: ${previewText}. You can undo right after creation.`,
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel',
        },
        {
          text: mode === 'single' ? 'Create' : 'Create all',
          role: 'confirm',
        },
      ],
    });

    await alert.present();
    const result = await alert.onDidDismiss();
    return result.role === 'confirm';
  }

  private setUndoBatch(rows: GradeLevelRow[], mode: CreateMode): void {
    this.undoBatch = {
      rows: [...rows],
      mode,
      createdAt: new Date().toISOString(),
    };
    setTimeout(() => this.scrollToUndoCard(), 120);
  }

  scrollToUndoCard(): void {
    const element = document.getElementById('grade-level-undo-card');
    if (!element) return;

    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async confirmUndo(): Promise<void> {
    if (!this.undoBatch?.rows.length || this.rollingBack()) return;

    const count = this.undoBatch.rows.length;
    const alert = await this.alertController.create({
      header: count === 1 ? 'Undo created grade level?' : 'Undo created grade levels?',
      message:
        count === 1
          ? 'This will remove the last created grade level when possible, or deactivate it when hard delete is not allowed. Continue?'
          : `This will roll back the last ${count} created grade levels when possible, or deactivate them when hard delete is not allowed. Continue?`,
      buttons: [
        {
          text: 'Keep',
          role: 'cancel',
        },
        {
          text: count === 1 ? 'Undo creation' : 'Undo all',
          role: 'confirm',
        },
      ],
    });

    await alert.present();
    const result = await alert.onDidDismiss();
    if (result.role === 'confirm') {
      await this.rollbackCreatedRows(this.undoBatch.rows);
    }
  }

  dismissUndoCard(): void {
    this.undoBatch = null;
  }

  private async rollbackCreatedRows(rows: GradeLevelRow[]): Promise<void> {
    if (!rows.length || this.rollingBack()) return;

    this.rollingBack.set(true);
    try {
      await this.tryDeleteCreatedRows(rows);
      await this.loadExistingRows();
      this.undoBatch = null;
      await this.toast(`${rows.length} grade level(s) rolled back.`, 'warning');
    } catch (error) {
      await this.toast(this.readError(error, 'Unable to roll back the created grade levels.'), 'danger');
    } finally {
      this.rollingBack.set(false);
    }
  }

  private async tryDeleteCreatedRows(rows: GradeLevelRow[]): Promise<void> {
    const establishmentId = this.resolveEstablishmentId(rows[0]?.establishment_id);
    const ids = rows.map((row) => row.id).filter(Boolean);

    if (!ids.length) return;

    try {
      const { error } = await this.supabase.client
        .from('grade_levels')
        .delete()
        .eq('establishment_id', establishmentId)
        .in('id', ids);

      if (error) throw error;
      return;
    } catch {
      for (const row of rows) {
        await this.gradeLevelsService.deactivate(row.id, false, establishmentId);
      }
    }
  }

  private resolveEstablishmentId(rowValue?: string): string {
    const value = String(rowValue ?? localStorage.getItem('rc_establishment_id') ?? '').trim();
    if (!value) throw new Error('No establishment selected');
    return value;
  }

  private buildPreviewRows(): PreviewRow[] {
    return this.currentTemplates().map((template, index) => {
      const code = String(template.code ?? '').trim();
      const existsAlready = this.gradeLevelExists(template.name, code);
      return {
        name: template.name,
        code,
        is_terminal_class: Boolean(template.is_terminal_class),
        cycle_stage: Number(template.cycle_stage ?? index + 1),
        sort_order: Number(template.sort_order ?? index + 1),
        existsAlready,
      };
    });
  }

  private buildSinglePreviewRow(): PreviewRow | null {
    const templates = this.currentTemplates();
    const selected = templates[this.selectedTemplateIndex()] ?? templates[0] ?? null;
    if (!selected) return null;

    const fallbackName = String(selected.name ?? '').trim();
    const fallbackCode = String(selected.code ?? '').trim();
    const name = this.singleDraft.name.trim() || fallbackName;
    const code = this.singleDraft.code.trim() || fallbackCode;

    return {
      name,
      code,
      is_terminal_class: Boolean(selected.is_terminal_class),
      cycle_stage: Number(selected.cycle_stage ?? this.selectedTemplateIndex() + 1),
      sort_order: Number(selected.sort_order ?? this.selectedTemplateIndex() + 1),
      existsAlready: this.gradeLevelExists(name, code),
    };
  }

  private async forceStudyLevelForSubsystem(
    subsystem: GradeLevelEducationSubsystem,
    preferredStudyLevel?: SmartStudyLevel | null
  ): Promise<void> {
    const allowed = this.getStudyLevelOptionsForSubsystem(subsystem).map((item) => item.value);
    const nextStudyLevel = allowed.includes((preferredStudyLevel ?? '') as SmartStudyLevel)
      ? (preferredStudyLevel as SmartStudyLevel)
      : (allowed[0] ?? 'Primary');

    this.setup.study_level = '__reset__' as SmartStudyLevel;
    this.cdr.detectChanges();
    await Promise.resolve();

    this.setup.study_level = nextStudyLevel;
    this.cdr.detectChanges();
  }

  private syncSingleDraftFromTemplate(): void {
    const selected = this.currentTemplates()[this.selectedTemplateIndex()] ?? this.currentTemplates()[0] ?? null;
    this.singleDraft.name = String(selected?.name ?? '');
    this.singleDraft.code = String(selected?.code ?? '');
  }

  private gradeLevelExists(name: string, code: string): boolean {
    const normalizedName = this.normalize(name);
    const normalizedCode = this.normalize(code);

    return this.existingRows.some((row) => {
      return (
        row.education_subsystem === this.setup.education_subsystem &&
        row.study_level === this.setup.study_level &&
        (this.normalize(row.name) === normalizedName || (!!normalizedCode && this.normalize(row.code ?? '') === normalizedCode))
      );
    });
  }

  private toCreateInput(row: PreviewRow, name: string, code: string): GradeLevelCreateInput {
    return {
      name: name.trim(),
      code: code.trim() || null,
      education_subsystem: this.setup.education_subsystem,
      study_level: this.setup.study_level as GradeLevelStudyLevel,
      cycle_stage: row.cycle_stage,
      sort_order: row.sort_order,
      is_terminal_class: row.is_terminal_class,
      is_active: true,
    };
  }

  private getStudyLevelOptionsForSubsystem(subsystem: EducationSubsystem): StudyLevelOption[] {
    switch (subsystem) {
      case 'Francophone':
        return [
          { value: 'Nursery', label: 'Maternelle', hint: 'Petite section, moyenne section, grande section' },
          { value: 'Primary', label: 'Primaire', hint: 'SIL, CP, CE1, CE2, CM1, CM2' },
          { value: 'Secondary', label: 'Secondaire', hint: '6e, 5e, 4e, 3e, 2nde, 1ère, Tle' },
          { value: 'Technical', label: 'Technique', hint: 'Enseignement technique et professionnel' },
        ];
      case 'Anglophone':
        return [
          { value: 'Nursery', label: 'Nursery', hint: 'Nursery 1, Nursery 2, Reception' },
          { value: 'Primary', label: 'Primary', hint: 'Class 1 to Class 6' },
          { value: 'Secondary', label: 'Secondary', hint: 'Form 1 to Upper Sixth' },
          { value: 'Technical', label: 'Technical', hint: 'Technical Year 1 to Technical Year 4' },
        ];
      default:
        return [
          { value: 'Nursery', label: 'Nursery / Maternelle', hint: 'Dual nursery ladder' },
          { value: 'Primary', label: 'Primary / Primaire', hint: 'Dual primary ladder' },
          { value: 'Secondary', label: 'Secondary / Secondaire', hint: 'Dual secondary ladder' },
          { value: 'Technical', label: 'Technical / Technique', hint: 'Dual technical ladder' },
          { value: 'University', label: 'University / Université', hint: 'Higher education ladder' },
          { value: 'Other', label: 'Other / Autre', hint: 'Generic staged ladder' },
        ];
    }
  }

  private applySharedContext(ctx: { academicYearId: string | null; educationSubsystem: string; studyLevel: string }): void {
    const nextAcademicYearId = String(ctx?.academicYearId ?? '').trim();
    const nextSubsystem = this.normalizeSubsystem(ctx?.educationSubsystem ?? this.setup.education_subsystem);
    const nextStudyLevel = this.normalizeStudyLevel(ctx?.studyLevel ?? this.setup.study_level, nextSubsystem);

    const academicYearChanged = !!nextAcademicYearId && nextAcademicYearId !== this.setup.academic_year_id;
    const subsystemChanged = nextSubsystem !== this.setup.education_subsystem;
    const studyLevelChanged = nextStudyLevel !== this.setup.study_level;

    if (!academicYearChanged && !subsystemChanged && !studyLevelChanged) return;

    if (academicYearChanged) this.setup.academic_year_id = nextAcademicYearId;
    if (subsystemChanged) this.setup.education_subsystem = nextSubsystem;
    if (subsystemChanged || studyLevelChanged) this.setup.study_level = nextStudyLevel as SmartStudyLevel;

    this.selectedTemplateIndex.set(0);
    this.syncSingleDraftFromTemplate();
  }

  private pushSharedContext(): void {
    this.setupContext.setContext({
      academicYearId: this.setup.academic_year_id || null,
      educationSubsystem: this.normalizeSubsystem(this.setup.education_subsystem),
      studyLevel: this.normalizeStudyLevel(this.setup.study_level, this.setup.education_subsystem),
    });
  }

  private normalizeSubsystem(value: string | null | undefined): GradeLevelEducationSubsystem {
    const raw = this.slug(value);
    if (raw === 'anglophone' || raw === 'anglo' || raw === 'english') return 'Anglophone';
    if (raw === 'bilingual' || raw === 'bilingue' || raw === 'fr-en' || raw === 'en-fr') return 'Bilingual';
    return 'Francophone';
  }

  private normalizeStudyLevel(
    value: string | null | undefined,
    _subsystem: GradeLevelEducationSubsystem
  ): SmartStudyLevel {
    const raw = this.slug(value);
    switch (raw) {
      case 'nursery':
      case 'maternelle':
        return 'Nursery';
      case 'secondary':
      case 'secondaire':
        return 'Secondary';
      case 'primary':
      case 'primaire':
      default:
        return 'Primary';
    }
  }

  private slug(value: string | null | undefined): string {
    return String(value ?? '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  private persistContext(): void {
    try {
      localStorage.setItem(
        CONTEXT_STORAGE_KEY,
        JSON.stringify({
          academic_year_id: this.setup.academic_year_id,
          education_subsystem: this.setup.education_subsystem,
          study_level: this.setup.study_level,
        })
      );
    } catch {
      // ignore device storage issues
    }
  }

  private readSavedContext(): Partial<typeof this.setup> {
    try {
      const raw = localStorage.getItem(CONTEXT_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed && typeof parsed === 'object' ? parsed as Partial<typeof this.setup> : {};
    } catch {
      return {};
    }
  }

  private normalize(value: string): string {
    return String(value ?? '').trim().toLowerCase();
  }

  private readError(error: unknown, fallback: string): string {
    return String((error as { message?: string } | null)?.message ?? fallback);
  }

  private async toast(message: string, color: 'success' | 'danger' | 'warning'): Promise<void> {
    const toast = await this.toastController.create({
      message,
      color,
      duration: 2600,
      position: 'top',
    });
    await toast.present();
  }
}
