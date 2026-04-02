import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  AlertController,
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
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  copyOutline,
  lockClosedOutline,
  lockOpenOutline,
  refreshOutline,
  saveOutline,
  trashOutline,
} from 'ionicons/icons';
import { AcademicPeriodDraft, AcademicPeriodService } from '../../../services/academic-period.service';
import { AcademicYearService } from '../../../services/academic-year.service';
import { AcademicPeriodRow, AcademicPeriodUpdatePatch, AcademicPeriodType } from '../../../config/academic-period.types';
import { AcademicYearRow } from '../../../config/academic-year.types';
import { ACADEMIC_PERIOD_TYPE_LABELS } from '../../../config/academic-period.constant';
import { EducationSubsystem, StudyLevel } from '../../../config/academic-context.types';

@Component({
  selector: 'app-academic-period-detail',
  templateUrl: './academic-period-detail.page.html',
  styleUrls: ['./academic-period-detail.page.scss'],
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
export class AcademicPeriodDetailPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly service = inject(AcademicPeriodService);
  private readonly academicYearService = inject(AcademicYearService);
  private readonly loadingController = inject(LoadingController);
  private readonly toastController = inject(ToastController);
  private readonly alertController = inject(AlertController);

  academicYears: AcademicYearRow[] = [];
  academicPeriod: AcademicPeriodRow | null = null;
  form: AcademicPeriodUpdatePatch = {};
  previewItems: AcademicPeriodDraft[] = [];
  deleting = false;

  deleteDialogOpen = false;
  deleteDialogMode: 'single' | 'bulk' = 'single';
  deleteDialogTitle = '';
  deleteDialogMessage = '';
  deleteDialogAccent: 'danger' | 'warning' = 'danger';
  deleteDialogConfirmLabel = 'Delete';

  context: { educationSubsystem: EducationSubsystem; studyLevel: StudyLevel } = {
    educationSubsystem: 'Anglophone',
    studyLevel: 'Secondary',
  };

  selectedPreviewIndex = 0;
  loading = false;
  previewLoading = false;
  saving = false;
  notFound = false;

  constructor() {
    addIcons({
      arrowBackOutline,
      copyOutline,
      lockClosedOutline,
      lockOpenOutline,
      refreshOutline,
      saveOutline,
      trashOutline,
    });
  }

  get periodId(): string {
    return String(this.route.snapshot.paramMap.get('id') ?? '').trim();
  }

  get studyLevelOptions(): Array<{ value: StudyLevel; label: string }> {
    return this.getStudyLevelOptionsForSubsystem(this.context.educationSubsystem);
  }

  get displayLifecycleLabel(): string {
    const locked = Boolean(this.form.is_locked);
    const published = Boolean(this.form.is_published);
    const finalized = Boolean(this.form.is_finalized);
    const current = Boolean(this.form.is_current);

    if (locked) return 'Locked';
    if (published) return 'Published';
    if (finalized) return 'Finalized';
    if (current) return 'Current';
    return 'Planned';
  }

  async ngOnInit(): Promise<void> {
    await this.loadAcademicYears();
    await this.loadAcademicPeriod();
  }

  ionViewWillEnter(): void {
    void this.loadAcademicPeriod();
  }

  async loadAcademicYears(): Promise<void> {
    try {
      this.academicYears = await this.academicYearService.list();
    } catch {
      // Keep page usable even if labels fail to load.
    }
  }

  async loadAcademicPeriod(): Promise<void> {
    if (!this.periodId) {
      this.notFound = true;
      return;
    }

    this.loading = true;
    this.notFound = false;

    try {
      this.academicPeriod = await this.service.getById(this.periodId);
      this.notFound = !this.academicPeriod;

      if (this.academicPeriod) {
        this.form = {
          academic_year_id: this.academicPeriod.academic_year_id,
          name: this.academicPeriod.name,
          period_type: this.academicPeriod.period_type,
          sort_order: this.academicPeriod.sort_order,
          start_date: this.academicPeriod.start_date,
          end_date: this.academicPeriod.end_date,
          is_current: this.academicPeriod.is_current,
          is_locked: this.academicPeriod.is_locked,
          is_finalized: this.academicPeriod.is_finalized,
          is_published: this.academicPeriod.is_published,
        };

        this.context = this.inferContextFromPeriod(this.academicPeriod);
        this.ensureStudyLevelMatchesSubsystem();
        await this.refreshPreview();
      }
    } catch (error) {
      await this.presentToast(this.readErrorMessage(error, 'Unable to load academic period.'), 'danger');
    } finally {
      this.loading = false;
    }
  }

  async onAcademicYearChanged(): Promise<void> {
    await this.refreshPreview();
  }

  async onSubsystemChanged(): Promise<void> {
    this.ensureStudyLevelMatchesSubsystem();
    await this.refreshPreview();
  }

  async onStudyLevelChanged(): Promise<void> {
    await this.refreshPreview();
  }

  async refreshPreview(): Promise<void> {
    const academicYearId = String(this.form.academic_year_id ?? '').trim();
    this.previewItems = [];

    if (!academicYearId) return;

    this.previewLoading = true;
    try {
      const preview = await this.service.previewPlan({
        academic_year_id: academicYearId,
        education_subsystem: this.context.educationSubsystem,
        study_level: this.context.studyLevel,
        replace_existing: false,
      });

      this.previewItems = Array.isArray(preview?.items) ? preview.items : [];
      const currentSort = Number(this.form.sort_order ?? 1);
      const matchingIndex = this.previewItems.findIndex((item) => Number(item.sortOrder) === currentSort);
      this.selectedPreviewIndex = matchingIndex >= 0 ? matchingIndex : 0;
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

    this.form = {
      ...this.form,
      name: suggestion.name,
      period_type: suggestion.periodType as AcademicPeriodType,
      sort_order: Number(suggestion.sortOrder ?? index + 1),
      start_date: suggestion.startDate ?? null,
      end_date: suggestion.endDate ?? null,
      is_current: Boolean(suggestion.isCurrent ?? suggestion.sortOrder === 1),
    };
  }

  academicYearName(academicYearId?: string): string {
    return this.academicYears.find((year) => year.id === academicYearId)?.name ?? 'Unknown year';
  }

  typeLabel(value: AcademicPeriodType | string | null | undefined): string {
    const key = String(value ?? '') as AcademicPeriodType;
    return ACADEMIC_PERIOD_TYPE_LABELS[key] ?? String(value ?? '-');
  }

  formatDate(value?: string | null): string {
    if (!value) return '-';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString();
  }

  goBack(): void {
    void this.router.navigate(['/establishment-admin/academic-periods'], {
      queryParams: { academicYearId: this.form.academic_year_id || undefined },
    });
  }

  async save(): Promise<void> {
    if (!this.academicPeriod) return;

    const validationMessage = this.validate();
    if (validationMessage) {
      await this.presentToast(validationMessage, 'warning');
      return;
    }

    this.saving = true;
    const loader = await this.loadingController.create({ message: 'Saving changes...' });
    await loader.present();

    try {
      this.academicPeriod = await this.service.update(this.academicPeriod.id, {
        academic_year_id: String(this.form.academic_year_id),
        name: String(this.form.name ?? '').trim(),
        period_type: this.form.period_type,
        sort_order: Number(this.form.sort_order),
        start_date: this.form.start_date ?? null,
        end_date: this.form.end_date ?? null,
        is_current: Boolean(this.form.is_current),
        is_locked: Boolean(this.form.is_locked),
        is_finalized: Boolean(this.form.is_finalized),
        is_published: Boolean(this.form.is_published),
      });

      this.form = {
        academic_year_id: this.academicPeriod.academic_year_id,
        name: this.academicPeriod.name,
        period_type: this.academicPeriod.period_type,
        sort_order: this.academicPeriod.sort_order,
        start_date: this.academicPeriod.start_date,
        end_date: this.academicPeriod.end_date,
        is_current: this.academicPeriod.is_current,
        is_locked: this.academicPeriod.is_locked,
        is_finalized: this.academicPeriod.is_finalized,
        is_published: this.academicPeriod.is_published,
      };

      await this.presentToast('Academic period updated.', 'success');
    } catch (error) {
      await this.presentToast(this.readErrorMessage(error, 'Unable to update academic period.'), 'danger');
    } finally {
      this.saving = false;
      await loader.dismiss();
    }
  }

  async setCurrent(): Promise<void> {
    if (!this.academicPeriod) return;

    try {
      this.academicPeriod = await this.service.setCurrent(this.academicPeriod.id);
      this.form.is_current = true;
      await this.presentToast('Academic period set as current.', 'success');
    } catch (error) {
      await this.presentToast(this.readErrorMessage(error, 'Unable to set period as current.'), 'danger');
    }
  }

  async deleteSingle(): Promise<void> {
    if (!this.academicPeriod || this.deleting) return;

    this.openDeleteDialog({
      mode: 'single',
      title: 'Delete academic period',
      message: `This will permanently delete ${this.academicPeriod.name}. This action cannot be undone.`,
      confirmLabel: 'Delete period',
      accent: 'danger',
    });
  }

  async deleteBulkForAcademicYear(): Promise<void> {
    const academicYearId = String(this.form.academic_year_id ?? '').trim();
    if (!academicYearId || this.deleting) {
      return;
    }

    const yearName = this.academicYearName(academicYearId);
    this.openDeleteDialog({
      mode: 'bulk',
      title: 'Delete all academic periods for this year',
      message: `This will permanently delete every academic period linked to ${yearName}. This action cannot be undone.`,
      confirmLabel: 'Delete all',
      accent: 'warning',
    });
  }

  closeDeleteDialog(): void {
    if (this.deleting) return;
    this.deleteDialogOpen = false;
  }

  async confirmDeleteDialog(): Promise<void> {
    if (this.deleting) return;

    if (this.deleteDialogMode === 'single') {
      await this.executeSingleDelete();
      return;
    }

    await this.executeBulkDelete();
  }

  private openDeleteDialog(config: {
    mode: 'single' | 'bulk';
    title: string;
    message: string;
    confirmLabel: string;
    accent: 'danger' | 'warning';
  }): void {
    this.deleteDialogMode = config.mode;
    this.deleteDialogTitle = config.title;
    this.deleteDialogMessage = config.message;
    this.deleteDialogConfirmLabel = config.confirmLabel;
    this.deleteDialogAccent = config.accent;
    this.deleteDialogOpen = true;
  }

  private async executeSingleDelete(): Promise<void> {
    if (!this.academicPeriod) return;

    this.deleting = true;
    const loader = await this.loadingController.create({ message: 'Deleting academic period...' });
    await loader.present();

    try {
      await this.service.delete(this.academicPeriod.id);
      this.deleteDialogOpen = false;
      await this.presentToast('Academic period deleted.', 'success');
      void this.router.navigate(['/establishment-admin/academic-periods'], {
        queryParams: { academicYearId: this.form.academic_year_id || undefined },
      });
    } catch (error) {
      await this.presentToast(this.readErrorMessage(error, 'Unable to delete academic period.'), 'danger');
    } finally {
      this.deleting = false;
      await loader.dismiss();
    }
  }

  private async executeBulkDelete(): Promise<void> {
    const academicYearId = String(this.form.academic_year_id ?? '').trim();
    if (!academicYearId) return;

    this.deleting = true;
    const loader = await this.loadingController.create({ message: 'Deleting academic periods...' });
    await loader.present();

    try {
      const deletedCount = await this.service.bulkDeleteByAcademicYear(academicYearId);
      this.deleteDialogOpen = false;
      await this.presentToast(`${deletedCount} academic period(s) deleted.`, 'success');
      void this.router.navigate(['/establishment-admin/academic-periods'], {
        queryParams: { academicYearId },
      });
    } catch (error) {
      await this.presentToast(this.readErrorMessage(error, 'Unable to delete academic periods.'), 'danger');
    } finally {
      this.deleting = false;
      await loader.dismiss();
    }
  }

  async toggleLocked(): Promise<void> {
    if (!this.academicPeriod) return;

    const nextLocked = !Boolean(this.academicPeriod.is_locked);
    const alert = await this.alertController.create({
      header: nextLocked ? 'Lock academic period' : 'Unlock academic period',
      message: nextLocked
        ? 'Teachers should no longer edit marks for this period after it is locked.'
        : 'Unlocking reopens the period for controlled changes.',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: nextLocked ? 'Lock' : 'Unlock',
          role: 'confirm',
        },
      ],
    });

    await alert.present();
    const { role } = await alert.onDidDismiss();
    if (role !== 'confirm') return;

    try {
      this.academicPeriod = await this.service.archive(this.academicPeriod.id, nextLocked);
      this.form.is_locked = nextLocked;
      await this.presentToast(nextLocked ? 'Academic period locked.' : 'Academic period unlocked.', 'success');
    } catch (error) {
      await this.presentToast(this.readErrorMessage(error, 'Unable to update lock status.'), 'danger');
    }
  }

  private validate(): string {
    if (!String(this.form.name ?? '').trim()) return 'Name is required.';
    if (!this.form.academic_year_id) return 'Academic year is required.';
    if (!Number.isFinite(Number(this.form.sort_order))) return 'Sort order is required.';
    if (String(this.form.end_date ?? '') && String(this.form.start_date ?? '') && String(this.form.end_date) < String(this.form.start_date)) {
      return 'End date must be after or equal to the start date.';
    }
    return '';
  }

  private inferContextFromPeriod(period: AcademicPeriodRow): { educationSubsystem: EducationSubsystem; studyLevel: StudyLevel } {
    const name = `${period.name} ${this.academicYearName(period.academic_year_id)}`.toLowerCase();

    if (period.period_type === 'sequence' || name.includes('séquence') || name.includes('sequence')) {
      return { educationSubsystem: 'Francophone', studyLevel: 'Secondary' };
    }

    if (period.period_type === 'trimester' || name.includes('trimestre')) {
      return { educationSubsystem: 'Francophone', studyLevel: 'Primary' };
    }

    if (period.period_type === 'semester' || name.includes('semester')) {
      return { educationSubsystem: 'Bilingual', studyLevel: 'Secondary' };
    }

    return { educationSubsystem: 'Anglophone', studyLevel: 'Secondary' };
  }

  private ensureStudyLevelMatchesSubsystem(): void {
    const allowed = this.studyLevelOptions.map((item) => item.value);
    if (!allowed.includes(this.context.studyLevel)) {
      this.context.studyLevel = allowed[0] ?? 'Secondary';
    }
  }

  private getStudyLevelOptionsForSubsystem(subsystem: EducationSubsystem): Array<{ value: StudyLevel; label: string }> {
    switch (subsystem) {
      case 'Francophone':
        return [
          { value: 'Nursery', label: 'Maternelle' },
          { value: 'Primary', label: 'Primaire' },
          { value: 'Secondary', label: 'Secondaire' },
          { value: 'Technical', label: 'Technique' },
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
        ];
    }
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private readErrorMessage(error: unknown, fallback: string): string {
    return String((error as { message?: string } | null)?.message ?? fallback);
  }

  private async presentToast(message: string, color: 'danger' | 'success' | 'warning'): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 2600,
      color,
      position: 'top',
    });

    await toast.present();
  }
}
