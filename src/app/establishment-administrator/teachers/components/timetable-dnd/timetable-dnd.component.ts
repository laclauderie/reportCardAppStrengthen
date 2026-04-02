import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonBadge,
  IonButton,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonItem,
  IonLabel,
  IonList,
  ToastController,
} from '@ionic/angular/standalone';
import { TeachersService } from 'src/app/services/teachers.service';
import { TeacherTimetableEntryRow } from 'src/app/config/teachers.types';

@Component({
  selector: 'app-timetable-dnd',
  templateUrl: './timetable-dnd.component.html',
  styleUrls: ['./timetable-dnd.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonBadge,
    IonButton,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardContent,
    IonList,
    IonItem,
    IonLabel,
  ],
})
export class TimetableDndComponent {
  @Input() teacherId!: string;
  @Input() entries: TeacherTimetableEntryRow[] = [];
  @Input() allowedAssignmentKeys = new Set<string>();
  @Output() entriesChanged = new EventEmitter<void>();

  busyEntryId: string | null = null;

  constructor(
    private readonly service: TeachersService,
    private readonly toastController: ToastController
  ) {}

  getDayLabel(dayOfWeek: number): string {
    const labels = ['N/A', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    return labels[dayOfWeek] ?? `Day ${dayOfWeek}`;
  }

  isOwnedByCurrentTeacher(entry: TeacherTimetableEntryRow): boolean {
    return entry.teacher_record_id === this.teacherId;
  }

  assignmentKey(entry: TeacherTimetableEntryRow): string {
    return `${entry.class_id}::${entry.subject_id}`;
  }

  isAuthorized(entry: TeacherTimetableEntryRow): boolean {
    return this.allowedAssignmentKeys.has(this.assignmentKey(entry)) || this.allowedAssignmentKeys.has(`${entry.class_id}::*`);
  }


  private async validateBeforeAssign(entry: TeacherTimetableEntryRow): Promise<boolean> {
    const validation = await this.service.validateTeacherTimetableAssignment(
      entry.timetable_entry_id,
      this.teacherId
    );

    const lines = [
      validation.blockingReason,
      ...validation.warnings,
      `Slot load: ${validation.estimatedSubjectHours}h`,
      `Projected weekly load: ${validation.projectedWeeklyHours}h/${validation.maxWeeklyHours}h`,
      validation.projectedDayHours != null
        ? `Projected day load: ${validation.projectedDayHours}h/${validation.maxDayHours}h`
        : '',
    ].filter(Boolean) as string[];

    if (!validation.canAssign) {
      await this.presentToast(validation.blockingReason ?? 'This slot cannot be assigned because of the teacher workload limits.', 'danger');
      return false;
    }

    if (validation.warnings.length && typeof window !== 'undefined') {
      const accepted = window.confirm(`Timetable assignment warning:\n\n${lines.join('\n')}\n\nContinue anyway?`);
      if (!accepted) {
        return false;
      }
    }

    return true;
  }


  async assign(entry: TeacherTimetableEntryRow): Promise<void> {
    if (!entry?.timetable_entry_id || this.busyEntryId === entry.timetable_entry_id) return;

    if (!this.isAuthorized(entry)) {
      await this.presentToast('This slot is outside the teacher’s current class-subject authorizations.', 'danger');
      return;
    }

    const canContinue = await this.validateBeforeAssign(entry);
    if (!canContinue) {
      return;
    }

    this.busyEntryId = entry.timetable_entry_id;
    try {
      await this.service.assignTimetableEntry(entry.timetable_entry_id, this.teacherId);
      await this.presentToast('Timetable slot assigned.', 'success');
      this.entriesChanged.emit();
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Unable to assign timetable slot.', 'danger');
    } finally {
      this.busyEntryId = null;
    }
  }

  async unassign(entry: TeacherTimetableEntryRow): Promise<void> {
    if (!entry?.timetable_entry_id || this.busyEntryId === entry.timetable_entry_id) return;

    this.busyEntryId = entry.timetable_entry_id;
    try {
      await this.service.assignTimetableEntry(entry.timetable_entry_id, null);
      await this.presentToast('Timetable slot removed from teacher.', 'success');
      this.entriesChanged.emit();
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Unable to unassign timetable slot.', 'danger');
    } finally {
      this.busyEntryId = null;
    }
  }

  trackEntry(_: number, item: TeacherTimetableEntryRow): string {
    return item.timetable_entry_id;
  }

  private async presentToast(
    message: string,
    color: 'success' | 'danger'
  ): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 2200,
      position: 'top',
      color,
    });
    await toast.present();
  }
}
