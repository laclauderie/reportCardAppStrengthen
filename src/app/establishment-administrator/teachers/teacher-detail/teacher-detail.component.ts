import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  IonBackButton,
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
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonText,
  IonTitle,
  IonToggle,
  IonToolbar,
  ToastController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  personOutline,
  mailOutline,
  callOutline,
  schoolOutline,
  refreshOutline,
  trashOutline,
  createOutline,
  saveOutline,
  checkmarkCircleOutline,
  closeCircleOutline,
  shieldCheckmarkOutline,
  shieldHalfOutline,
} from 'ionicons/icons';

import { TeachersService } from '../../../services/teachers.service';
import { AssignSubjectComponent } from '../components/assign-subject/assign-subject.component';
import { TimetableDndComponent } from '../components/timetable-dnd/timetable-dnd.component';
import {
  TeacherAssignmentRow,
  TeacherManagedClassRow,
  TeacherRow,
  TeacherTimetableEntryRow,
} from '../../../config/teachers.types';
import { TeacherLoadSummary } from '../../../services/teachers.service';
import { TimetableCommunicationService } from '../../../services/timetable-communication.service';

@Component({
  selector: 'app-teacher-detail',
  templateUrl: './teacher-detail.component.html',
  styleUrls: ['./teacher-detail.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonBackButton,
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
    IonItem,
    IonLabel,
    IonList,
    IonNote,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonText,
    IonTitle,
    IonToggle,
    IonToolbar,
    AssignSubjectComponent,
    TimetableDndComponent,
  ],
})
export class TeacherDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(TeachersService);
  private readonly toast = inject(ToastController);
  private readonly timetableCommunication = inject(TimetableCommunicationService);

  teacherId = '';
  teacher: TeacherRow | null = null;
  classes: TeacherManagedClassRow[] = [];
  assignments: TeacherAssignmentRow[] = [];
  allTimetableEntries: TeacherTimetableEntryRow[] = [];
  visibleTimetableEntries: TeacherTimetableEntryRow[] = [];
  loadSummary: TeacherLoadSummary | null = null;

  editForm = {
    full_name: '',
    email: '',
    phone: '',
    whatsapp_number: '',
    specialization: '',
    status: 'active' as TeacherRow['status'],
  };

  selectedTimetableClassId = 'all';
  loading = false;
  savingProfile = false;
  bulkGradeBusy = false;
  savingAssignmentIds = new Set<string>();
  removingAssignmentIds = new Set<string>();
  timetableActionBusy = false;

  constructor() {
    addIcons({
      personOutline,
      mailOutline,
      callOutline,
      schoolOutline,
      refreshOutline,
      trashOutline,
      createOutline,
      saveOutline,
      checkmarkCircleOutline,
      closeCircleOutline,
      shieldCheckmarkOutline,
      shieldHalfOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    this.teacherId = String(this.route.snapshot.paramMap.get('id') ?? '').trim();
    await this.load();
  }

  get authorizedAssignmentKeys(): Set<string> {
    const keys = new Set<string>();
    for (const item of this.assignments) {
      keys.add(`${item.class_id}::${item.subject_id ?? '*'}`);
    }
    return keys;
  }

  get hiddenUnauthorizedTimetableCount(): number {
    const selectedClassId = String(this.selectedTimetableClassId ?? 'all');
    return this.allTimetableEntries.filter((entry) => {
      if (entry.teacher_record_id) return false;
      if (selectedClassId !== 'all' && entry.class_id !== selectedClassId) return false;
      return !this.isEntryAuthorized(entry);
    }).length;
  }

  get activeAssignmentsCount(): number {
    return this.assignments.length;
  }

  get gradeEnabledCount(): number {
    return this.assignments.filter((item) => item.can_enter_grades === true).length;
  }

  get assignedTimetableCount(): number {
    return this.allTimetableEntries.filter((entry) => entry.teacher_record_id === this.teacherId).length;
  }


  get loadSummaryBadges(): Array<{ label: string; color: 'success' | 'warning' | 'danger' }> {
    if (!this.loadSummary) return [];
    const weeklyColor: 'success' | 'warning' | 'danger' =
      this.loadSummary.weeklyAssignedHours > this.loadSummary.maxWeeklyHours
        ? 'danger'
        : this.loadSummary.weeklyAssignedHours >= this.loadSummary.maxWeeklyHours - 2
          ? 'warning'
          : 'success';

    return [
      { label: `Weekly ${this.loadSummary.weeklyAssignedHours}h / ${this.loadSummary.maxWeeklyHours}h`, color: weeklyColor },
      ...Object.entries(this.loadSummary.dayAssignedHours).map(
        ([day, hours]): { label: string; color: 'success' | 'warning' | 'danger' } => ({
          label: `Day ${day}: ${hours}h / 4h`,
          color: hours > 4 ? 'danger' : hours >= 3 ? 'warning' : 'success',
        }),
      ),
    ];
  }


  get masterClasses(): TeacherManagedClassRow[] {
    return this.classes.filter((item) => item.class_master_teacher_record_id === this.teacherId);
  }

  get isProfileDirty(): boolean {
    if (!this.teacher) return false;
    return (
      this.editForm.full_name !== this.teacher.full_name ||
      this.editForm.email !== (this.teacher.email ?? '') ||
      this.editForm.phone !== (this.teacher.phone ?? '') ||
      this.editForm.whatsapp_number !== (this.teacher.whatsapp_number ?? '') ||
      this.editForm.specialization !== (this.teacher.specialization ?? '') ||
      this.editForm.status !== this.teacher.status
    );
  }

  async load(): Promise<void> {
    if (!this.teacherId) return;

    this.loading = true;
    try {
      const [teacher, classes, assignments, timetableEntries, loadSummary] = await Promise.all([
        this.service.getById(this.teacherId),
        this.service.listManagedClasses(),
        this.service.listAssignmentsForTeacher(this.teacherId),
        this.service.listTimetableEntries(),
        this.service.summarizeTeacherLoad(this.teacherId),
      ]);

      this.teacher = teacher;
      this.classes = classes;
      this.assignments = assignments;
      this.allTimetableEntries = timetableEntries;
      this.loadSummary = loadSummary;
      this.syncEditForm();
      this.applyTimetableFilter();

      if (!teacher) {
        await this.showToast('Teacher record not found.', 'danger');
      }
    } catch (error: any) {
      await this.showToast(error?.message || 'Error loading teacher data.', 'danger');
    } finally {
      this.loading = false;
    }
  }

  onTimetableClassChange(): void {
    this.applyTimetableFilter();
  }

  isEntryAuthorized(entry: TeacherTimetableEntryRow): boolean {
    return (
      this.authorizedAssignmentKeys.has(`${entry.class_id}::${entry.subject_id}`) ||
      this.authorizedAssignmentKeys.has(`${entry.class_id}::*`)
    );
  }

  applyTimetableFilter(): void {
    const selectedClassId = String(this.selectedTimetableClassId ?? 'all');

    this.visibleTimetableEntries = this.allTimetableEntries.filter((entry) => {
      const classMatches = selectedClassId === 'all' || entry.class_id === selectedClassId;
      const isOwned = entry.teacher_record_id === this.teacherId;
      const isAvailableAndAuthorized = !entry.teacher_record_id && this.isEntryAuthorized(entry);
      return classMatches && (isOwned || isAvailableAndAuthorized);
    });
  }

  async saveProfile(): Promise<void> {
    if (!this.teacher || !this.isProfileDirty || this.savingProfile) return;

    this.savingProfile = true;
    try {
      this.teacher = await this.service.update(this.teacher.id, {
        full_name: this.editForm.full_name,
        email: this.editForm.email,
        phone: this.editForm.phone,
        whatsapp_number: this.editForm.whatsapp_number,
        specialization: this.editForm.specialization,
        status: this.editForm.status,
      });
      this.syncEditForm();
      await this.showToast('Teacher profile updated.', 'success');
    } catch (error: any) {
      await this.showToast(error?.message || 'Unable to update teacher profile.', 'danger');
    } finally {
      this.savingProfile = false;
    }
  }

  async setAllGradeDelivery(enabled: boolean): Promise<void> {
    if (!this.teacher || this.bulkGradeBusy || !this.assignments.length) return;

    this.bulkGradeBusy = true;
    const previous = this.assignments.map((item) => ({ id: item.assignment_id, can_enter_grades: item.can_enter_grades }));
    this.assignments = this.assignments.map((item) => ({ ...item, can_enter_grades: enabled }));

    try {
      await this.service.toggleGradeDelivery(this.teacher.id, enabled);
      await this.showToast(enabled ? 'Grade entry enabled for all assignments.' : 'Grade entry disabled for all assignments.', 'success');
    } catch (error: any) {
      this.assignments = this.assignments.map((item) => ({
        ...item,
        can_enter_grades: previous.find((p) => p.id === item.assignment_id)?.can_enter_grades ?? item.can_enter_grades,
      }));
      await this.showToast(error?.message || 'Unable to update all grade permissions.', 'danger');
    } finally {
      this.bulkGradeBusy = false;
    }
  }

  async onAssignmentSaved(): Promise<void> {
    await this.reloadAssignmentsAndTimetable();
  }

  async onTimetableChanged(): Promise<void> {
    await this.reloadAssignmentsAndTimetable(false);
  }

  async toggleAssignmentGrades(assignment: TeacherAssignmentRow, enabled: boolean): Promise<void> {
    if (!assignment.assignment_id || this.savingAssignmentIds.has(assignment.assignment_id)) return;

    this.savingAssignmentIds.add(assignment.assignment_id);
    const previousValue = assignment.can_enter_grades;
    assignment.can_enter_grades = enabled;

    try {
      await this.service.setGradeDeliveryForAssignment(assignment.assignment_id, enabled);
      await this.showToast(
        enabled
          ? `Grade entry enabled for ${assignment.class_name}${assignment.subject_name ? ` · ${assignment.subject_name}` : ''}.`
          : `Grade entry disabled for ${assignment.class_name}${assignment.subject_name ? ` · ${assignment.subject_name}` : ''}.`,
        'success'
      );
    } catch (error: any) {
      assignment.can_enter_grades = previousValue;
      await this.showToast(error?.message || 'Unable to update grade entry permission.', 'danger');
    } finally {
      this.savingAssignmentIds.delete(assignment.assignment_id);
    }
  }

  async removeAssignment(assignment: TeacherAssignmentRow): Promise<void> {
    if (!assignment.assignment_id || this.removingAssignmentIds.has(assignment.assignment_id)) return;

    this.removingAssignmentIds.add(assignment.assignment_id);
    try {
      await this.service.removeTeacherAssignment(assignment.assignment_id);
      this.assignments = this.assignments.filter((item) => item.assignment_id !== assignment.assignment_id);
      this.applyTimetableFilter();
      await this.showToast('Assignment removed.', 'success');
    } catch (error: any) {
      await this.showToast(error?.message || 'Unable to remove assignment.', 'danger');
    } finally {
      this.removingAssignmentIds.delete(assignment.assignment_id);
    }
  }


  async copyTeacherTimetable(): Promise<void> {
    if (!this.teacher || this.timetableActionBusy) return;

    this.timetableActionBusy = true;
    try {
      const entries = await this.timetableCommunication.getTeacherTimetable(this.teacher.id, this.teacher.establishment_id);
      const text = this.timetableCommunication.buildTimetableText({
        audience: 'teacher',
        title: this.teacher.full_name,
        entries,
      });
      await this.timetableCommunication.copyText(text);
      await this.showToast(entries.length ? 'Teacher timetable copied to clipboard.' : 'No teacher timetable exists yet, but an empty summary was copied.', 'success');
    } catch (error: any) {
      await this.showToast(error?.message || 'Unable to copy the teacher timetable.', 'danger');
    } finally {
      this.timetableActionBusy = false;
    }
  }

  async downloadTeacherTimetable(): Promise<void> {
    if (!this.teacher || this.timetableActionBusy) return;

    this.timetableActionBusy = true;
    try {
      const entries = await this.timetableCommunication.getTeacherTimetable(this.teacher.id, this.teacher.establishment_id);
      const text = this.timetableCommunication.buildTimetableText({
        audience: 'teacher',
        title: this.teacher.full_name,
        entries,
      });
      const filename = `${this.timetableCommunication.sanitizeFileName(this.teacher.full_name)}-timetable.txt`;
      this.timetableCommunication.downloadTextFile(filename, text);
      await this.showToast('Teacher timetable downloaded.', 'success');
    } catch (error: any) {
      await this.showToast(error?.message || 'Unable to download the teacher timetable.', 'danger');
    } finally {
      this.timetableActionBusy = false;
    }
  }

  async emailTeacherTimetable(): Promise<void> {
    if (!this.teacher || this.timetableActionBusy) return;

    this.timetableActionBusy = true;
    try {
      const result = await this.timetableCommunication.queueTeacherTimetableEmails({
        teacherRecordId: this.teacher.id,
        establishmentId: this.teacher.establishment_id,
      });

      if (result.teachersQueued > 0) {
        await this.showToast(
          `${result.teachersQueued} teacher timetable email queued. Sent now: ${result.kickoffSent}.`,
          'success'
        );
      } else {
        await this.showToast('No teacher email was found for this timetable.', 'warning');
      }
    } catch (error: any) {
      await this.showToast(error?.message || 'Unable to queue the teacher timetable email.', 'danger');
    } finally {
      this.timetableActionBusy = false;
    }
  }

  trackAssignment(_: number, item: TeacherAssignmentRow): string {
    return item.assignment_id;
  }

  trackClass(_: number, item: TeacherManagedClassRow): string {
    return item.id;
  }

  private syncEditForm(): void {
    this.editForm = {
      full_name: this.teacher?.full_name ?? '',
      email: this.teacher?.email ?? '',
      phone: this.teacher?.phone ?? '',
      whatsapp_number: this.teacher?.whatsapp_number ?? '',
      specialization: this.teacher?.specialization ?? '',
      status: (this.teacher?.status ?? 'active') as TeacherRow['status'],
    };
  }

  private async reloadAssignmentsAndTimetable(showSuccessToast = true): Promise<void> {
    try {
      const [assignments, timetableEntries, classes, loadSummary] = await Promise.all([
        this.service.listAssignmentsForTeacher(this.teacherId),
        this.service.listTimetableEntries(),
        this.service.listManagedClasses(),
        this.service.summarizeTeacherLoad(this.teacherId),
      ]);
      this.assignments = assignments;
      this.allTimetableEntries = timetableEntries;
      this.classes = classes;
      this.loadSummary = loadSummary;
      this.applyTimetableFilter();

      if (showSuccessToast) {
        await this.showToast('Teacher data refreshed.', 'success');
      }
    } catch (error: any) {
      await this.showToast(error?.message || 'Unable to refresh teacher data.', 'danger');
    }
  }

  private async showToast(
    message: string,
    color: 'success' | 'danger' | 'warning'
  ): Promise<void> {
    const toast = await this.toast.create({
      message,
      duration: 2200,
      position: 'top',
      color,
    });
    await toast.present();
  }
}
