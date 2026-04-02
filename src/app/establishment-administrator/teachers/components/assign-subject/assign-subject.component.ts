import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonButton,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonItem,
  IonLabel,
  IonNote,
  IonSelect,
  IonSelectOption,
  ToastController,
} from '@ionic/angular/standalone';
import { TeachersService } from 'src/app/services/teachers.service';
import { TeacherManagedClassRow, TeacherManagedSubjectRow } from 'src/app/config/teachers.types';

@Component({
  selector: 'app-assign-subject',
  templateUrl: './assign-subject.component.html',
  styleUrls: ['./assign-subject.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardContent,
    IonItem,
    IonLabel,
    IonNote,
    IonSelect,
    IonSelectOption,
    IonButton,
  ],
})
export class AssignSubjectComponent {
  @Input() teacherId!: string;
  @Input() classes: TeacherManagedClassRow[] = [];
  @Output() assignmentSaved = new EventEmitter<void>();

  selectedClass = '';
  selectedClassSubjects: TeacherManagedSubjectRow[] = [];
  selectedClassSubjectId = '';
  loadingSubjects = false;
  assigning = false;
  latestValidationMessage = '';

  constructor(
    private readonly service: TeachersService,
    private readonly toastController: ToastController
  ) {}

  async onClassChange(): Promise<void> {
    this.selectedClassSubjectId = '';
    this.selectedClassSubjects = [];

    if (!this.selectedClass) return;

    this.loadingSubjects = true;
    try {
      this.selectedClassSubjects = await this.service.listClassSubjects(this.selectedClass);
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Unable to load class subjects.', 'danger');
    } finally {
      this.loadingSubjects = false;
    }
  }


  private async validateBeforeAssign(): Promise<boolean> {
    const validation = await this.service.validateTeacherSubjectAssignment(
      this.selectedClassSubjectId,
      this.teacherId
    );

    const warningParts = [
      validation.blockingReason,
      ...validation.warnings,
      `Estimated subject load: ${validation.estimatedSubjectHours}h/week`,
      `Projected teacher weekly load: ${validation.projectedWeeklyHours}h/${validation.maxWeeklyHours}h`,
      validation.projectedDayHours != null
        ? `Projected peak day load: ${validation.projectedDayHours}h/${validation.maxDayHours}h`
        : '',
    ].filter(Boolean) as string[];

    this.latestValidationMessage = warningParts.join(' · ');

    if (!validation.canAssign) {
      await this.presentToast(validation.blockingReason ?? 'Teacher assignment is blocked by the hour quota.', 'danger');
      return false;
    }

    if (validation.warnings.length && typeof window !== 'undefined') {
      const accepted = window.confirm(
        `Teacher assignment warning:\n\n${warningParts.join('\n')}` + `\n\nContinue anyway?`
      );
      if (!accepted) {
        return false;
      }
    }

    return true;
  }


  async assign(): Promise<void> {
    if (!this.teacherId || !this.selectedClass || !this.selectedClassSubjectId) {
      await this.presentToast('Select a class and a subject first.', 'warning');
      return;
    }

    const canContinue = await this.validateBeforeAssign();
    if (!canContinue) {
      return;
    }

    this.assigning = true;
    try {
      await this.service.assignTeacherToSubject(this.selectedClassSubjectId, this.teacherId);
      await this.presentToast('Teacher assigned successfully.', 'success');
      this.assignmentSaved.emit();
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Unable to assign teacher to subject.', 'danger');
    } finally {
      this.assigning = false;
    }
  }

  trackClass(_: number, item: TeacherManagedClassRow): string {
    return item.id;
  }

  trackSubject(_: number, item: TeacherManagedSubjectRow): string {
    return item.class_subject_id;
  }

  private async presentToast(
    message: string,
    color: 'success' | 'warning' | 'danger'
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
