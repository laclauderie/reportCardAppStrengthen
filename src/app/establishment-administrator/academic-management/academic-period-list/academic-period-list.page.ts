import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  IonBadge,
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonRefresher,
  IonRefresherContent,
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
  arrowBackOutline,
  calendarOutline,
  chevronForwardOutline,
  refreshOutline,
  sparklesOutline,
} from 'ionicons/icons';
import { AcademicPeriodService } from '../../../services/academic-period.service';
import { AcademicYearService } from '../../../services/academic-year.service';
import { AcademicPeriodRow, AcademicPeriodType } from '../../../config/academic-period.types';
import { AcademicYearRow } from '../../../config/academic-year.types';
import { ACADEMIC_PERIOD_TYPE_LABELS } from '../../../config/academic-period.constant';
import { EducationSubsystem, StudyLevel } from '../../../config/academic-context.types';
import { SetupContextService } from '../../../services/setup-context.service';

@Component({
  selector: 'app-academic-period-list',
  templateUrl: './academic-period-list.page.html',
  styleUrls: ['./academic-period-list.page.scss'],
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
    IonContent,
    IonHeader,
    IonIcon,
    IonItem,
    IonLabel,
    IonList,
    IonNote,
    IonRefresher,
    IonRefresherContent,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
})
export class AcademicPeriodListPage implements OnInit {
  private readonly service = inject(AcademicPeriodService);
  private readonly academicYearService = inject(AcademicYearService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toastController = inject(ToastController);
  private readonly setupContext = inject(SetupContextService);

  academicYears: AcademicYearRow[] = [];
  periods: AcademicPeriodRow[] = [];
  selectedAcademicYearId = '';
  selectedEducationSubsystem: EducationSubsystem = 'Francophone';
  selectedStudyLevel: StudyLevel = 'Secondary';
  loading = false;
  errorMessage = '';

  constructor() {
    addIcons({
      addOutline,
      arrowBackOutline,
      calendarOutline,
      chevronForwardOutline,
      refreshOutline,
      sparklesOutline,
    });
  }

  get currentPeriod(): AcademicPeriodRow | null {
    return this.periods.find((period) => period.is_current) ?? null;
  }

  get stats() {
    return {
      total: this.periods.length,
      current: this.periods.filter((item) => item.is_current).length,
      locked: this.periods.filter((item) => item.is_locked).length,
      finalized: this.periods.filter((item) => item.is_finalized).length,
      published: this.periods.filter((item) => item.is_published).length,
    };
  }

  get groupedTypes(): Array<{ label: string; count: number }> {
    const counter = new Map<string, number>();
    for (const period of this.periods) {
      const label = this.typeLabel(period.period_type);
      counter.set(label, (counter.get(label) ?? 0) + 1);
    }
    return Array.from(counter.entries()).map(([label, count]) => ({ label, count }));
  }

  get studyLevelOptions(): Array<{ value: StudyLevel; label: string }> {
    switch (this.selectedEducationSubsystem) {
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
          { value: 'University', label: 'University / Université' },
          { value: 'Other', label: 'Other / Autre' },
        ];
    }
  }

  ngOnInit(): void {
    void this.initialize();
  }

  ionViewWillEnter(): void {
    void this.initialize();
  }

  async initialize(): Promise<void> {
    this.loading = true;
    this.errorMessage = '';

    try {
      this.academicYears = await this.academicYearService.list();
      const currentYear = await this.academicYearService.getCurrent();
      const queryAcademicYearId = String(this.route.snapshot.queryParamMap.get('academicYearId') ?? '').trim();
      const shared = this.setupContext.snapshot();

      this.selectedAcademicYearId =
        this.setupContext.resolveAcademicYearId(
          [queryAcademicYearId, shared.academicYearId, currentYear?.id, this.academicYears[0]?.id],
          this.academicYears
        ) ?? '';
      this.selectedEducationSubsystem = this.setupContext.normalizeSubsystem(shared.educationSubsystem);
      this.selectedStudyLevel = this.setupContext.alignStudyLevelForSubsystem(
        this.selectedEducationSubsystem,
        shared.studyLevel
      );
      this.ensureStudyLevelMatchesSubsystem();
      this.pushSharedContext();
      await this.loadAcademicPeriods();
    } catch (error) {
      this.errorMessage = this.readErrorMessage(error, 'Unable to load academic periods.');
      await this.presentToast(this.errorMessage, 'danger');
      this.loading = false;
    }
  }

  async loadAcademicPeriods(event?: CustomEvent): Promise<void> {
    this.loading = true;
    this.errorMessage = '';

    try {
      this.periods = await this.service.list(undefined, this.selectedAcademicYearId || undefined);
      this.pushSharedContext();
    } catch (error) {
      this.errorMessage = this.readErrorMessage(error, 'Unable to load academic periods.');
      await this.presentToast(this.errorMessage, 'danger');
    } finally {
      this.loading = false;
      event?.detail?.complete?.();
    }
  }

  onAcademicYearChange(): void {
    this.pushSharedContext();
    void this.loadAcademicPeriods();
  }

  onEducationSubsystemChange(): void {
    this.ensureStudyLevelMatchesSubsystem();
    this.pushSharedContext();
  }

  onStudyLevelChange(): void {
    this.pushSharedContext();
  }

  goBackToDashboard(): void {
    void this.router.navigate(['/establishment-admin/dashboard']);
  }

  openCreatePage(): void {
    const queryParams = this.selectedAcademicYearId ? { academicYearId: this.selectedAcademicYearId } : undefined;
    void this.router.navigate(['/establishment-admin/academic-periods/create'], { queryParams });
  }

  openDetails(period: AcademicPeriodRow): void {
    void this.router.navigate(['/establishment-admin/academic-periods', period.id]);
  }

  academicYearName(period: AcademicPeriodRow): string {
    return this.academicYears.find((year) => year.id === period.academic_year_id)?.name ?? 'Unknown year';
  }

  typeLabel(value: AcademicPeriodType | string | null | undefined): string {
    const key = String(value ?? '') as AcademicPeriodType;
    return ACADEMIC_PERIOD_TYPE_LABELS[key] ?? String(value ?? '-');
  }

  formatRange(period: AcademicPeriodRow): string {
    const start = this.formatDate(period.start_date);
    const end = this.formatDate(period.end_date);
    return `${start} - ${end}`;
  }

  trackById(_: number, period: AcademicPeriodRow): string {
    return period.id;
  }

  private ensureStudyLevelMatchesSubsystem(): void {
    if (!this.studyLevelOptions.some((item) => item.value === this.selectedStudyLevel)) {
      this.selectedStudyLevel = this.studyLevelOptions[0]?.value ?? 'Secondary';
    }
  }

  private pushSharedContext(): void {
    this.setupContext.setContext({
      academicYearId: this.selectedAcademicYearId || null,
      educationSubsystem: this.selectedEducationSubsystem,
      studyLevel: this.selectedStudyLevel,
      studyLevels: this.setupContext.alignStudyLevelsForSubsystem(this.selectedEducationSubsystem, [this.selectedStudyLevel]),
    });
  }

  private formatDate(value: string | null): string {
    if (!value) return '-';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
  }

  private readErrorMessage(error: unknown, fallback: string): string {
    return String((error as { message?: string } | null)?.message ?? fallback);
  }

  private async presentToast(message: string, color: 'danger' | 'success' | 'warning'): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 2500,
      color,
      position: 'top',
    });

    await toast.present();
  }
}
