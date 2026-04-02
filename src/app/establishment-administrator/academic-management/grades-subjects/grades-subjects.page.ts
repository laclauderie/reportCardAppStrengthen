import { Component, OnDestroy, OnInit, inject } from '@angular/core';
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
  IonCardTitle,
  IonChip,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  calendarClearOutline,
  libraryOutline,
  listOutline,
  schoolOutline,
  sparklesOutline,
  timeOutline,
} from 'ionicons/icons';
import { AcademicYearService } from '../../../services/academic-year.service';
import { AcademicPeriodService } from '../../../services/academic-period.service';
import { GradeLevelsService } from '../../../services/grade-levels.service';
import { GradeLevelSubjectsService } from '../../../services/grade-level-subjects.service';
import { SubjectsService } from '../../../services/subjects.service';
import { ClassesService } from '../../../services/classes.service';
import { SmartAcademicSetupService } from '../../../services/smart-academic-setup.service';
import { SetupContextService } from '../../../services/setup-context.service';
import { EducationSubsystem, SmartAcademicContext, StudyLevel } from '../../../config/academic-context.types';
import { AcademicYearRow } from '../../../config/academic-year.types';
import { GradeLevelRow } from '../../../config/grade-level.types';

type SetupCard = {
  title: string;
  description: string;
  count: number;
  target: string;
  icon: string;
  actionLabel: string;
  color: 'primary' | 'success' | 'warning' | 'secondary' | 'tertiary';
};

type StudyLevelOption = {
  value: StudyLevel;
  label: string;
  help: string;
};

@Component({
  selector: 'app-grades-subjects',
  templateUrl: './grades-subjects.page.html',
  styleUrls: ['./grades-subjects.page.scss'],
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
    IonChip,
    IonContent,
    IonHeader,
    IonIcon,
    IonItem,
    IonLabel,
    IonList,
    IonNote,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
})
export class GradesSubjectsPage implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly toastController = inject(ToastController);
  private readonly alertController = inject(AlertController);
  private readonly academicYearService = inject(AcademicYearService);
  private readonly academicPeriodService = inject(AcademicPeriodService);
  private readonly gradeLevelsService = inject(GradeLevelsService);
  private readonly gradeLevelSubjectsService = inject(GradeLevelSubjectsService);
  private readonly subjectsService = inject(SubjectsService);
  private readonly classesService = inject(ClassesService);
  private readonly smartSetupService = inject(SmartAcademicSetupService);
  private readonly setupContextService = inject(SetupContextService);

  loading = false;
  smartActionLoading = false;
  errorMessage = '';

  academicYearCount = 0;
  academicPeriodCount = 0;
  gradeLevelCount = 0;
  subjectCount = 0;
  classCount = 0;

  academicYears: AcademicYearRow[] = [];
  gradeLevels: GradeLevelRow[] = [];
  matchingGradeLevelsHaveAssignments = false;
  selectedAcademicYearId = '';
  usingSharedContext = false;
  matchingGradeLevelsWithoutAssignments = 0;

  private contextSubscription?: Subscription;

  context: SmartAcademicContext = {
    educationSubsystem: 'Bilingual',
    studyLevel: 'Primary',
  };

  readonly subsystemOptions: EducationSubsystem[] = ['Francophone', 'Anglophone', 'Bilingual'];

  constructor() {
    addIcons({
      arrowBackOutline,
      calendarClearOutline,
      libraryOutline,
      listOutline,
      schoolOutline,
      sparklesOutline,
      timeOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    this.contextSubscription = this.setupContextService.getContext().subscribe((ctx) => {
      this.context = {
        educationSubsystem: ctx.educationSubsystem,
        studyLevel: ctx.studyLevel,
      };
      this.usingSharedContext = true;
      this.onContextChangedSync();

      if (ctx.academicYearId && ctx.academicYearId !== this.selectedAcademicYearId) {
        this.selectedAcademicYearId = ctx.academicYearId;
      }
    });

    this.onContextChangedSync();
    await Promise.all([this.loadSummary(), this.loadLookups()]);
  }

  ngOnDestroy(): void {
    this.contextSubscription?.unsubscribe();
  }

  ionViewWillEnter(): void {
    this.onContextChangedSync();
    void this.loadSummary();
    void this.loadLookups();
  }

  get configuredSteps(): number {
    return [
      this.academicYearCount > 0,
      this.academicPeriodCount > 0,
      this.gradeLevelCount > 0,
      this.subjectCount > 0,
      this.classCount > 0,
    ].filter(Boolean).length;
  }

  get totalSteps(): number {
    return 5;
  }

  get completionLabel(): string {
    return `${this.configuredSteps} / ${this.totalSteps} setup areas configured`;
  }

  get setupContextLabel(): string {
    const yearName = this.academicYears.find((item) => item.id === this.selectedAcademicYearId)?.name;
    const yearPart = yearName ? ` • ${yearName}` : '';
    return `${this.context.educationSubsystem} • ${this.context.studyLevel}${yearPart}`;
  }

  get setupCards(): SetupCard[] {
    return [
      {
        title: 'Academic Years',
        description: 'Create school years before anything else.',
        count: this.academicYearCount,
        target: '/establishment-admin/academic-years',
        icon: 'calendar-clear-outline',
        actionLabel: this.academicYearCount ? 'Manage years' : 'Create first year',
        color: 'primary',
      },
      {
        title: 'Academic Periods',
        description: 'Define terms, trimesters, sequences, or semesters.',
        count: this.academicPeriodCount,
        target: '/establishment-admin/academic-periods',
        icon: 'time-outline',
        actionLabel: this.academicPeriodCount ? 'Manage periods' : 'Create first period',
        color: 'secondary',
      },
      {
        title: 'Grade Levels',
        description: 'Configure Cameroon-aware grade levels for the selected subsystem.',
        count: this.gradeLevelCount,
        target: '/establishment-admin/grade-levels',
        icon: 'list-outline',
        actionLabel: this.gradeLevelCount ? 'Manage grade levels' : 'Create first grade level',
        color: 'tertiary',
      },
      {
        title: 'Subjects',
        description: 'Organize subjects used in classes and report cards.',
        count: this.subjectCount,
        target: '/establishment-admin/subjects',
        icon: 'library-outline',
        actionLabel: this.subjectCount ? 'Manage subjects' : 'Create first subject',
        color: 'success',
      },
      {
        title: 'Classes',
        description: 'Create class groups once years, periods, and grade levels exist.',
        count: this.classCount,
        target: '/establishment-admin/classes',
        icon: 'school-outline',
        actionLabel: this.classCount ? 'Manage classes' : 'Create first class',
        color: 'warning',
      },
    ];
  }

  get studyLevelOptions(): StudyLevelOption[] {
    if (this.context.educationSubsystem === 'Francophone') {
      return [
        { value: 'Nursery', label: 'Maternelle', help: 'Uses francophone nursery sections.' },
        { value: 'Primary', label: 'Primaire', help: 'Uses SIL to CM2 grade levels.' },
        { value: 'Secondary', label: 'Secondaire', help: 'Uses 6e to Tle grade levels and séquences.' },
        { value: 'Technical', label: 'Technique', help: 'Uses francophone technical cycle defaults.' },
      ];
    }

    if (this.context.educationSubsystem === 'Anglophone') {
      return [
        { value: 'Nursery', label: 'Nursery', help: 'Uses Nursery 1 to Reception.' },
        { value: 'Primary', label: 'Primary', help: 'Uses Class 1 to Class 6.' },
        { value: 'Secondary', label: 'Secondary', help: 'Uses Form 1 to Upper Sixth.' },
        { value: 'Technical', label: 'Technical', help: 'Uses technical-year defaults.' },
        { value: 'University', label: 'University', help: 'Uses semester-based higher education defaults.' },
        { value: 'Other', label: 'Other', help: 'Uses a generic customizable structure.' },
      ];
    }

    return [
      { value: 'Nursery', label: 'Nursery / Maternelle', help: 'Combines anglophone and francophone nursery naming.' },
      { value: 'Primary', label: 'Primary / Primaire', help: 'Combines Class 1–6 with SIL–CM2 references.' },
      { value: 'Secondary', label: 'Secondary / Secondaire', help: 'Combines Form 1–Upper Sixth with 6e–Tle references.' },
      { value: 'Technical', label: 'Technical / Technique', help: 'Uses bilingual technical cycle defaults.' },
      { value: 'University', label: 'University / Supérieur', help: 'Uses bilingual semester defaults.' },
      { value: 'Other', label: 'Other / Autre', help: 'Uses a generic bilingual structure.' },
    ];
  }

  get selectedStudyLevelOption(): StudyLevelOption | undefined {
    return this.studyLevelOptions.find((item) => item.value === this.context.studyLevel);
  }

  get previewPeriods() {
    const year = this.academicYears.find((item) => item.id === this.selectedAcademicYearId);
    if (!year) return [];
    return this.smartSetupService.buildRecommendedPeriods(year, this.context);
  }

  get previewSubjects() {
    return this.smartSetupService.buildRecommendedSubjects(this.context);
  }

  get previewGradeLevels() {
    return this.smartSetupService.buildRecommendedGradeLevels(this.context);
  }

  get recommendedGradeLevelActionLabel(): string {
    const option = this.selectedStudyLevelOption;
    if (!option) return 'Create recommended grade levels';
    return `Create recommended grade levels for ${option.label}`;
  }

  get periodAdvice(): string {
    if (this.academicPeriodCount > 0) {
      return 'Smart period creation is disabled because academic periods already exist.';
    }
    if (!this.selectedAcademicYearId) {
      return 'Select an academic year first to preview and create the recommended periods.';
    }
    const option = this.selectedStudyLevelOption;
    return `This setup will create ${this.previewPeriods.length} period(s) for ${option?.label ?? this.context.studyLevel}. Names are adapted to ${this.context.educationSubsystem.toLowerCase()} schools.`;
  }

  get gradeLevelAdvice(): string {
    if (this.gradeLevelCount > 0) {
      return 'Recommended grade-level creation is disabled because grade levels already exist.';
    }
    const examples = this.previewGradeLevels.slice(0, 3).map((item) => item.name).join(', ');
    if (!examples) {
      return 'No grade-level preset is available yet for this selection.';
    }
    return `${this.recommendedGradeLevelActionLabel}. It will create ${this.previewGradeLevels.length} level(s), starting with ${examples}${this.previewGradeLevels.length > 3 ? ', and more.' : '.'} This matches the selected education subsystem and study level.`;
  }

  get subjectAdvice(): string {
    if (this.subjectCount > 0) {
      return 'Recommended subject creation is disabled because subjects already exist.';
    }
    return `This setup will create ${this.previewSubjects.length} recommended subject(s) for ${this.selectedStudyLevelOption?.label ?? this.context.studyLevel}.`;
  }

  get assignAdvice(): string {
    if (this.gradeLevelCount === 0) {
      return 'Subject assignment is disabled until grade levels exist.';
    }
    const matchingCount = this.matchingGradeLevelCount;
    if (!matchingCount) {
      return 'No matching grade levels were found for the selected subsystem and study level.';
    }
    if (this.matchingGradeLevelsWithoutAssignments === 0) {
      return 'All matching grade levels already have subject assignments.';
    }
    return `This will assign the recommended subject pack to ${this.matchingGradeLevelsWithoutAssignments} matching grade level(s) that do not yet have assignments.`;
  }

  get matchingGradeLevelCount(): number {
    return this.gradeLevels.filter(
      (gradeLevel) =>
        gradeLevel.education_subsystem === this.context.educationSubsystem &&
        gradeLevel.study_level === this.context.studyLevel
    ).length;
  }

  get canCreateRecommendedPeriods(): boolean {
    return !this.smartActionLoading && !!this.selectedAcademicYearId && this.academicPeriodCount === 0;
  }

  get canCreateRecommendedGradeLevels(): boolean {
    return !this.smartActionLoading && this.gradeLevelCount === 0 && this.previewGradeLevels.length > 0;
  }

  get canCreateRecommendedSubjects(): boolean {
    return !this.smartActionLoading && this.subjectCount === 0 && this.previewSubjects.length > 0;
  }

  get canBulkAssignRecommendedSubjects(): boolean {
    return (
      !this.smartActionLoading &&
      this.gradeLevels.length > 0 &&
      this.subjectCount > 0 &&
      this.matchingGradeLevelsWithoutAssignments > 0
    );
  }

  async loadSummary(): Promise<void> {
    this.loading = true;
    this.errorMessage = '';

    try {
      const [academicYearCount, academicPeriodCount, gradeLevelCount, subjectCount, classCount] = await Promise.all([
        this.academicYearService.count(),
        this.academicPeriodService.count(),
        this.gradeLevelsService.count(),
        this.subjectsService.count(),
        this.classesService.count(),
      ]);

      this.academicYearCount = academicYearCount;
      this.academicPeriodCount = academicPeriodCount;
      this.gradeLevelCount = gradeLevelCount;
      this.subjectCount = subjectCount;
      this.classCount = classCount;
    } catch (error) {
      this.errorMessage = this.readError(error, 'Unable to load academic management summary.');
      await this.presentToast(this.errorMessage, 'danger');
    } finally {
      this.loading = false;
    }
  }

  async loadLookups(): Promise<void> {
    try {
      const [academicYears, gradeLevels] = await Promise.all([
        this.academicYearService.list(),
        this.gradeLevelsService.list(),
      ]);

      this.academicYears = academicYears;
      this.gradeLevels = gradeLevels;

      const currentYear = await this.academicYearService.getCurrent();
      const preferredYearId = this.selectedAcademicYearId || this.setupContextService.snapshot().academicYearId || '';
      const preferredYearIsValid = academicYears.some((item) => item.id === preferredYearId);
      this.selectedAcademicYearId = preferredYearIsValid
        ? preferredYearId
        : currentYear?.id || academicYears[0]?.id || '';

      this.syncContextToStorage();
      await this.refreshAssignmentAvailability();
    } catch (error) {
      await this.presentToast(this.readError(error, 'Unable to load setup lookups.'), 'danger');
    }
  }

  async onContextChanged(): Promise<void> {
    this.onContextChangedSync();
    this.syncContextToStorage();
    await this.refreshAssignmentAvailability();
  }

  private onContextChangedSync(): void {
    const allowedValues = this.studyLevelOptions.map((item) => item.value);
    if (!allowedValues.includes(this.context.studyLevel)) {
      this.context = {
        ...this.context,
        studyLevel: allowedValues[0] ?? 'Primary',
      };
    }
  }

  goBack(): void {
    void this.router.navigate(['/establishment-admin/dashboard']);
  }

  openPath(url: string): void {
    void this.router.navigate([url]);
  }

  async createRecommendedPeriods(): Promise<void> {
    if (!this.selectedAcademicYearId) {
      await this.presentToast('Select an academic year first.', 'warning');
      return;
    }

    if (this.academicPeriodCount > 0) {
      await this.presentToast('Academic periods already exist for this establishment.', 'warning');
      return;
    }

    const confirmed = await this.confirmAction(
      'Create smart periods',
      `This will create ${this.previewPeriods.length} academic period(s) for ${this.selectedStudyLevelOption?.label ?? this.context.studyLevel}.`
    );
    if (!confirmed) return;

    this.smartActionLoading = true;
    try {
      const count = await this.smartSetupService.createRecommendedPeriods(this.context, this.selectedAcademicYearId);
      await this.presentToast(`${count} academic period(s) created.`, 'success');
      await this.loadSummary();
    } catch (error) {
      await this.presentToast(this.readError(error, 'Unable to create recommended periods.'), 'danger');
    } finally {
      this.smartActionLoading = false;
    }
  }

  async createRecommendedGradeLevels(): Promise<void> {
    if (this.gradeLevelCount > 0) {
      await this.presentToast('Grade levels already exist for this establishment.', 'warning');
      return;
    }

    const confirmed = await this.confirmAction(
      'Create recommended grade levels',
      `This will create ${this.previewGradeLevels.length} grade level(s) for ${this.selectedStudyLevelOption?.label ?? this.context.studyLevel}.`
    );
    if (!confirmed) return;

    this.smartActionLoading = true;
    try {
      const count = await this.smartSetupService.createRecommendedGradeLevels(this.context);
      await this.presentToast(`${count} grade level(s) created.`, 'success');
      await Promise.all([this.loadSummary(), this.loadLookups()]);
    } catch (error) {
      await this.presentToast(this.readError(error, 'Unable to create recommended grade levels.'), 'danger');
    } finally {
      this.smartActionLoading = false;
    }
  }

  async createRecommendedSubjects(): Promise<void> {
    if (this.subjectCount > 0) {
      await this.presentToast('Subjects already exist for this establishment.', 'warning');
      return;
    }

    const confirmed = await this.confirmAction(
      'Create recommended subjects',
      `This will create ${this.previewSubjects.length} recommended subject(s) for ${this.selectedStudyLevelOption?.label ?? this.context.studyLevel}.`
    );
    if (!confirmed) return;

    this.smartActionLoading = true;
    try {
      const count = await this.smartSetupService.createRecommendedSubjects(this.context);
      await this.presentToast(`${count} subject(s) created.`, 'success');
      await Promise.all([this.loadSummary(), this.loadLookups()]);
    } catch (error) {
      await this.presentToast(this.readError(error, 'Unable to create recommended subjects.'), 'danger');
    } finally {
      this.smartActionLoading = false;
    }
  }

  async assignRecommendedSubjectsToSelectedClasses(): Promise<void> {
    if (!this.canBulkAssignRecommendedSubjects) {
      await this.presentToast(this.assignAdvice, 'warning');
      return;
    }

    const confirmed = await this.confirmAction(
      'Assign recommended subjects',
      `This will assign the recommended subject pack to ${this.matchingGradeLevelsWithoutAssignments} matching grade level(s) without existing assignments.`
    );
    if (!confirmed) return;

    this.smartActionLoading = true;
    try {
      const count = await this.smartSetupService.assignRecommendedSubjectsToGradeLevels(this.context, this.gradeLevels);

      if (!count) {
        await this.presentToast('No empty matching grade level was found for this setup.', 'warning');
        return;
      }

      await this.presentToast(`${count} grade-level subject assignment(s) created.`, 'success');
      await this.loadLookups();
    } catch (error) {
      await this.presentToast(this.readError(error, 'Unable to assign recommended subjects.'), 'danger');
    } finally {
      this.smartActionLoading = false;
    }
  }

  trackById(_: number, item: { id: string }): string {
    return item.id;
  }

  trackByStudyLevel(_: number, item: StudyLevelOption): string {
    return `${item.value}:${item.label}`;
  }

  private async refreshAssignmentAvailability(): Promise<void> {
    const matchingGradeLevels = this.gradeLevels.filter((gradeLevel) => {
      return (
        gradeLevel.education_subsystem === this.context.educationSubsystem &&
        gradeLevel.study_level === this.context.studyLevel
      );
    });

    if (!matchingGradeLevels.length) {
      this.matchingGradeLevelsHaveAssignments = false;
      this.matchingGradeLevelsWithoutAssignments = 0;
      return;
    }

    const subjectLists = await Promise.all(
      matchingGradeLevels.map((gradeLevel) => this.gradeLevelSubjectsService.listAssignedSubjects(gradeLevel.id))
    );

    this.matchingGradeLevelsHaveAssignments = subjectLists.some((items) => items.length > 0);
    this.matchingGradeLevelsWithoutAssignments = subjectLists.filter((items) => items.length === 0).length;
  }

  openSetupWizard(): void {
    this.syncContextToStorage();
    void this.router.navigate(['/establishment-admin/academic-management/setup-wizard']);
  }

  private syncContextToStorage(): void {
    this.setupContextService.setContext({
      academicYearId: this.selectedAcademicYearId || null,
      educationSubsystem: this.context.educationSubsystem,
      studyLevel: this.context.studyLevel,
    });
  }

  private readError(error: unknown, fallback: string): string {
    return String((error as { message?: string } | null)?.message ?? fallback);
  }

  private async confirmAction(header: string, message: string): Promise<boolean> {
    const alert = await this.alertController.create({
      header,
      message,
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        { text: 'Continue', role: 'confirm' },
      ],
    });

    await alert.present();
    const result = await alert.onDidDismiss();
    return result.role === 'confirm';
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
