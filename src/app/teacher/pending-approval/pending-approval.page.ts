import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, ToastController } from '@ionic/angular';
import { TeacherPortalContext, TeacherPortalService, TeacherClassLink } from '../../services/teacher-portal.service';

type StatusCard = {
  title: string;
  value: string;
  color: 'success' | 'warning' | 'danger' | 'medium' | 'primary';
  icon: string;
  description: string;
};

@Component({
  selector: 'app-pending-approval',
  templateUrl: './pending-approval.page.html',
  styleUrls: ['./pending-approval.page.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule],
})
export class PendingApprovalPage {
  loading = false;
  context: TeacherPortalContext | null = null;
  classes: TeacherClassLink[] = [];
  cards: StatusCard[] = [];
  notices: string[] = [];

  constructor(
    private readonly teacherPortal: TeacherPortalService,
    private readonly toastCtrl: ToastController,
  ) {}

  ionViewWillEnter(): void {
    void this.loadStatus();
  }

  async loadStatus(): Promise<void> {
    this.loading = true;
    try {
      const [context, classes] = await Promise.all([
        this.teacherPortal.resolveContext(),
        this.teacherPortal.listClasses(),
      ]);

      this.context = context;
      this.classes = classes;
      this.cards = this.buildCards(context, classes);
      this.notices = this.buildNotices(context, classes);
    } catch (error) {
      console.error('[PendingApprovalPage] loadStatus failed', error);
      await this.presentToast(this.getMessage(error, 'Failed to load teacher status.'), 'danger');
    } finally {
      this.loading = false;
    }
  }

  activeAssignments(): number {
    return this.classes.filter((item) => this.isAssignmentActive(item)).length;
  }

  gradeEnabledAssignments(): number {
    return this.classes.filter((item) => item.canEnterGrades).length;
  }

  hasBlockingIssue(): boolean {
    return this.cards.some((card) => card.color === 'danger');
  }

  displayTeacherStatus(): string {
    return this.toTitleCase(this.context?.teacherStatus ?? 'pending');
  }

  trackNotice(_: number, item: string): string {
    return item;
  }

  private buildCards(context: TeacherPortalContext, classes: TeacherClassLink[]): StatusCard[] {
    const teacherActive = this.isTeacherActive(context.teacherStatus);
    const activeAssignments = classes.filter((item) => this.isAssignmentActive(item)).length;
    const gradeEnabledAssignments = classes.filter((item) => item.canEnterGrades).length;

    return [
      {
        title: 'Account link',
        value: teacherActive ? 'Active' : 'Needs admin action',
        color: teacherActive ? 'success' : 'danger',
        icon: teacherActive ? 'checkmark-circle-outline' : 'alert-circle-outline',
        description: teacherActive
          ? 'Your teacher account is linked and marked active.'
          : 'Your account is signed in, but the teacher record still needs activation or linking.',
      },
      {
        title: 'Class assignment',
        value: activeAssignments > 0 ? `${activeAssignments} active assignment(s)` : 'No class assigned yet',
        color: activeAssignments > 0 ? 'primary' : 'warning',
        icon: activeAssignments > 0 ? 'school-outline' : 'school-outline',
        description: activeAssignments > 0
          ? 'You can see students, timetable entries, and related parent contacts for these assignments.'
          : 'Ask the establishment administrator to assign at least one class and subject to your profile.',
      },
      {
        title: 'Grade entry access',
        value: gradeEnabledAssignments > 0 ? `${gradeEnabledAssignments} open for grading` : 'Not enabled yet',
        color: gradeEnabledAssignments > 0 ? 'success' : 'warning',
        icon: gradeEnabledAssignments > 0 ? 'create-outline' : 'lock-closed-outline',
        description: gradeEnabledAssignments > 0
          ? 'You can fill grades only for assignments explicitly opened by the establishment administrator.'
          : 'Your classes may exist, but grade entry is still blocked until the administrator enables it.',
      },
    ];
  }

  private buildNotices(context: TeacherPortalContext, classes: TeacherClassLink[]): string[] {
    const notices: string[] = [];

    if (!this.isTeacherActive(context.teacherStatus)) {
      notices.push('Your teacher record is not fully active yet. Ask the establishment administrator to confirm the link with this account.');
    }

    if (!classes.length) {
      notices.push('No teaching assignment is currently attached to your profile. This prevents class, timetable, and student data from appearing.');
    } else {
      const activeAssignments = classes.filter((item) => this.isAssignmentActive(item)).length;
      if (!activeAssignments) {
        notices.push('Assignments exist, but none of them are currently active. Ask the administrator to review the assignment status.');
      }
    }

    if (!classes.some((item) => item.canEnterGrades)) {
      notices.push('Grade entry has not been enabled for your assignments yet. You can only enter grades after the administrator opens grade entry.');
    }

    if (!notices.length) {
      notices.push('Your teacher account is ready. You can continue with classes, timetable, and gradebook work.');
    }

    return notices;
  }

  private isTeacherActive(status: string | null | undefined): boolean {
    const normalized = String(status ?? '').trim().toLowerCase();
    return ['active', 'accepted', 'enabled'].includes(normalized);
  }

  private isAssignmentActive(item: TeacherClassLink): boolean {
    const normalized = String(item.assignmentStatus ?? '').trim().toLowerCase();
    if (!normalized) return true;
    return ['active', 'published', 'approved'].includes(normalized);
  }

  private async presentToast(message: string, color: 'danger' | 'success'): Promise<void> {
    const toast = await this.toastCtrl.create({
      message,
      duration: 2600,
      color,
      position: 'top',
    });
    await toast.present();
  }

  private getMessage(error: unknown, fallback: string): string {
    const message = typeof error === 'object' && error && 'message' in error
      ? String((error as { message?: unknown }).message ?? '')
      : '';
    return message.trim() || fallback;
  }

  private toTitleCase(value: string): string {
    return value
      .replace(/_/g, ' ')
      .split(' ')
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
      .join(' ');
  }
}
