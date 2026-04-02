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
import { Router } from '@angular/router';
import { addIcons } from 'ionicons';
import {
  addOutline,
  alertCircleOutline,
  arrowBackOutline,
  bookOutline,
  chevronForwardOutline,
  funnelOutline,
  pricetagOutline,
  refreshOutline,
  searchOutline,
} from 'ionicons/icons';
import { SubjectsService } from '../../../services/subjects.service';
import {
  SubjectEducationSubsystem,
  SubjectRow,
  SubjectStudyLevel,
} from '../../../config/subject.types';
import { SetupContextService } from '../../../services/setup-context.service';

type StatusFilter = 'all' | 'active' | 'inactive';

@Component({
  selector: 'app-subject-list',
  standalone: true,
  templateUrl: './subject-list.page.html',
  styleUrls: ['./subject-list.page.scss'],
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
export class SubjectListPage implements OnInit {
  private readonly service = inject(SubjectsService);
  private readonly router = inject(Router);
  private readonly toastController = inject(ToastController);
  private readonly setupContext = inject(SetupContextService);

  readonly rows = signal<SubjectRow[]>([]);
  readonly loading = signal<boolean>(false);
  readonly loadError = signal<string>('');

  searchTerm = '';
  subsystemFilter: SubjectEducationSubsystem | 'all' = 'all';
  studyLevelFilter: SubjectStudyLevel | 'all' = 'all';
  groupFilter: string | 'all' = 'all';
  statusFilter: StatusFilter = 'all';

  readonly subsystems = computed(() => {
    const values = this.rows().map((row) => row.education_subsystem);
    return [...new Set(values)].sort((a, b) => a.localeCompare(b));
  });

  readonly studyLevels = computed(() => {
    const values = this.rows().map((row) => row.study_level);
    return [...new Set(values)].sort((a, b) => a.localeCompare(b));
  });

  readonly groups = computed(() => {
    const values = this.rows()
      .map((row) => row.subject_group?.trim())
      .filter((value): value is string => !!value);

    return [...new Set(values)].sort((a, b) => a.localeCompare(b));
  });

  constructor() {
    addIcons({
      addOutline,
      alertCircleOutline,
      arrowBackOutline,
      bookOutline,
      chevronForwardOutline,
      funnelOutline,
      pricetagOutline,
      refreshOutline,
      searchOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    const shared = this.setupContext.snapshot();
    this.subsystemFilter = shared.educationSubsystem || 'all';
    this.studyLevelFilter = shared.studyLevel || 'all';
    await this.load();
  }

  async ionViewWillEnter(): Promise<void> {
    await this.load();
  }

  filteredRows(): SubjectRow[] {
    const q = this.searchTerm.trim().toLowerCase();

    return [...this.rows()]
      .filter((row) => {
        if (this.subsystemFilter === 'all') return true;
        return row.education_subsystem === this.subsystemFilter;
      })
      .filter((row) => {
        if (this.studyLevelFilter === 'all') return true;
        return row.study_level === this.studyLevelFilter;
      })
      .filter((row) => {
        if (this.groupFilter === 'all') return true;
        return (row.subject_group ?? '') === this.groupFilter;
      })
      .filter((row) => {
        if (this.statusFilter === 'all') return true;
        return this.statusFilter === 'active' ? row.is_active : !row.is_active;
      })
      .filter((row) => {
        if (!q) return true;
        const hay = [
          row.name,
          row.code ?? '',
          row.education_subsystem,
          row.study_level,
          row.subject_group ?? '',
          row.coefficient,
          row.max_score,
        ]
          .join(' ')
          .toLowerCase();

        return hay.includes(q);
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  totalCount(): number {
    return this.rows().length;
  }

  filteredCount(): number {
    return this.filteredRows().length;
  }

  activeCount(): number {
    return this.rows().filter((row) => row.is_active).length;
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set('');

    try {
      const rows = await this.service.list();
      this.rows.set(rows ?? []);
      this.ensureFiltersStillValid();
      this.pushSharedContext();
    } catch (error) {
      const message = String(
        (error as { message?: string } | null)?.message ?? 'Unable to load subjects.'
      );
      this.loadError.set(message);
      await this.toast(message, 'danger');
    } finally {
      this.loading.set(false);
    }
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.subsystemFilter = 'all';
    this.studyLevelFilter = 'all';
    this.groupFilter = 'all';
    this.statusFilter = 'all';
  }

  onSubsystemFilterChange(): void {
    if (this.subsystemFilter === 'all') {
      this.studyLevelFilter = 'all';
      return;
    }

    if (
      this.studyLevelFilter !== 'all' &&
      !this.filteredStudyLevelOptions().includes(this.studyLevelFilter)
    ) {
      this.studyLevelFilter = 'all';
    }

    this.pushSharedContext();
  }

  onStudyLevelFilterChange(): void {
    this.pushSharedContext();
  }

  filteredStudyLevelOptions(): SubjectStudyLevel[] {
    const rows =
      this.subsystemFilter === 'all'
        ? this.rows()
        : this.rows().filter((row) => row.education_subsystem === this.subsystemFilter);

    return [...new Set(rows.map((row) => row.study_level))].sort((a, b) =>
      a.localeCompare(b)
    );
  }

  goBack(): void {
    void this.router.navigate(['/establishment-admin/academic-management']);
  }

  openCreate(): void {
    void this.router.navigate(['/establishment-admin/subjects/create']);
  }

  openDetail(row: SubjectRow): void {
    if (!row?.id) return;
    void this.router.navigate(['/establishment-admin/subjects', row.id]);
  }

  trackById(_: number, row: SubjectRow): string {
    return String(row.id);
  }

  private ensureFiltersStillValid(): void {
    const subsystemOptions = this.subsystems();
    if (this.subsystemFilter !== 'all' && !subsystemOptions.includes(this.subsystemFilter)) {
      this.subsystemFilter = subsystemOptions[0] ?? 'all';
    }

    const studyLevelOptions = this.filteredStudyLevelOptions();
    if (this.studyLevelFilter !== 'all' && !studyLevelOptions.includes(this.studyLevelFilter)) {
      this.studyLevelFilter = studyLevelOptions[0] ?? 'all';
    }

    const groupOptions = this.groups();
    if (this.groupFilter !== 'all' && !groupOptions.includes(this.groupFilter)) {
      this.groupFilter = 'all';
    }
  }

  private pushSharedContext(): void {
    if (this.subsystemFilter === 'all' || this.studyLevelFilter === 'all') return;

    this.setupContext.setContext({
      educationSubsystem: this.setupContext.normalizeSubsystem(this.subsystemFilter),
      studyLevel: this.setupContext.alignStudyLevelForSubsystem(
        this.setupContext.normalizeSubsystem(this.subsystemFilter),
        this.studyLevelFilter
      ),
      studyLevels: this.setupContext.alignStudyLevelsForSubsystem(
        this.setupContext.normalizeSubsystem(this.subsystemFilter),
        [this.studyLevelFilter]
      ),
    });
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
