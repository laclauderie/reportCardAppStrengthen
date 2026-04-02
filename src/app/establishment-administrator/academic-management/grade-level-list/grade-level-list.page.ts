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
  RefresherCustomEvent,
  ToastController,
} from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { addIcons } from 'ionicons';
import {
  addOutline,
  alertCircleOutline,
  arrowBackOutline,
  calendarOutline,
  chevronForwardOutline,
  layersOutline,
  refreshOutline,
  schoolOutline,
  searchOutline,
} from 'ionicons/icons';
import { GradeLevelsService } from '../../../services/grade-levels.service';
import { AcademicYearService } from '../../../services/academic-year.service';
import { AcademicPeriodService } from '../../../services/academic-period.service';
import { GradeLevelRow } from '../../../config/grade-level.types';
import { GRADE_LEVEL_STUDY_LEVEL_OPTIONS_BY_SUBSYSTEM, GRADE_LEVEL_SUBSYSTEMS } from '../../../config/grade-level.constant';
import { AcademicYearRow } from '../../../config/academic-year.types';
import { AcademicPeriodRow } from '../../../config/academic-period.types';
import { SetupContextService } from '../../../services/setup-context.service';

type StatusFilter = 'all' | 'active' | 'inactive';

@Component({
  selector: 'app-grade-level-list',
  standalone: true,
  templateUrl: './grade-level-list.page.html',
  styleUrls: ['./grade-level-list.page.scss'],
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
    IonNote,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
})
export class GradeLevelListPage implements OnInit {
  private readonly service = inject(GradeLevelsService);
  private readonly academicYearService = inject(AcademicYearService);
  private readonly academicPeriodService = inject(AcademicPeriodService);
  private readonly router = inject(Router);
  private readonly toastController = inject(ToastController);
  private readonly setupContext = inject(SetupContextService);

  readonly subsystems = GRADE_LEVEL_SUBSYSTEMS;
  readonly rows = signal<GradeLevelRow[]>([]);
  readonly loading = signal<boolean>(false);
  readonly loadError = signal<string>('');

  currentAcademicYear: AcademicYearRow | null = null;
  currentAcademicPeriod: AcademicPeriodRow | null = null;

  searchTerm = '';
  subsystemFilter: string | 'all' = 'all';
  studyLevelFilter: string | 'all' = 'all';
  statusFilter: StatusFilter = 'all';

  constructor() {
    addIcons({
      addOutline,
      alertCircleOutline,
      arrowBackOutline,
      calendarOutline,
      chevronForwardOutline,
      layersOutline,
      refreshOutline,
      schoolOutline,
      searchOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async ionViewWillEnter(): Promise<void> {
    await this.load();
  }

  availableStudyLevelFilterOptions(): { value: string; label: string }[] {
    if (this.subsystemFilter === 'all') {
      const seen = new Map<string, string>();
      for (const subsystem of this.subsystems) {
        for (const row of GRADE_LEVEL_STUDY_LEVEL_OPTIONS_BY_SUBSYSTEM[subsystem] ?? []) {
          if (!seen.has(row.value)) {
            seen.set(row.value, row.label);
          }
        }
      }
      return Array.from(seen.entries()).map(([value, label]) => ({ value, label }));
    }

    return (GRADE_LEVEL_STUDY_LEVEL_OPTIONS_BY_SUBSYSTEM[this.subsystemFilter as keyof typeof GRADE_LEVEL_STUDY_LEVEL_OPTIONS_BY_SUBSYSTEM] ?? [])
      .map((row) => ({ value: row.value, label: row.label }));
  }

  filteredRows(): GradeLevelRow[] {
    const q = this.searchTerm.trim().toLowerCase();

    return [...this.rows()]
      .filter((row) => this.subsystemFilter === 'all' ? true : row.education_subsystem === this.subsystemFilter)
      .filter((row) => this.studyLevelFilter === 'all' ? true : row.study_level === this.studyLevelFilter)
      .filter((row) => this.statusFilter === 'all' ? true : this.statusFilter === 'active' ? !!row.is_active : !row.is_active)
      .filter((row) => {
        if (!q) return true;
        return [
          row.name ?? '',
          row.code ?? '',
          row.education_subsystem ?? '',
          row.study_level ?? '',
          String(row.cycle_stage ?? ''),
          String(row.sort_order ?? ''),
        ].join(' ').toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const orderA = Number(a.sort_order ?? 9999);
        const orderB = Number(b.sort_order ?? 9999);
        if (orderA !== orderB) return orderA - orderB;
        return String(a.name ?? '').localeCompare(String(b.name ?? ''));
      });
  }

  totalCount(): number {
    return this.rows().length;
  }

  filteredCount(): number {
    return this.filteredRows().length;
  }

  activeCount(): number {
    return this.rows().filter((row) => !!row.is_active).length;
  }

  inactiveCount(): number {
    return this.rows().filter((row) => !row.is_active).length;
  }

  async load(event?: RefresherCustomEvent): Promise<void> {
    this.loading.set(true);
    this.loadError.set('');

    try {
      const [rows, year] = await Promise.all([
        this.service.list(),
        this.academicYearService.getCurrent(),
      ]);

      this.rows.set(rows ?? []);
      const shared = this.setupContext.snapshot();
      const currentYearId = this.setupContext.resolveAcademicYearId(
        [shared.academicYearId, year?.id],
        year ? [year] : []
      );
      this.currentAcademicYear = currentYearId && year?.id === currentYearId ? year : year;

      this.subsystemFilter = this.setupContext.normalizeSubsystem(shared.educationSubsystem);
      this.studyLevelFilter = this.setupContext.alignStudyLevelForSubsystem(
        this.subsystemFilter as any,
        shared.studyLevel
      );
      this.currentAcademicPeriod = currentYearId
        ? await this.academicPeriodService.getCurrent(undefined, currentYearId)
        : null;
    } catch (error) {
      const message = String((error as { message?: string } | null)?.message ?? 'Unable to load grade levels.');
      this.loadError.set(message);
      await this.toast(message, 'danger');
    } finally {
      this.loading.set(false);
      event?.target.complete();
    }
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.subsystemFilter = 'all';
    this.studyLevelFilter = 'all';
    this.statusFilter = 'all';
    this.pushSharedContext();
  }

  onSubsystemFilterChange(): void {
    if (this.subsystemFilter === 'all') {
      this.studyLevelFilter = 'all';
      this.pushSharedContext();
      return;
    }

    if (this.studyLevelFilter !== 'all' && !this.availableStudyLevelFilterOptions().some((item) => item.value === this.studyLevelFilter)) {
      this.studyLevelFilter = 'all';
    }

    this.pushSharedContext();
  }

  onStudyLevelFilterChange(): void {
    this.pushSharedContext();
  }

  goBack(): void {
    void this.router.navigate(['/establishment-admin/academic-management']);
  }

  openCreate(): void {
    void this.router.navigate(['/establishment-admin/grade-levels/create']);
  }

  openDetail(row: GradeLevelRow): void {
    if (!row?.id) return;
    void this.router.navigate(['/establishment-admin/grade-levels', row.id]);
  }

  smartContextNote(): string {
    const year = this.currentAcademicYear?.name ?? 'No current academic year';
    const period = this.currentAcademicPeriod?.name ?? 'No current academic period';
    return `Operational context: ${year} • ${period}. Grade levels are not stored per academic year or period in the current backend, so this list intentionally shows establishment-wide grade master data.`;
  }


  private pushSharedContext(): void {
    if (this.subsystemFilter === 'all' || this.studyLevelFilter === 'all') return;
    this.setupContext.setContext({
      academicYearId: this.currentAcademicYear?.id ?? null,
      educationSubsystem: this.setupContext.normalizeSubsystem(this.subsystemFilter),
      studyLevel: this.setupContext.alignStudyLevelForSubsystem(this.subsystemFilter as any, this.studyLevelFilter),
      studyLevels: this.setupContext.alignStudyLevelsForSubsystem(this.subsystemFilter as any, [this.studyLevelFilter]),
    });
  }

  studyLevelLabel(row: GradeLevelRow): string {
    const option = (GRADE_LEVEL_STUDY_LEVEL_OPTIONS_BY_SUBSYSTEM[row.education_subsystem] ?? []).find(
      (item) => item.value === row.study_level
    );
    return option?.label ?? row.study_level;
  }

  trackById(_: number, row: GradeLevelRow): string {
    return String(row.id);
  }

  private async toast(message: string, color: 'danger' | 'success' | 'warning'): Promise<void> {
    const t = await this.toastController.create({
      message,
      duration: 2200,
      color,
      position: 'top',
    });
    await t.present();
  }
}
