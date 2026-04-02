import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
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
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ToastController,
  IonIcon
} from '@ionic/angular/standalone';
import {
  StudentEstablishmentAdminService,
  StudentListItem,
  StudentRegistryStatus,
} from '../../../../../services/student-establishment-admin.service';
import { AdminBackNavigationService } from '../../../../../services/admin-back-navigation.service';
import { ClassesService } from '../../../../../services/classes.service';
import { ClassSummaryRow } from '../../../../../config/classes.types';

type PlacementBucket = {
  key: string;
  label: string;
  description: string;
  hint: string;
  rows: StudentListItem[];
  suggestedClassId: string | null;
  suggestedClassName: string | null;
  score: number;
};

@Component({
  selector: 'app-student-list',
  standalone: true,
  templateUrl: './student-list.component.html',
  styleUrls: ['./student-list.component.scss'],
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
    IonInput,
    IonItem,
    IonLabel,
    IonList,
    IonNote,
    IonSegment,
    IonSegmentButton,
    IonSpinner,
    IonTitle,
    IonToolbar,
    IonIcon
  ],
})
export class StudentListComponent {
  private readonly adminService = inject(StudentEstablishmentAdminService);
  private readonly classesService = inject(ClassesService);
  private readonly router = inject(Router);
  private readonly toastController = inject(ToastController);
  private readonly backNavigation = inject(AdminBackNavigationService);

  rows: StudentListItem[] = [];
  filteredRows: StudentListItem[] = [];
  placementBuckets: PlacementBucket[] = [];
  classSummaries: ClassSummaryRow[] = [];
  query = '';
  statusFilter: 'all' | StudentRegistryStatus = 'all';
  isLoading = false;

  async ionViewWillEnter(): Promise<void> {
    await this.load();
  }

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  get enrolledCount(): number {
    return this.rows.filter((row) => row.registry_status === 'enrolled_this_year').length;
  }

  get pendingEnrollmentCount(): number {
    return this.rows.filter((row) => row.registry_status === 'not_enrolled_this_year').length;
  }

  get formerStudentCount(): number {
    return this.rows.filter((row) => ['former_student', 'returning_candidate'].includes(row.registry_status)).length;
  }

  get placementCandidateCount(): number {
    return this.rows.filter((row) => this.isPlacementCandidate(row)).length;
  }

  get groupedPlacementCount(): number {
    return this.placementBuckets.reduce((sum, bucket) => sum + bucket.rows.length, 0);
  }

  get currentFilterLabel(): string {
    switch (this.statusFilter) {
      case 'enrolled_this_year':
        return 'Enrolled this year';
      case 'not_enrolled_this_year':
        return 'New / pending';
      case 'former_student':
        return 'Former students';
      case 'returning_candidate':
        return 'Returning';
      case 'withdrawn':
        return 'Withdrawn';
      case 'graduated':
        return 'Graduated';
      case 'archived':
        return 'Archived';
      default:
        return 'All students';
    }
  }

  async load(): Promise<void> {
    this.isLoading = true;
    try {
      const [rows, classSummaries] = await Promise.all([
        this.adminService.listStudents(),
        this.classesService.listSummaries().catch(() => []),
      ]);
      this.rows = rows;
      this.classSummaries = classSummaries;
      this.applyFilter();
      this.rebuildPlacementBuckets();
    } catch (error: any) {
      const toast = await this.toastController.create({
        message: error?.message ?? 'Failed to load students.',
        color: 'danger',
        duration: 2600,
        position: 'top',
      });
      await toast.present();
    } finally {
      this.isLoading = false;
    }
  }

  applyFilter(): void {
    const q = this.query.trim().toLowerCase();
    this.filteredRows = this.rows.filter((row) => {
      const matchesStatus = this.statusFilter === 'all' ? true : row.registry_status === this.statusFilter;
      const matchesQuery = !q
        ? true
        : [
            row.full_name,
            row.email ?? '',
            row.matricule ?? '',
            row.current_class_name ?? '',
            row.current_academic_year_name ?? '',
            row.last_enrollment_class_name ?? '',
            row.last_enrollment_year_name ?? '',
            row.registry_status_label,
            row.study_level ?? '',
            row.education_subsystem ?? '',
          ].some((value) => value.toLowerCase().includes(q));
      return matchesStatus && matchesQuery;
    });
  }

  statusColor(row: StudentListItem): 'success' | 'warning' | 'medium' | 'tertiary' | 'danger' {
    switch (row.registry_status) {
      case 'enrolled_this_year':
        return 'success';
      case 'returning_candidate':
        return 'tertiary';
      case 'former_student':
      case 'not_enrolled_this_year':
        return 'warning';
      case 'withdrawn':
        return 'danger';
      default:
        return 'medium';
    }
  }

  registryHint(row: StudentListItem): string {
    if (row.registry_status === 'enrolled_this_year') {
      return `${row.current_class_name || 'Class pending'} · ${row.current_academic_year_name || 'Current year'}`;
    }
    if (row.can_reenroll_this_year) {
      return `Last enrollment: ${row.last_enrollment_class_name || 'No class'} · ${row.last_enrollment_year_name || 'Previous year'}`;
    }
    if (row.has_any_enrollment_history) {
      return `History: ${row.last_enrollment_class_name || 'No class'} · ${row.last_enrollment_year_name || 'Previous year'}`;
    }
    return 'Created in registry, waiting for first academic-year enrollment';
  }

  ctaLabel(row: StudentListItem): string {
    if (row.registry_status === 'enrolled_this_year') return 'Open';
    if (row.can_reenroll_this_year) return 'Re-enroll';
    return 'Enroll';
  }

  isPlacementCandidate(row: StudentListItem): boolean {
    return ['not_enrolled_this_year', 'former_student', 'returning_candidate'].includes(row.registry_status);
  }

  canClaimWithoutEnrollment(row: StudentListItem): boolean {
    return !row.user_id && !!row.email;
  }

  claimabilityHint(row: StudentListItem): string {
    if (row.user_id) return 'Account already claimed';
    if (!row.email) return 'No email saved for claiming';
    return 'Can claim account before enrollment';
  }

  placementTone(bucket: PlacementBucket): 'success' | 'warning' | 'medium' | 'tertiary' {
    if (bucket.suggestedClassId && bucket.score >= 8) return 'success';
    if (bucket.suggestedClassId) return 'tertiary';
    if (bucket.rows.some((row) => row.has_any_enrollment_history)) return 'warning';
    return 'medium';
  }

  openDetail(row: StudentListItem): void {
    void this.router.navigate(['/establishment-admin/students', row.id]);
  }

  openImport(): void {
    void this.router.navigate(['/establishment-admin/students/import']);
  }

  openSuggestedClass(bucket: PlacementBucket): void {
    if (!bucket.suggestedClassId) return;
    void this.router.navigate(['/establishment-admin/classes', bucket.suggestedClassId], {
      queryParams: { segment: 'students' },
    });
  }

  openSuggestedClassForStudent(row: StudentListItem): void {
    const suggestion = this.suggestClassForStudent(row);
    if (!suggestion.classId) {
      this.openDetail(row);
      return;
    }
    void this.router.navigate(['/establishment-admin/classes', suggestion.classId], {
      queryParams: { segment: 'students' },
    });
  }

  async goBack(): Promise<void> {
    await this.backNavigation.backOrNavigate('/establishment-admin/dashboard');
  }

  private rebuildPlacementBuckets(): void {
    const buckets = new Map<string, PlacementBucket>();

    for (const row of this.rows.filter((item) => this.isPlacementCandidate(item))) {
      const suggestion = this.suggestClassForStudent(row);
      const key = suggestion.classId
        ? `class:${suggestion.classId}`
        : `cohort:${this.normalize(`${row.study_level || 'unknown'}|${row.education_subsystem || 'unknown'}|${row.last_enrollment_class_name || 'new'}`)}`;

      const existing = buckets.get(key);
      if (existing) {
        existing.rows.push(row);
        continue;
      }

      buckets.set(key, {
        key,
        label: suggestion.className || this.fallbackBucketLabel(row),
        description: suggestion.reason,
        hint: suggestion.classId
          ? 'Open the class roster and bulk-enroll the group there.'
          : 'Open each profile, confirm the class, then enroll. This cohort is still grouped for faster review.',
        rows: [row],
        suggestedClassId: suggestion.classId,
        suggestedClassName: suggestion.className,
        score: suggestion.score,
      });
    }

    this.placementBuckets = Array.from(buckets.values())
      .map((bucket) => ({
        ...bucket,
        rows: bucket.rows.sort((a, b) => a.full_name.localeCompare(b.full_name)),
      }))
      .sort((a, b) => {
        if (b.rows.length !== a.rows.length) return b.rows.length - a.rows.length;
        if ((b.suggestedClassId ? 1 : 0) !== (a.suggestedClassId ? 1 : 0)) return (b.suggestedClassId ? 1 : 0) - (a.suggestedClassId ? 1 : 0);
        return a.label.localeCompare(b.label);
      });
  }

  private fallbackBucketLabel(row: StudentListItem): string {
    if (row.last_enrollment_class_name) return `Review former ${row.last_enrollment_class_name} students`;
    if (row.study_level || row.education_subsystem) {
      return `${row.study_level || 'Unspecified level'} · ${row.education_subsystem || 'subsystem not set'}`;
    }
    return 'Unclassified new students';
  }

  private suggestClassForStudent(row: StudentListItem): { classId: string | null; className: string | null; reason: string; score: number } {
    const availableClasses = this.classSummaries.filter((item) => item.status !== 'archived' && item.is_active !== false);
    let winner: ClassSummaryRow | null = null;
    let bestScore = -1;

    for (const classRow of availableClasses) {
      let score = 0;
      if (row.study_level && classRow.study_level === row.study_level) score += 4;
      if (row.education_subsystem && classRow.education_subsystem === row.education_subsystem) score += 3;

      const className = this.normalize(classRow.display_name || classRow.name);
      const lastClass = this.normalize(row.last_enrollment_class_name);
      const currentClass = this.normalize(row.current_class_name);

      if (lastClass && className === lastClass) score += 8;
      else if (lastClass && (className.includes(lastClass) || lastClass.includes(className))) score += 4;

      if (currentClass && className === currentClass) score += 6;
      if (row.is_repeater && lastClass && className === lastClass) score += 2;

      if (score > bestScore) {
        bestScore = score;
        winner = classRow;
      }
    }

    if (!winner || bestScore <= 0) {
      if (row.last_enrollment_class_name) {
        return {
          classId: null,
          className: null,
          reason: `Grouped by previous class history (${row.last_enrollment_class_name}). Review and assign together.`,
          score: 0,
        };
      }
      return {
        classId: null,
        className: null,
        reason: 'Grouped by study level and subsystem because no reliable class match exists yet.',
        score: 0,
      };
    }

    const reasons: string[] = [];
    if (row.last_enrollment_class_name && this.normalize(row.last_enrollment_class_name) === this.normalize(winner.display_name || winner.name)) {
      reasons.push('same previous class name');
    }
    if (row.study_level && winner.study_level === row.study_level) reasons.push('same study level');
    if (row.education_subsystem && winner.education_subsystem === row.education_subsystem) reasons.push('same education subsystem');

    return {
      classId: winner.id,
      className: winner.display_name || winner.name,
      reason: reasons.length
        ? `Suggested from ${reasons.join(' + ')}.`
        : 'Suggested from the closest available class profile.',
      score: bestScore,
    };
  }

  private normalize(value: string | null | undefined): string {
    return String(value ?? '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');
  }
}
