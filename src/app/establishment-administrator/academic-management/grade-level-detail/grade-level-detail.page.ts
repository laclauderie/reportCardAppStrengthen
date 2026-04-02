import { Component, OnInit, computed, inject, signal } from '@angular/core';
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
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular/standalone';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  arrowBackOutline,
  bookOutline,
  calendarOutline,
  checkmarkCircleOutline,
  eyeOutline,
  pricetagOutline,
  saveOutline,
  schoolOutline,
  trashOutline,
  warningOutline,
} from 'ionicons/icons';
import { GradeLevelDeleteResult, GradeLevelsService } from '../../../services/grade-levels.service';
import { AcademicYearService } from '../../../services/academic-year.service';
import { AcademicPeriodService } from '../../../services/academic-period.service';
import {
  GradeLevelRow,
  GradeLevelUpdatePatch,
  GradeLevelEducationSubsystem,
  GradeLevelStudyLevel,
} from '../../../config/grade-level.types';
import {
  GRADE_LEVEL_CYCLE_STAGE_OPTIONS_BY_STUDY_LEVEL,
  GRADE_LEVEL_STUDY_LEVEL_OPTIONS_BY_SUBSYSTEM,
  GRADE_LEVEL_SUBSYSTEMS,
  GradeLevelOption,
} from '../../../config/grade-level.constant';
import { AcademicYearRow } from '../../../config/academic-year.types';
import { AcademicPeriodRow } from '../../../config/academic-period.types';

type DetailTab = 'overview' | 'edit';
type SmartTemplateRow = { name: string; code: string | null; is_terminal_class: boolean; hint: string };
type RemovalMode = 'single' | 'bulk';

@Component({
  selector: 'app-grade-level-detail',
  standalone: true,
  templateUrl: './grade-level-detail.page.html',
  styleUrls: ['./grade-level-detail.page.scss'],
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
    IonCheckbox,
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
export class GradeLevelDetailPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly service = inject(GradeLevelsService);
  private readonly academicYearService = inject(AcademicYearService);
  private readonly academicPeriodService = inject(AcademicPeriodService);
  private readonly toastController = inject(ToastController);

  readonly subsystems = GRADE_LEVEL_SUBSYSTEMS;
  readonly activeTab = signal<DetailTab>('overview');

  row: GradeLevelRow | null = null;
  originalRow: GradeLevelRow | null = null;
  form: GradeLevelUpdatePatch = {};

  currentAcademicYear: AcademicYearRow | null = null;
  currentAcademicPeriod: AcademicPeriodRow | null = null;
  allRows: GradeLevelRow[] = [];

  loading = false;
  saving = false;
  togglingStatus = false;
  removingSingle = false;
  removingBulk = false;
  removalMode: RemovalMode | null = null;

  constructor() {
    addIcons({
      alertCircleOutline,
      arrowBackOutline,
      bookOutline,
      calendarOutline,
      checkmarkCircleOutline,
      eyeOutline,
      pricetagOutline,
      saveOutline,
      schoolOutline,
      trashOutline,
      warningOutline,
    });
  }

  get id(): string {
    return String(this.route.snapshot.paramMap.get('id') ?? '').trim();
  }

  readonly formChanged = computed(() => {
    if (!this.originalRow) return false;
    return (
      this.normalizeText(this.form.name) !== this.normalizeText(this.originalRow.name) ||
      this.normalizeText(this.form.code) !== this.normalizeText(this.originalRow.code) ||
      this.normalizeText(this.form.education_subsystem) !== this.normalizeText(this.originalRow.education_subsystem) ||
      this.normalizeText(this.form.study_level) !== this.normalizeText(this.originalRow.study_level) ||
      Number(this.form.cycle_stage ?? 1) !== Number(this.originalRow.cycle_stage ?? 1) ||
      Number(this.form.sort_order ?? 1) !== Number(this.originalRow.sort_order ?? 1) ||
      Boolean(this.form.is_terminal_class) !== Boolean(this.originalRow.is_terminal_class) ||
      Boolean(this.form.is_active) !== Boolean(this.originalRow.is_active)
    );
  });

  readonly isValid = computed(() => String(this.form.name ?? '').trim().length > 0);

  ngOnInit(): void {
    void this.load();
  }

  ionViewWillEnter(): void {
    void this.load();
  }

  availableStudyLevelOptions(): GradeLevelOption[] {
    const subsystem = (this.form.education_subsystem ?? this.row?.education_subsystem ?? 'Anglophone') as GradeLevelEducationSubsystem;
    return GRADE_LEVEL_STUDY_LEVEL_OPTIONS_BY_SUBSYSTEM[subsystem] ?? [];
  }

  smartTrack(): SmartTemplateRow[] {
    const subsystem = (this.form.education_subsystem ?? this.row?.education_subsystem ?? 'Anglophone') as GradeLevelEducationSubsystem;
    const studyLevel = (this.form.study_level ?? this.row?.study_level ?? 'Primary') as GradeLevelStudyLevel;
    return this.buildSmartTemplates(subsystem, studyLevel);
  }

  removableGroupRows(): GradeLevelRow[] {
    if (!this.row) return [];
    return this.allRows
      .filter((item) => item.education_subsystem === this.row?.education_subsystem)
      .filter((item) => item.study_level === this.row?.study_level)
      .sort(
        (a, b) =>
          Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0) ||
          String(a.name).localeCompare(String(b.name))
      );
  }

  removableGroupPreview(): GradeLevelRow[] {
    return this.removableGroupRows().slice(0, 6);
  }

  removableGroupExtraCount(): number {
    return Math.max(0, this.removableGroupRows().length - this.removableGroupPreview().length);
  }

  canRemoveBulk(): boolean {
    return this.removableGroupRows().length > 1;
  }

  hasRemovalReview(): boolean {
    return !!this.removalMode;
  }

  pendingRemovalRows(): GradeLevelRow[] {
    if (!this.removalMode) return [];
    if (this.removalMode === 'single') return this.row ? [this.row] : [];
    return this.removableGroupRows();
  }

  pendingRemovalPreview(): GradeLevelRow[] {
    return this.pendingRemovalRows().slice(0, 6);
  }

  pendingRemovalExtraCount(): number {
    return Math.max(0, this.pendingRemovalRows().length - this.pendingRemovalPreview().length);
  }

  pendingRemovalTitle(): string {
    return this.removalMode === 'bulk' ? 'Delete the whole ladder' : 'Delete this saved grade level';
  }

  pendingRemovalButtonLabel(): string {
    return this.removalMode === 'bulk' ? 'Delete ladder now' : 'Delete grade level now';
  }

  pendingRemovalSummary(): string {
    const rows = this.pendingRemovalRows();
    if (!rows.length) return 'No saved row is currently selected for deletion.';
    return this.removalMode === 'bulk'
      ? `This will target ${rows.length} saved grade levels for ${this.row?.education_subsystem ?? '—'} / ${this.studyLevelLabel()}.`
      : `This will target only ${rows[0]?.name ?? 'the selected grade level'}.`;
  }

  async load(): Promise<void> {
    if (!this.id) return;

    this.loading = true;

    try {
      const [result, year, allRows] = await Promise.all([
        this.service.getById(this.id),
        this.academicYearService.getCurrent(),
        this.service.list().catch(() => []),
      ]);

      this.row = result;
      this.originalRow = result ? { ...result } : null;
      this.currentAcademicYear = year;
      this.allRows = Array.isArray(allRows) ? allRows : [];
      this.removalMode = null;

      if (year?.id) {
        this.currentAcademicPeriod = await this.academicPeriodService.getCurrent(undefined, year.id);
      } else {
        this.currentAcademicPeriod = null;
      }

      if (this.row) {
        this.form = {
          ...this.row,
          name: this.row.name ?? '',
          code: this.row.code ?? '',
          education_subsystem: this.row.education_subsystem,
          study_level: this.row.study_level,
          cycle_stage: Number(this.row.cycle_stage ?? 1),
          sort_order: Number(this.row.sort_order ?? 1),
          is_terminal_class: Boolean(this.row.is_terminal_class),
          is_active: Boolean(this.row.is_active),
        };
      }
    } catch (error) {
      await this.toast(this.errorMessage(error, 'Unable to load grade level.'), 'danger');
    } finally {
      this.loading = false;
    }
  }

  setTab(tab: DetailTab): void {
    this.activeTab.set(tab);
  }

  onTabChange(event: CustomEvent): void {
    this.activeTab.set((event.detail.value as DetailTab) ?? 'overview');
  }

  goBack(): void {
    void this.router.navigate(['/establishment-admin/grade-levels']);
  }

  onSubsystemChange(): void {
    const options = this.availableStudyLevelOptions();
    const current = String(this.form.study_level ?? '');
    if (!options.some((entry) => entry.value === current)) {
      this.form.study_level = options[0]?.value;
    }

    const study = this.form.study_level as GradeLevelStudyLevel;
    this.form.cycle_stage =
      GRADE_LEVEL_CYCLE_STAGE_OPTIONS_BY_STUDY_LEVEL[study]?.[0]?.value ??
      Number(this.form.cycle_stage ?? 1);
  }

  applySuggestedTemplate(row: SmartTemplateRow, index: number): void {
    this.form.name = row.name;
    this.form.code = row.code;
    this.form.is_terminal_class = row.is_terminal_class;
    this.form.sort_order = index + 1;
  }

  async save(): Promise<void> {
    if (!this.row || this.saving) return;

    const name = String(this.form.name ?? '').trim();
    if (!name) {
      await this.toast('Grade level name is required.', 'warning');
      return;
    }

    this.saving = true;
    try {
      this.row = await this.service.update(this.row.id, {
        name,
        code: String(this.form.code ?? '').trim() || null,
        education_subsystem: this.form.education_subsystem || undefined,
        study_level: this.form.study_level || undefined,
        cycle_stage: Number(this.form.cycle_stage ?? 1),
        sort_order: Number(this.form.sort_order ?? 1),
        is_terminal_class: Boolean(this.form.is_terminal_class),
        is_active: Boolean(this.form.is_active),
      });

      this.originalRow = this.row ? { ...this.row } : null;
      this.form = this.row ? { ...this.row } : {};
      await this.toast('Grade level updated.', 'success');
      this.activeTab.set('overview');
      await this.load();
    } catch (error) {
      await this.toast(this.errorMessage(error, 'Unable to update grade level.'), 'danger');
    } finally {
      this.saving = false;
    }
  }

  async toggleActive(): Promise<void> {
    if (!this.row || this.togglingStatus) return;

    this.togglingStatus = true;
    try {
      this.row = await this.service.deactivate(this.row.id, !this.row.is_active);

      if (this.row) {
        this.form.is_active = this.row.is_active;
        this.originalRow = { ...this.row };
      }

      await this.toast(this.row?.is_active ? 'Grade level activated.' : 'Grade level deactivated.', 'success');
      await this.load();
    } catch (error) {
      await this.toast(this.errorMessage(error, 'Unable to change status.'), 'danger');
    } finally {
      this.togglingStatus = false;
    }
  }

  reviewSingleRemoval(): void {
    if (!this.row || this.removingSingle || this.removingBulk) return;
    this.removalMode = 'single';
  }

  reviewBulkRemoval(): void {
    if (!this.canRemoveBulk() || this.removingSingle || this.removingBulk) return;
    this.removalMode = 'bulk';
  }

  cancelRemovalReview(): void {
    this.removalMode = null;
  }

  async confirmReviewedRemoval(): Promise<void> {
    if (this.removalMode === 'single') {
      await this.removeSingle();
      return;
    }
    if (this.removalMode === 'bulk') {
      await this.removeBulk();
    }
  }

  async removeSingle(): Promise<void> {
    if (!this.row || this.removingSingle) return;
    this.removingSingle = true;

    try {
      const result = await this.service.delete(this.row.id);
      await this.toast(this.removalMessage('single', result), result.fallbackDeactivated ? 'warning' : 'success');
      void this.router.navigate(['/establishment-admin/grade-levels']);
    } catch (error) {
      await this.toast(this.errorMessage(error, 'Unable to remove this grade level.'), 'danger');
    } finally {
      this.removingSingle = false;
    }
  }

  async removeBulk(): Promise<void> {
    if (!this.row || this.removingBulk) return;
    this.removingBulk = true;

    try {
      const result = await this.service.deleteLadder(this.row.education_subsystem, this.row.study_level);
      await this.toast(this.removalMessage('bulk', result), result.fallbackDeactivated ? 'warning' : 'success');
      void this.router.navigate(['/establishment-admin/grade-levels']);
    } catch (error) {
      await this.toast(this.errorMessage(error, 'Unable to remove the selected ladder.'), 'danger');
    } finally {
      this.removingBulk = false;
    }
  }

  smartContextNote(): string {
    const year = this.currentAcademicYear?.name ?? 'No current academic year';
    const period = this.currentAcademicPeriod?.name ?? 'No current academic period';
    return `Operational context: ${year} • ${period}. This grade level remains shared master data for the establishment; it is not versioned per academic year or period in the current backend.`;
  }

  studyLevelLabel(): string {
    const subsystem = (this.row?.education_subsystem ?? 'Anglophone') as GradeLevelEducationSubsystem;
    const study = (this.row?.study_level ?? 'Primary') as GradeLevelStudyLevel;
    const option = (GRADE_LEVEL_STUDY_LEVEL_OPTIONS_BY_SUBSYSTEM[subsystem] ?? []).find((entry) => entry.value === study);
    return option?.label ?? study;
  }

  private removalMessage(mode: RemovalMode, result: GradeLevelDeleteResult): string {
    if (result.fallbackDeactivated) {
      return mode === 'single'
        ? 'Delete was blocked by the current backend policy, so the grade level was deactivated instead.'
        : `Delete was blocked by the current backend policy, so ${result.removedCount} grade levels were deactivated instead.`;
    }

    return mode === 'single'
      ? 'Grade level deleted from the database.'
      : `${result.removedCount} grade levels deleted from the database.`;
  }

  private buildSmartTemplates(
    subsystem: GradeLevelEducationSubsystem,
    studyLevel: GradeLevelStudyLevel
  ): SmartTemplateRow[] {
    const map: Record<string, SmartTemplateRow[]> = {
      'Francophone:Nursery': [
        { name: 'Petite Section', code: 'PS', is_terminal_class: false, hint: 'Début de la maternelle' },
        { name: 'Moyenne Section', code: 'MS', is_terminal_class: false, hint: 'Cycle moyen de la maternelle' },
        { name: 'Grande Section', code: 'GS', is_terminal_class: true, hint: 'Fin de la maternelle' },
      ],
      'Francophone:Primary': [
        { name: 'SIL', code: 'SIL', is_terminal_class: false, hint: 'Section d’Initiation au Langage' },
        { name: 'CP', code: 'CP', is_terminal_class: false, hint: 'Cours préparatoire' },
        { name: 'CE1', code: 'CE1', is_terminal_class: false, hint: 'Cours élémentaire 1' },
        { name: 'CE2', code: 'CE2', is_terminal_class: false, hint: 'Cours élémentaire 2' },
        { name: 'CM1', code: 'CM1', is_terminal_class: false, hint: 'Cours moyen 1' },
        { name: 'CM2', code: 'CM2', is_terminal_class: true, hint: 'Fin du primaire' },
      ],
      'Francophone:Secondary': [
        { name: '6e', code: '6E', is_terminal_class: false, hint: 'Entrée au secondaire' },
        { name: '5e', code: '5E', is_terminal_class: false, hint: 'Deuxième année collège' },
        { name: '4e', code: '4E', is_terminal_class: false, hint: 'Troisième année collège' },
        { name: '3e', code: '3E', is_terminal_class: false, hint: 'Classe d’examen BEPC' },
        { name: '2nde', code: '2NDE', is_terminal_class: false, hint: 'Début du second cycle' },
        { name: '1ère', code: '1ERE', is_terminal_class: false, hint: 'Avant-terminale' },
        { name: 'Terminale', code: 'TLE', is_terminal_class: true, hint: 'Classe d’examen baccalauréat' },
      ],
      'Francophone:Technical': [
        { name: '1ère Année', code: '1A', is_terminal_class: false, hint: 'Début du technique' },
        { name: '2e Année', code: '2A', is_terminal_class: false, hint: 'Deuxième année technique' },
        { name: '3e Année', code: '3A', is_terminal_class: false, hint: 'Troisième année technique' },
        { name: '4e Année', code: '4A', is_terminal_class: false, hint: 'Quatrième année technique' },
        { name: '5e Année', code: '5A', is_terminal_class: false, hint: 'Cinquième année technique' },
        { name: '1ère Technique', code: '1T', is_terminal_class: false, hint: 'Avant-terminale technique' },
        { name: 'Terminale Technique', code: 'TT', is_terminal_class: true, hint: 'Terminale technique' },
      ],
      'Anglophone:Nursery': [
        { name: 'Nursery 1', code: 'N1', is_terminal_class: false, hint: 'Entry nursery' },
        { name: 'Nursery 2', code: 'N2', is_terminal_class: false, hint: 'Middle nursery' },
        { name: 'Nursery 3', code: 'N3', is_terminal_class: true, hint: 'Final nursery level' },
      ],
      'Anglophone:Primary': [
        { name: 'Class 1', code: 'C1', is_terminal_class: false, hint: 'Primary entry level' },
        { name: 'Class 2', code: 'C2', is_terminal_class: false, hint: 'Primary level 2' },
        { name: 'Class 3', code: 'C3', is_terminal_class: false, hint: 'Primary level 3' },
        { name: 'Class 4', code: 'C4', is_terminal_class: false, hint: 'Primary level 4' },
        { name: 'Class 5', code: 'C5', is_terminal_class: false, hint: 'Primary level 5' },
        { name: 'Class 6', code: 'C6', is_terminal_class: true, hint: 'Final primary level' },
      ],
      'Anglophone:Secondary': [
        { name: 'Form 1', code: 'F1', is_terminal_class: false, hint: 'Secondary entry level' },
        { name: 'Form 2', code: 'F2', is_terminal_class: false, hint: 'Secondary level 2' },
        { name: 'Form 3', code: 'F3', is_terminal_class: false, hint: 'Secondary level 3' },
        { name: 'Form 4', code: 'F4', is_terminal_class: false, hint: 'Secondary level 4' },
        { name: 'Form 5', code: 'F5', is_terminal_class: false, hint: 'O-Level exam class' },
        { name: 'Lower Sixth', code: 'L6', is_terminal_class: false, hint: 'Advanced level first year' },
        { name: 'Upper Sixth', code: 'U6', is_terminal_class: true, hint: 'A-Level exam class' },
      ],
      'Anglophone:Technical': [
        { name: 'Technical Form 1', code: 'TF1', is_terminal_class: false, hint: 'Technical entry level' },
        { name: 'Technical Form 2', code: 'TF2', is_terminal_class: false, hint: 'Technical level 2' },
        { name: 'Technical Form 3', code: 'TF3', is_terminal_class: false, hint: 'Technical level 3' },
        { name: 'Technical Form 4', code: 'TF4', is_terminal_class: false, hint: 'Technical level 4' },
        { name: 'Technical Form 5', code: 'TF5', is_terminal_class: false, hint: 'Technical exam class' },
        { name: 'Tech Lower Sixth', code: 'TL6', is_terminal_class: false, hint: 'Advanced technical first year' },
        { name: 'Tech Upper Sixth', code: 'TU6', is_terminal_class: true, hint: 'Advanced technical exam class' },
      ],
    };

    const direct = map[`${subsystem}:${studyLevel}`];
    if (direct?.length) return direct;
    if (subsystem === 'Bilingual') {
      const fallback = studyLevel === 'Nursery' || studyLevel === 'Primary' ? 'Francophone' : 'Anglophone';
      return this.buildSmartTemplates(fallback as GradeLevelEducationSubsystem, studyLevel);
    }
    return [];
  }

  private normalizeText(value: unknown): string {
    return String(value ?? '').trim();
  }

  private errorMessage(error: unknown, fallback: string): string {
    return String((error as { message?: string } | null)?.message ?? fallback);
  }

  private async toast(message: string, color: 'danger' | 'success' | 'warning'): Promise<void> {
    const notice = await this.toastController.create({
      message,
      duration: 3200,
      color,
      position: 'top',
    });
    await notice.present();
  }
}
