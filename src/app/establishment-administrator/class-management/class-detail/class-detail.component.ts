import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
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
  IonChip,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSearchbar,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTextarea,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  arrowBackOutline,
  checkmarkDoneOutline,
  createOutline,
  peopleOutline,
  personAddOutline,
  refreshOutline,
  schoolOutline,
  trashOutline,
} from 'ionicons/icons';
import { ClassesService, RosterCandidateRow } from '../../../services/classes.service';
import { TeacherAssignmentValidation, TeacherInviteAvailabilityAssessment, TeacherPlanningEstimate, TeachersService } from '../../../services/teachers.service';
import { TeacherCreateInput, TeacherRow } from '../../../config/teachers.types';
import {
  InviteQueueStatus,
  InviteRecipientStatus,
  StudentImportExecution,
  StudentImportPreviewRow,
  StudentImportProcessingService,
} from '../../../services/student-import-processing.service';
import { CLASS_ROUTES, getClassReadinessMeta } from '../../../config/classes.constant';
import { ClassDetailRow, ClassStudentRow } from '../../../config/classes.types';
import { TimetableAudience, TimetableCommunicationService } from '../../../services/timetable-communication.service';

type AssignmentFilter = 'smart' | 'available' | 'returning' | 'blocked';
type ClassOnboardingMode = 'single' | 'bulk';


type InviteEmailBucket = {
  studentEmails: string[];
  parentEmails: string[];
};

type SubjectTeacherChoiceMap = Record<string, string>;
type SubjectTeacherBusyMap = Record<string, boolean>;
type SubjectTeacherValidationMap = Record<string, TeacherAssignmentValidation | null>;
type SubjectTeacherCreateOpenMap = Record<string, boolean>;

type QuickTeacherDraft = {
  full_name: string;
  email: string;
  phone: string;
  whatsapp_number: string;
  specialization: string;
  send_invite: boolean;
};

type SubjectTeacherDraftMap = Record<string, QuickTeacherDraft>;

@Component({
  selector: 'app-class-detail',
  standalone: true,
  templateUrl: './class-detail.component.html',
  styleUrls: ['./class-detail.component.scss'],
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
    IonChip,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonItem,
    IonLabel,
    IonList,
    IonNote,
    IonSearchbar,
    IonSegment,
    IonSegmentButton,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonTextarea,
    IonTitle,
    IonToolbar,
  ],
})
export class ClassDetailComponent implements OnInit, OnDestroy {
  private readonly classesService = inject(ClassesService);
  private readonly processor = inject(StudentImportProcessingService);
  private readonly teachersService = inject(TeachersService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toastController = inject(ToastController);
  private readonly timetableCommunication = inject(TimetableCommunicationService);

  readonly isLoading = signal(true);
  readonly errorMessage = signal('');
  readonly detail = signal<ClassDetailRow | null>(null);
  readonly segment = signal<'overview' | 'subjects' | 'teachers' | 'students'>('overview');

  readonly rosterBusy = signal(false);
  readonly rosterSearch = signal('');
  readonly assignmentFilter = signal<AssignmentFilter>('smart');
  readonly candidates = signal<RosterCandidateRow[]>([]);
  readonly selectedStudentIds = signal<string[]>([]);

  readonly onboardingMode = signal<ClassOnboardingMode>('single');
  readonly onboardingBusy = signal(false);
  readonly importingBusy = signal(false);
  readonly readingFile = signal(false);
  readonly selectedFileName = signal('');
  readonly previewRows = signal<StudentImportPreviewRow[]>([]);
  readonly importResult = signal<StudentImportExecution | null>(null);
  readonly csvText = signal('');
  readonly deliveryStatusLoading = signal(false);
  readonly deliveryStatusError = signal('');
  readonly deliveryStatus = signal<InviteQueueStatus | null>(null);
  readonly retryingInviteIds = signal<number[]>([]);
  readonly retryingAllPending = signal(false);
  readonly deliveryStatusFilter = signal<'all' | 'sent' | 'pending' | 'failed'>('all');
  readonly teacherInviteAssessment = signal<TeacherInviteAvailabilityAssessment | null>(null);
  readonly teacherRows = signal<TeacherRow[]>([]);
  readonly subjectTeacherSelections = signal<SubjectTeacherChoiceMap>({});
  readonly subjectTeacherBusy = signal<SubjectTeacherBusyMap>({});
  readonly subjectTeacherValidation = signal<SubjectTeacherValidationMap>({});
  readonly subjectTeacherCreateOpen = signal<SubjectTeacherCreateOpenMap>({});
  readonly subjectTeacherDrafts = signal<SubjectTeacherDraftMap>({});
  readonly timetableActionBusy = signal(false);
  readonly nowTick = signal(Date.now());
  readonly teacherPlanningEstimate = computed<TeacherPlanningEstimate>(() => this.teachersService.estimateTeachersNeededForClass({
    educationSubsystem: this.detail()?.summary.education_subsystem ?? null,
    studyLevel: this.detail()?.summary.study_level ?? null,
  }));

  readonly summary = computed(() => this.detail()?.summary ?? null);
  readonly effectiveSubjectCount = computed<number>(() => {
    const detail = this.detail();
    if (detail?.subjects?.length) return detail.subjects.length;
    return Math.max(Number(detail?.summary.attached_subject_count ?? 0), 0);
  });
  readonly effectiveAssignedTeacherCount = computed<number>(() => {
    const detail = this.detail();
    if (!detail) return 0;

    const validSubjectIds = new Set(
      (detail.subjects ?? [])
        .map((subject) => String(subject.subject_id ?? '').trim())
        .filter((value) => value.length > 0)
    );

    const uniqueTeacherIds = new Set(
      (detail.teachers ?? [])
        .filter((row) => {
          const subjectId = String(row.subject_id ?? '').trim();
          return subjectId.length > 0 && (validSubjectIds.size === 0 || validSubjectIds.has(subjectId));
        })
        .map((row) => String(row.teacher_record_id ?? '').trim())
        .filter((value) => value.length > 0)
    );

    return Math.min(uniqueTeacherIds.size, this.effectiveSubjectCount());
  });
  readonly visibleTeacherInviteAssessment = computed<TeacherInviteAvailabilityAssessment | null>(() => {
    const assessment = this.teacherInviteAssessment();
    if (!assessment) return null;

    const nextPossibleSendAtMs = this.parseDateMs(assessment.nextPossibleSendAt);
    const hasFutureRetryWindow = nextPossibleSendAtMs !== null && nextPossibleSendAtMs > this.nowTick();

    if (assessment.likelyQuotaBlocked && !hasFutureRetryWindow && assessment.nextPossibleSendAt) {
      return {
        ...assessment,
        likelyQuotaBlocked: false,
        nextPossibleSendAt: null,
        availabilityMessage: 'Email sending appears available right now.',
      };
    }

    return assessment;
  });
  readonly showTeacherInviteWarning = computed<boolean>(() => {
    const assessment = this.visibleTeacherInviteAssessment();
    if (!assessment?.likelyQuotaBlocked) return false;

    const nextPossibleSendAtMs = this.parseDateMs(assessment.nextPossibleSendAt);
    return nextPossibleSendAtMs === null || nextPossibleSendAtMs > this.nowTick();
  });
  readonly showTeacherInviteRetryNote = computed<boolean>(() => {
    const assessment = this.visibleTeacherInviteAssessment();
    const nextPossibleSendAtMs = this.parseDateMs(assessment?.nextPossibleSendAt ?? null);
    return nextPossibleSendAtMs !== null && nextPossibleSendAtMs > this.nowTick();
  });
  readonly currentStudents = computed(() => this.detail()?.students ?? []);
  readonly subjectTeacherMap = computed<Record<string, TeacherRow | null>>(() => {
    const map: Record<string, TeacherRow | null> = {};
    const detail = this.detail();
    const teachersById = new Map(this.teacherRows().map((teacher) => [teacher.id, teacher] as const));

    (detail?.subjects ?? []).forEach((subject) => {
      const assignment = (detail?.teachers ?? []).find((teacherRow) => (teacherRow.subject_id ?? '') === subject.subject_id);
      map[subject.class_subject_id] = assignment ? (teachersById.get(assignment.teacher_record_id) ?? null) : null;
    });

    return map;
  });
  readonly validPreviewCount = computed(() => this.previewRows().filter((row) => row.level !== 'error').length);

  readonly visibleCandidates = computed(() =>
    this.candidates().filter((row) => row.current_status !== 'in_this_class')
  );

  readonly filteredCandidates = computed(() => {
    const q = this.rosterSearch().trim().toLowerCase();
    const filter = this.assignmentFilter();

    return this.visibleCandidates().filter((row) => {
      const matchesSearch = !q
        || [row.full_name, row.matricule ?? '', row.email ?? '', row.current_class_name ?? '', row.last_class_name ?? '']
          .some((value) => value.toLowerCase().includes(q));

      if (!matchesSearch) return false;
      if (filter === 'available') return row.current_status === 'available';
      if (filter === 'returning') return row.current_status === 'former';
      if (filter === 'blocked') return row.current_status === 'assigned_elsewhere';
      return row.current_status === 'available' || row.current_status === 'former';
    });
  });

  readonly assignableCandidates = computed(() => this.filteredCandidates().filter((row) => row.is_assignable));
  readonly blockedCandidates = computed(() => this.visibleCandidates().filter((row) => !row.is_assignable));
  readonly selectedCount = computed(() => this.selectedStudentIds().length);

  get singleInviteEmails(): InviteEmailBucket {
    return this.collectSingleInviteEmails();
  }

  get bulkInviteEmails(): InviteEmailBucket {
    return this.collectBulkInviteEmails(this.previewRows().filter((row) => row.level !== 'error'));
  }

  single = this.createSingleDraft();

  private nowTickInterval: ReturnType<typeof setInterval> | null = null;

  constructor() {
    addIcons({
      arrowBackOutline,
      createOutline,
      peopleOutline,
      checkmarkDoneOutline,
      refreshOutline,
      personAddOutline,
      trashOutline,
      alertCircleOutline,
      schoolOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    this.nowTickInterval = setInterval(() => this.nowTick.set(Date.now()), 30000);
    const requestedSegment = (this.route.snapshot.queryParamMap.get('segment') ?? '').trim();
    if (['overview', 'subjects', 'teachers', 'students'].includes(requestedSegment)) {
      this.segment.set(requestedSegment as 'overview' | 'subjects' | 'teachers' | 'students');
    }
    await this.reload();
  }

  ngOnDestroy(): void {
    if (this.nowTickInterval) {
      clearInterval(this.nowTickInterval);
      this.nowTickInterval = null;
    }
  }

  async reload(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    this.isLoading.set(true);
    this.errorMessage.set('');
    try {
      const detail = await this.classesService.getDetail(id);
      this.detail.set(detail);
      this.ensureEnrollmentDefaults();
      await this.loadTeacherRows(detail.summary.establishment_id);
      this.initializeSubjectTeacherStudio(detail);
      await this.loadRosterCandidates(detail.summary.id, detail.summary.academic_year_id);
      await this.refreshDeliveryStatus(detail.summary.establishment_id, detail.summary.id);
      await this.refreshTeacherInviteAssessment(detail.summary.establishment_id);
    } catch (error) {
      this.errorMessage.set(String((error as { message?: string } | null)?.message ?? 'Unable to load class.'));
      this.deliveryStatus.set(null);
      this.deliveryStatusError.set('');
    } finally {
      this.isLoading.set(false);
    }
  }


  async refreshTeacherInviteAssessment(establishmentId?: string): Promise<void> {
    try {
      this.teacherInviteAssessment.set(await this.teachersService.assessTeacherInviteAvailability({
        establishmentId,
        emailsRequested: 1,
      }));
    } catch {
      this.teacherInviteAssessment.set(null);
    }
  }

  async loadRosterCandidates(classId?: string, academicYearId?: string): Promise<void> {
    if (!classId || !academicYearId) return;
    this.rosterBusy.set(true);
    try {
      const rows = await this.classesService.listRosterCandidates(classId, academicYearId);
      this.candidates.set(rows);
      this.selectedStudentIds.set([]);
    } catch (error) {
      await this.presentToast(String((error as { message?: string } | null)?.message ?? 'Unable to load roster studio.'), 'danger');
    } finally {
      this.rosterBusy.set(false);
    }
  }

  onSegmentChange(event: Event): void {
    this.segment.set(((event as CustomEvent<{ value?: string }>).detail?.value ?? 'overview') as any);
  }

  readinessMeta(value: string | null | undefined) {
    return getClassReadinessMeta(value);
  }

  goBack(): void {
    void this.router.navigateByUrl(CLASS_ROUTES.list);
  }

  setOnboardingMode(mode: ClassOnboardingMode): void {
    this.onboardingMode.set(mode);
    this.importResult.set(null);
  }

  rosterTone(row: RosterCandidateRow): 'success' | 'warning' | 'danger' | 'medium' {
    if (row.current_status === 'available') return 'success';
    if (row.current_status === 'former') return 'warning';
    if (row.current_status === 'assigned_elsewhere') return 'danger';
    return 'medium';
  }

  isSelected(studentId: string): boolean {
    return this.selectedStudentIds().includes(studentId);
  }

  toggleSelection(studentId: string, checked: boolean): void {
    const set = new Set(this.selectedStudentIds());
    if (checked) set.add(studentId);
    else set.delete(studentId);
    this.selectedStudentIds.set(Array.from(set));
  }

  selectAllVisible(): void {
    this.selectedStudentIds.set(this.assignableCandidates().map((row) => row.id));
  }

  clearSelection(): void {
    this.selectedStudentIds.set([]);
  }

  useTemplate(): void {
    this.selectedFileName.set('students-import-template-for-class.csv');
    this.csvText.set(this.templateText);
    this.previewRows.set([]);
    this.importResult.set(null);
  }

  clearSelectedFile(): void {
    this.selectedFileName.set('');
    this.csvText.set('');
    this.previewRows.set([]);
    this.importResult.set(null);
  }

  async onCsvFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0] ?? null;

    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const isSupported =
      lowerName.endsWith('.csv') ||
      lowerName.endsWith('.tsv') ||
      lowerName.endsWith('.txt') ||
      file.type.includes('csv') ||
      file.type.startsWith('text/');

    if (!isSupported) {
      if (input) input.value = '';
      await this.presentToast('Please select a CSV, TSV, or text file.', 'warning');
      return;
    }

    this.readingFile.set(true);
    try {
      const content = await file.text();
      this.selectedFileName.set(file.name);
      this.csvText.set(content.replace(/^\uFEFF/, ''));
      this.previewRows.set([]);
      this.importResult.set(null);

      if (!this.csvText().trim()) {
        await this.presentToast('The selected file is empty.', 'warning');
        return;
      }

      await this.presentToast(`Loaded ${file.name}.`, 'success');
      await this.previewBulkImport();
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Failed to read the selected file.', 'danger');
    } finally {
      this.readingFile.set(false);
      if (input) input.value = '';
    }
  }

  async previewBulkImport(): Promise<void> {
    if (!this.csvText().trim()) {
      this.previewRows.set([]);
      this.importResult.set(null);
      await this.presentToast('Add or choose a CSV file first.', 'warning');
      return;
    }

    const summary = this.summary();
    if (!summary) {
      await this.presentToast('Class context is not loaded yet.', 'warning');
      return;
    }

    this.onboardingBusy.set(true);
    try {
      const rows = this.processor.parseRawText(this.csvText());
      let previewRows = await this.processor.validateRows(rows);
      previewRows = previewRows.map((row) => ({
        ...row,
        resolved_class_id: summary.id,
        resolved_academic_year_id: summary.academic_year_id,
        messages: [
          ...row.messages.filter((message) => !message.includes('Student can still be created without enrollment and assigned later from the detail page.')),
          `Enrollment target forced from current class context: ${summary.display_name || summary.name}${summary.academic_year_name ? ` · ${summary.academic_year_name}` : ''}.`,
        ],
        level: row.level === 'warning' ? 'valid' : row.level,
      }));
      this.previewRows.set(previewRows);
      this.importResult.set(null);

      if (!previewRows.length) {
        await this.presentToast('No rows were detected.', 'warning');
      }
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Failed to preview import.', 'danger');
    } finally {
      this.onboardingBusy.set(false);
    }
  }

  async executeImport(): Promise<void> {
    if (!this.validPreviewCount()) {
      await this.presentToast('There are no valid rows to import.', 'warning');
      return;
    }

    this.importingBusy.set(true);
    try {
      this.importResult.set(await this.processor.executeImport(this.previewRows()));
      await this.presentToast('Students imported. Student and parent invite emails were queued when needed, and automatic retry is active (4 seconds between 2 deliveries).', 'success');
      this.clearSingleAndBulkDraftsAfterSuccess(false);
      await this.reload();
      this.segment.set('students');
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Student import failed.', 'danger');
    } finally {
      this.importingBusy.set(false);
    }
  }

  async saveSingle(): Promise<void> {
    const summary = this.summary();
    if (!summary) {
      await this.presentToast('Class context is not loaded yet.', 'warning');
      return;
    }

    this.onboardingBusy.set(true);
    try {
      const parents = [
        this.single.father_full_name || this.single.father_email || this.single.father_phone || this.single.father_whatsapp_number
          ? {
              full_name: this.single.father_full_name || null,
              email: this.single.father_email || null,
              phone: this.single.father_phone || null,
              whatsapp_number: this.single.father_whatsapp_number || null,
              occupation: null,
              relationship_type: 'parent' as const,
              send_invite: !!this.single.father_send_invite,
              role_label: 'father' as const,
            }
          : null,
        this.single.mother_full_name || this.single.mother_email || this.single.mother_phone || this.single.mother_whatsapp_number
          ? {
              full_name: this.single.mother_full_name || null,
              email: this.single.mother_email || null,
              phone: this.single.mother_phone || null,
              whatsapp_number: this.single.mother_whatsapp_number || null,
              occupation: null,
              relationship_type: 'parent' as const,
              send_invite: !!this.single.mother_send_invite,
              role_label: 'mother' as const,
            }
          : null,
      ].filter((item) => !!item);

      const result = await this.processor.createSingle({
        student: {
          full_name: this.single.full_name,
          first_name: this.single.first_name || null,
          last_name: this.single.last_name || null,
          email: this.single.email || null,
          phone: this.single.phone || null,
          whatsapp_number: this.single.whatsapp_number || null,
          preferred_contact_channel: this.single.preferred_contact_channel as any,
          sex: this.single.sex || null,
          date_of_birth: this.single.date_of_birth || null,
          place_of_birth: this.single.place_of_birth || null,
          education_subsystem: (this.single.education_subsystem || null) as any,
          admission_date: this.single.admission_date || null,
          is_repeater: this.single.is_repeater,
          notes: this.single.notes || null,
          matricule: null,
        },
        enrollment: {
          class_id: summary.id,
          academic_year_id: summary.academic_year_id,
          enrollment_number: this.single.enrollment_number || null,
          enrollment_date: this.single.enrollment_date || null,
          status: 'active',
        },
        parents: parents as any,
        send_student_invite: this.single.send_student_invite,
      });

      await this.presentToast(
        `Student created and enrolled in ${summary.display_name || summary.name}. ${result.inviteSent ? 'At least one student or parent invite email was delivered now.' : 'Student and parent invite emails were queued for gradual delivery.'} Automatic retry remains active (${Math.round((result.deliveryGapMs ?? 4000) / 1000)} seconds between 2 deliveries).`,
        'success',
      );
      this.clearSingleAndBulkDraftsAfterSuccess(true);
      await this.reload();
      this.segment.set('students');
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Failed to create student.', 'danger');
    } finally {
      this.onboardingBusy.set(false);
    }
  }

  async enrollOne(row: RosterCandidateRow): Promise<void> {
    const summary = this.summary();
    if (!summary || !row.is_assignable) return;
    this.rosterBusy.set(true);
    try {
      await this.classesService.enrollStudent(summary.id, summary.academic_year_id, row.id);
      await this.presentToast(`${row.full_name} enrolled in ${summary.display_name || summary.name}.`, 'success');
      await this.reload();
    } catch (error) {
      await this.presentToast(String((error as { message?: string } | null)?.message ?? 'Failed to enroll student.'), 'danger');
    } finally {
      this.rosterBusy.set(false);
    }
  }

  async enrollSelected(): Promise<void> {
    const summary = this.summary();
    if (!summary || !this.selectedStudentIds().length) return;

    this.rosterBusy.set(true);
    try {
      const result = await this.classesService.enrollStudentsBulk(summary.id, summary.academic_year_id, this.selectedStudentIds());
      if (result.failed.length) {
        await this.presentToast(`${result.successCount} enrolled, ${result.failed.length} blocked.`, 'warning');
      } else {
        await this.presentToast(`${result.successCount} students enrolled successfully.`, 'success');
      }
      await this.reload();
    } catch (error) {
      await this.presentToast(String((error as { message?: string } | null)?.message ?? 'Bulk enrollment failed.'), 'danger');
    } finally {
      this.rosterBusy.set(false);
    }
  }

  async removeEnrollment(student: ClassStudentRow): Promise<void> {
    if (!student.student_enrollment_id) return;
    this.rosterBusy.set(true);
    try {
      await this.classesService.unenrollStudent(student.student_enrollment_id);
      await this.presentToast(`${student.student_full_name} removed from class.`, 'success');
      await this.reload();
    } catch (error) {
      await this.presentToast(String((error as { message?: string } | null)?.message ?? 'Unable to remove student.'), 'danger');
    } finally {
      this.rosterBusy.set(false);
    }
  }


  deliveryInterpretation(status: InviteQueueStatus | null): string {
    if (!status) return '';
    if (status.interpretation) return status.interpretation;

    const rateLimitedRows = (status.recentFailures ?? []).filter((item) => this.isRateLimited(item.lastError));
    const nextAttempt = this.findEarliestRetryAt(status);
    if (status.counts.sent > 0 && status.counts.queued > 0 && rateLimitedRows.length > 0) {
      return nextAttempt
        ? `${status.counts.sent} invites were sent. ${status.counts.queued} are still queued because the email provider quota or rate limit was reached. Automatic retry is active and should resume after ${nextAttempt}.`
        : `${status.counts.sent} invites were sent. ${status.counts.queued} are still queued because the email provider quota or rate limit was reached. Automatic retry is active and will resume when the provider allows new sends again.`;
    }
    if (status.counts.queued > 0 && rateLimitedRows.length > 0) {
      return nextAttempt
        ? `${status.counts.queued} invite email(s) are queued because the email provider quota or rate limit was reached. Automatic retry is active and should resume after ${nextAttempt}.`
        : `${status.counts.queued} invite email(s) are queued because the email provider quota or rate limit was reached. Automatic retry is active and will resume when the provider allows new sends again.`;
    }
    return `Sent: ${status.counts.sent}, queued: ${status.counts.queued}, processing: ${status.counts.processing}.`;
  }

  deliveryAvailabilityText(status: InviteQueueStatus | null): string {
    if (!status) return '';
    const nextAttempt = this.findEarliestRetryAt(status);
    const schedulerFrequency = Math.max(Number(status.processingConfig?.recommendedSchedulerFrequencyMinutes ?? 1), 1);
    if (nextAttempt) {
      return `Automatic retry is active. The scheduler checks the queue about every ${schedulerFrequency} minute${schedulerFrequency > 1 ? 's' : ''} and should resume sending after ${nextAttempt}.`;
    }
    if ((status.recentFailures ?? []).some((item) => this.isRateLimited(item.lastError))) {
      return `Automatic retry is active. The scheduler checks the queue about every ${schedulerFrequency} minute${schedulerFrequency > 1 ? 's' : ''} and will resume once the provider quota resets.`;
    }
    return `Automatic retry is active. The scheduler checks the queue about every ${schedulerFrequency} minute${schedulerFrequency > 1 ? 's' : ''}.`;
  }

  private parseDateMs(value: string | null | undefined): number | null {
    if (!value) return null;
    const parsed = new Date(value).getTime();
    return Number.isNaN(parsed) ? null : parsed;
  }

  isRateLimited(message: string | null | undefined): boolean {
    const value = String(message ?? '').toLowerCase();
    return ['too many requests', 'daily email sending quota', 'quota', 'rate limit', '429', 'limit reached', 'exceeded']
      .some((pattern) => value.includes(pattern));
  }

  private findEarliestRetryAt(status: InviteQueueStatus | null): string | null {
    if (!status) return null;
    const now = this.nowTick();
    const nextAttemptValues = (status.recentFailures ?? [])
      .filter((item) => this.isRateLimited(item.lastError) && !!item.nextAttemptAt)
      .map((item) => item.nextAttemptAt as string)
      .filter((value) => {
        const parsed = this.parseDateMs(value);
        return parsed !== null && parsed > now;
      })
      .sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
    return nextAttemptValues[0] ?? null;
  }

  hasWhatsappOption(item: InviteQueueStatus['recentFailures'][number]): boolean {
    return !!item.whatsappLink;
  }

  async openWhatsappLink(item: InviteQueueStatus['recentFailures'][number]): Promise<void> {
    if (!item.whatsappLink) {
      await this.presentToast('No WhatsApp number was found for this invite.', 'warning');
      return;
    }
    window.open(item.whatsappLink, '_blank', 'noopener');
  }

  async copyInviteCode(item: InviteQueueStatus['recentFailures'][number]): Promise<void> {
    if (!item.inviteCode) {
      await this.presentToast('No invite code available for this row.', 'warning');
      return;
    }

    try {
      await navigator.clipboard.writeText(item.inviteCode);
      await this.presentToast(`Invite code copied for ${item.recipientName || item.recipientEmail || 'recipient'}.`, 'success');
    } catch {
      await this.presentToast(`Invite code: ${item.inviteCode}`, 'primary');
    }
  }



  deliveryStatusTone(status: InviteRecipientStatus['status']): 'success' | 'warning' | 'medium' | 'danger' | 'dark' {
    if (status === 'sent') return 'success';
    if (status === 'queued') return 'warning';
    if (status === 'processing') return 'medium';
    if (status === 'dead_letter') return 'dark';
    return 'danger';
  }

  filteredRecipientStatuses(status: InviteQueueStatus | null): InviteRecipientStatus[] {
    const rows = status?.recipientStatuses ?? [];
    const filter = this.deliveryStatusFilter();
    if (filter === 'sent') return rows.filter((item) => item.status === 'sent');
    if (filter === 'pending') return rows.filter((item) => item.status === 'queued' || item.status === 'processing');
    if (filter === 'failed') return rows.filter((item) => item.status === 'failed' || item.status === 'dead_letter');
    return rows;
  }

  isRetryingInvite(inviteId: number): boolean {
    return this.retryingInviteIds().includes(inviteId);
  }

  async retryInvite(item: InviteRecipientStatus): Promise<void> {
    const summary = this.summary();
    if (!summary || !item.canRetry) return;

    this.retryingInviteIds.set([...new Set([...this.retryingInviteIds(), item.inviteId])]);
    try {
      const result = await this.processor.safeRetryInviteEmails({
        establishmentId: summary.establishment_id,
        classId: summary.id,
        inviteIds: [item.inviteId],
        statuses: [item.status === 'processing' ? 'processing' : item.status === 'queued' ? 'queued' : 'failed', 'dead_letter'],
        batchSize: 1,
        rounds: 1,
      });
      await this.presentToast(result.retriedInviteIds.length ? 'Invite email was retried in safe mode.' : 'Nothing needed to be retried for this invite.', result.retriedInviteIds.length ? 'success' : 'warning');
      await this.refreshDeliveryStatus(summary.establishment_id, summary.id);
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Unable to retry this invite.', 'danger');
    } finally {
      this.retryingInviteIds.set(this.retryingInviteIds().filter((value) => value !== item.inviteId));
    }
  }

  async retryAllPendingInvites(): Promise<void> {
    const summary = this.summary();
    if (!summary) return;

    this.retryingAllPending.set(true);
    try {
      const result = await this.processor.safeRetryInviteEmails({
        establishmentId: summary.establishment_id,
        classId: summary.id,
        statuses: ['queued', 'failed', 'dead_letter'],
        batchSize: 12,
        rounds: 3,
      });
      const baseMessage = result.retriedInviteIds.length
        ? `${result.retriedInviteIds.length} invite email(s) were retried in safe mode.`
        : 'No pending invite email needed retry.';
      const suffix = result.stoppedDueToQuota
        ? ' Delivery stopped because the provider quota or rate limit was reached again.'
        : result.remainingQueued > 0
          ? ` ${result.remainingQueued} invite(s) are still pending for a later safe retry.`
          : ' All pending invite emails for this class have been processed.';
      await this.presentToast(baseMessage + suffix, result.retriedInviteIds.length ? 'success' : 'warning');
      await this.refreshDeliveryStatus(summary.establishment_id, summary.id);
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Unable to retry pending invites.', 'danger');
    } finally {
      this.retryingAllPending.set(false);
    }
  }

  async refreshDeliveryStatus(establishmentId?: string, classId?: string): Promise<void> {
    this.deliveryStatusLoading.set(true);
    this.deliveryStatusError.set('');
    try {
      this.deliveryStatus.set(await this.processor.getInviteQueueStatus(establishmentId, classId));
    } catch (error: any) {
      this.deliveryStatusError.set(error?.message ?? 'Unable to load invite delivery status.');
    } finally {
      this.deliveryStatusLoading.set(false);
    }
  }


  async copyClassTimetable(): Promise<void> {
    const summary = this.summary();
    if (!summary || this.timetableActionBusy()) return;

    this.timetableActionBusy.set(true);
    try {
      const entries = await this.timetableCommunication.getClassTimetable(summary.id, summary.establishment_id);
      const text = this.timetableCommunication.buildTimetableText({
        audience: 'student',
        title: summary.display_name || summary.name,
        entries,
      });
      await this.timetableCommunication.copyText(text);
      await this.presentToast(entries.length ? 'Class timetable copied to clipboard.' : 'No class timetable exists yet, but an empty summary was copied.', 'success');
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Unable to copy the class timetable.', 'danger');
    } finally {
      this.timetableActionBusy.set(false);
    }
  }

  async downloadClassTimetable(): Promise<void> {
    const summary = this.summary();
    if (!summary || this.timetableActionBusy()) return;

    this.timetableActionBusy.set(true);
    try {
      const entries = await this.timetableCommunication.getClassTimetable(summary.id, summary.establishment_id);
      const text = this.timetableCommunication.buildTimetableText({
        audience: 'student',
        title: summary.display_name || summary.name,
        entries,
      });
      const filename = `${this.timetableCommunication.sanitizeFileName(summary.display_name || summary.name)}-timetable.txt`;
      this.timetableCommunication.downloadTextFile(filename, text);
      await this.presentToast('Class timetable downloaded.', 'success');
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Unable to download the class timetable.', 'danger');
    } finally {
      this.timetableActionBusy.set(false);
    }
  }

  async emailClassTimetable(audience: TimetableAudience): Promise<void> {
    const summary = this.summary();
    if (!summary || this.timetableActionBusy()) return;

    this.timetableActionBusy.set(true);
    try {
      const result = await this.timetableCommunication.queueClassTimetableEmails({
        classId: summary.id,
        establishmentId: summary.establishment_id,
        notifyTeachers: audience === 'teacher',
        notifyStudents: audience === 'student',
        notifyParents: audience === 'parent',
      });

      const audienceLabel = audience === 'teacher' ? 'teachers' : audience === 'student' ? 'students' : 'parents';
      const audienceQueued = audience === 'teacher'
        ? result.teachersQueued
        : audience === 'student'
          ? result.studentsQueued
          : result.parentsQueued;

      if (audienceQueued > 0) {
        await this.presentToast(
          `${audienceQueued} ${audienceLabel} queued. Sent now: ${result.kickoffSent}. Still queued: ${Math.max(result.queuedTotal - result.kickoffSent - result.kickoffFailed, 0)}.`,
          'success'
        );
      } else {
        await this.presentToast(`No ${audienceLabel} with an email were found for this class timetable.`, 'warning');
      }
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Unable to queue the timetable email.', 'danger');
    } finally {
      this.timetableActionBusy.set(false);
    }
  }

  teacherAssignmentForSubject(subjectId: string): string | null {
    const row = (this.detail()?.teachers ?? []).find((item) => (item.subject_id ?? '') === subjectId);
    return row?.teacher_record_id ?? null;
  }

  teacherNameForSubject(subjectId: string): string | null {
    const row = (this.detail()?.teachers ?? []).find((item) => (item.subject_id ?? '') === subjectId);
    return row?.teacher_full_name ?? null;
  }

  selectedTeacherForClassSubject(classSubjectId: string): TeacherRow | null {
    const teacherId = this.subjectTeacherSelections()[classSubjectId] ?? '';
    return this.teacherRows().find((teacher) => teacher.id === teacherId) ?? null;
  }

  subjectTeacherStatusTone(classSubjectId: string): 'success' | 'warning' | 'danger' | 'medium' {
    const validation = this.subjectTeacherValidation()[classSubjectId];
    if (!validation) return 'medium';
    if (validation.blockingReason) return 'danger';
    if ((validation.warnings ?? []).length) return 'warning';
    return 'success';
  }

  subjectTeacherStatusLabel(classSubjectId: string): string {
    const validation = this.subjectTeacherValidation()[classSubjectId];
    if (!validation) return 'Select a teacher to check hourly load.';
    if (validation.blockingReason) return validation.blockingReason;
    if ((validation.warnings ?? []).length) return validation.warnings[0];
    return `Teacher can be assigned. Estimated subject load: ${validation.estimatedSubjectHours}h/week.`;
  }

  subjectTeacherLoadLabel(classSubjectId: string): string {
    const validation = this.subjectTeacherValidation()[classSubjectId];
    if (!validation) return '';
    const dayLabel = validation.projectedDayHours != null
      ? ` · projected busiest day ${validation.projectedDayHours}h/${validation.maxDayHours}h`
      : '';
    return `Projected weekly load ${validation.projectedWeeklyHours}h/${validation.maxWeeklyHours}h${dayLabel}`;
  }

  isSubjectTeacherBusy(classSubjectId: string): boolean {
    return !!this.subjectTeacherBusy()[classSubjectId];
  }

  canAssignSelectedTeacher(classSubjectId: string): boolean {
    const teacherId = this.subjectTeacherSelections()[classSubjectId] ?? '';
    const validation = this.subjectTeacherValidation()[classSubjectId];
    return !!teacherId && !!validation && !validation.blockingReason;
  }

  trackTeacherById(_: number, teacher: TeacherRow): string {
    return teacher.id;
  }

  draftForSubject(classSubjectId: string): QuickTeacherDraft {
    const draft = this.subjectTeacherDrafts()[classSubjectId];
    return draft ?? this.createTeacherDraft('');
  }

  updateSubjectTeacherSelection(classSubjectId: string, value: string | null | undefined): void {
    const next = { ...this.subjectTeacherSelections() };
    next[classSubjectId] = String(value ?? '');
    this.subjectTeacherSelections.set(next);
    this.subjectTeacherValidation.set({
      ...this.subjectTeacherValidation(),
      [classSubjectId]: null,
    });
  }

  updateTeacherDraftField(classSubjectId: string, key: keyof QuickTeacherDraft, value: string | boolean): void {
    const drafts = { ...this.subjectTeacherDrafts() };
    const current = { ...this.draftForSubject(classSubjectId) };
    (current as Record<string, string | boolean>)[key] = value;
    drafts[classSubjectId] = current;
    this.subjectTeacherDrafts.set(drafts);
  }

  toggleCreateTeacherPanel(classSubjectId: string): void {
    const next = { ...this.subjectTeacherCreateOpen() };
    next[classSubjectId] = !next[classSubjectId];
    this.subjectTeacherCreateOpen.set(next);
  }

  async checkTeacherForSubject(classSubjectId: string): Promise<void> {
    const teacherId = this.subjectTeacherSelections()[classSubjectId] ?? '';
    const summary = this.summary();
    if (!summary || !teacherId) {
      await this.presentToast('Select a teacher first.', 'warning');
      return;
    }

    this.setSubjectTeacherBusy(classSubjectId, true);
    try {
      const validation = await this.teachersService.validateTeacherSubjectAssignment(classSubjectId, teacherId, summary.establishment_id);
      this.subjectTeacherValidation.set({
        ...this.subjectTeacherValidation(),
        [classSubjectId]: validation,
      });
      await this.presentToast(validation.blockingReason ? validation.blockingReason : 'Teacher load checked successfully.', validation.blockingReason ? 'warning' : 'success');
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Unable to validate this teacher for the subject.', 'danger');
    } finally {
      this.setSubjectTeacherBusy(classSubjectId, false);
    }
  }

  async assignSelectedTeacherToSubject(classSubjectId: string, subjectName: string): Promise<void> {
    const teacherId = this.subjectTeacherSelections()[classSubjectId] ?? '';
    const summary = this.summary();
    if (!summary || !teacherId) {
      await this.presentToast('Select a teacher first.', 'warning');
      return;
    }

    this.setSubjectTeacherBusy(classSubjectId, true);
    try {
      const validation = await this.teachersService.validateTeacherSubjectAssignment(classSubjectId, teacherId, summary.establishment_id);
      this.subjectTeacherValidation.set({
        ...this.subjectTeacherValidation(),
        [classSubjectId]: validation,
      });

      if (validation.blockingReason) {
        await this.presentToast(validation.blockingReason, 'warning');
        return;
      }

      await this.teachersService.assignTeacherToClassSubject(teacherId, summary.id, validation.targetSubjectId ?? '', summary.establishment_id);
      await this.presentToast(`Teacher assigned to ${subjectName}.`, 'success');
      await this.reload();
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Unable to assign the teacher to this subject.', 'danger');
    } finally {
      this.setSubjectTeacherBusy(classSubjectId, false);
    }
  }

  async createTeacherAndAssign(classSubjectId: string, subjectId: string, subjectName: string): Promise<void> {
    const summary = this.summary();
    const draft = this.draftForSubject(classSubjectId);
    if (!summary) return;

    const payload: TeacherCreateInput = {
      establishment_id: summary.establishment_id,
      full_name: draft.full_name,
      email: draft.email || null,
      phone: draft.phone || null,
      whatsapp_number: draft.whatsapp_number || null,
      specialization: draft.specialization || subjectName || null,
    };

    this.setSubjectTeacherBusy(classSubjectId, true);
    try {
      const result = draft.send_invite
        ? await this.teachersService.createAndInvite(payload)
        : { teacher: await this.teachersService.create(payload), invite: null, emailSent: false };

      const validation = await this.teachersService.validateTeacherSubjectAssignment(classSubjectId, result.teacher.id, summary.establishment_id);
      this.subjectTeacherValidation.set({
        ...this.subjectTeacherValidation(),
        [classSubjectId]: validation,
      });

      if (validation.blockingReason) {
        await this.presentToast(`Teacher created but not assigned yet: ${validation.blockingReason}`, 'warning');
        await this.loadTeacherRows(summary.establishment_id);
        this.updateSubjectTeacherSelection(classSubjectId, result.teacher.id);
        return;
      }

      await this.teachersService.assignTeacherToClassSubject(result.teacher.id, summary.id, subjectId, summary.establishment_id);
      await this.loadTeacherRows(summary.establishment_id);
      this.subjectTeacherCreateOpen.set({
        ...this.subjectTeacherCreateOpen(),
        [classSubjectId]: false,
      });
      this.subjectTeacherDrafts.set({
        ...this.subjectTeacherDrafts(),
        [classSubjectId]: this.createTeacherDraft(subjectName),
      });
      await this.presentToast(draft.send_invite ? `Teacher created, invite prepared, and assigned to ${subjectName}.` : `Teacher created and assigned to ${subjectName}.`, 'success');
      await this.reload();
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Unable to create and assign the teacher.', 'danger');
    } finally {
      this.setSubjectTeacherBusy(classSubjectId, false);
    }
  }

  goToTeacherImport(classSubjectId?: string): void {
    const summary = this.summary();
    const queryParams: Record<string, string> = {};
    if (summary?.id) queryParams['classId'] = summary.id;
    if (classSubjectId) queryParams['classSubjectId'] = classSubjectId;
    void this.router.navigate(['/establishment-admin/teachers/import'], { queryParams });
  }

  private async loadTeacherRows(establishmentId?: string): Promise<void> {
    if (!establishmentId) return;
    this.teacherRows.set(await this.teachersService.list(establishmentId));
  }

  private initializeSubjectTeacherStudio(detail: ClassDetailRow): void {
    const selectionMap: SubjectTeacherChoiceMap = {};
    const createOpenMap: SubjectTeacherCreateOpenMap = {};
    const draftMap: SubjectTeacherDraftMap = {};

    detail.subjects.forEach((subject) => {
      const currentTeacherId = this.teacherAssignmentForSubject(subject.subject_id) ?? '';
      selectionMap[subject.class_subject_id] = currentTeacherId;
      createOpenMap[subject.class_subject_id] = false;
      draftMap[subject.class_subject_id] = this.createTeacherDraft(subject.subject_name);
    });

    this.subjectTeacherSelections.set(selectionMap);
    this.subjectTeacherCreateOpen.set(createOpenMap);
    this.subjectTeacherDrafts.set(draftMap);
    this.subjectTeacherValidation.set({});
    this.subjectTeacherBusy.set({});
  }

  private createTeacherDraft(subjectName: string): QuickTeacherDraft {
    return {
      full_name: '',
      email: '',
      phone: '',
      whatsapp_number: '',
      specialization: subjectName || '',
      send_invite: true,
    };
  }

  private setSubjectTeacherBusy(classSubjectId: string, busy: boolean): void {
    this.subjectTeacherBusy.set({
      ...this.subjectTeacherBusy(),
      [classSubjectId]: busy,
    });
  }

  async presentToast(message: string, color: 'success' | 'warning' | 'danger' | 'primary'): Promise<void> {
    const toast = await this.toastController.create({ message, color, duration: 2800, position: 'top' });
    await toast.present();
  }

  get templateText(): string {
    return [
      'full_name,email,phone,whatsapp_number,sex,date_of_birth,education_subsystem,father_full_name,father_email,father_phone,father_send_invite,mother_full_name,mother_email,mother_phone,mother_send_invite,send_student_invite',
      'John Doe,john@example.com,,,,2012-05-01,Anglophone,Mr Doe,father@example.com,677001122,true,Mrs Doe,mother@example.com,677001133,true,true',
    ].join('\n');
  }

  private createSingleDraft() {
    return {
      full_name: '',
      first_name: '',
      last_name: '',
      email: '',
      phone: '',
      whatsapp_number: '',
      preferred_contact_channel: 'email',
      sex: '',
      date_of_birth: '',
      place_of_birth: '',
      education_subsystem: '',
      admission_date: '',
      is_repeater: false,
      notes: '',
      enrollment_number: '',
      enrollment_date: new Date().toISOString().slice(0, 10),
      send_student_invite: true,
      father_full_name: '',
      father_email: '',
      father_phone: '',
      father_whatsapp_number: '',
      father_send_invite: true,
      mother_full_name: '',
      mother_email: '',
      mother_phone: '',
      mother_whatsapp_number: '',
      mother_send_invite: true,
    };
  }

  private ensureEnrollmentDefaults(): void {
    if (!this.single.enrollment_date) {
      this.single.enrollment_date = new Date().toISOString().slice(0, 10);
    }
  }


  private normalizeEmail(value: unknown): string | null {
    const cleaned = String(value ?? '').trim().toLowerCase();
    if (!cleaned) return null;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned) ? cleaned : null;
  }

  private uniqueEmails(values: Array<string | null | undefined>): string[] {
    return [...new Set(values.map((value) => this.normalizeEmail(value)).filter((value): value is string => !!value))];
  }

  private collectSingleInviteEmails(): InviteEmailBucket {
    return {
      studentEmails: this.single.send_student_invite ? this.uniqueEmails([this.single.email]) : [],
      parentEmails: this.uniqueEmails([
        this.single.father_send_invite ? this.single.father_email : null,
        this.single.mother_send_invite ? this.single.mother_email : null,
      ]),
    };
  }

  private collectBulkInviteEmails(rows: StudentImportPreviewRow[]): InviteEmailBucket {
    const studentEmails: string[] = [];
    const parentEmails: string[] = [];

    rows.forEach((row) => {
      if (row.draft.send_student_invite) {
        studentEmails.push(row.draft.email ?? '');
      }
      row.draft.parents.forEach((parent) => {
        if (parent.send_invite) {
          parentEmails.push(parent.email ?? '');
        }
      });
    });

    return {
      studentEmails: this.uniqueEmails(studentEmails),
      parentEmails: this.uniqueEmails(parentEmails),
    };
  }

  private clearSingleAndBulkDraftsAfterSuccess(clearBulk: boolean): void {
    this.single = this.createSingleDraft();
    this.ensureEnrollmentDefaults();
    if (clearBulk) {
      this.previewRows.set([]);
      this.importResult.set(null);
      this.selectedFileName.set('');
      this.csvText.set('');
    }
  }
}

