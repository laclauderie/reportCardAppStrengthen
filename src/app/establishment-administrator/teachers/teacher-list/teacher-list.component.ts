import { CommonModule, Location } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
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
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSearchbar,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
  ToastController,
  
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addCircleOutline,
  arrowBackOutline,
  arrowForwardOutline,
  cloudUploadOutline,
  mailOutline,
  personAddOutline,
  refreshOutline,
} from 'ionicons/icons';
import { TeacherInviteAvailabilityAssessment, TeachersService } from '../../../services/teachers.service';
import { TeacherCreateInput, TeacherInviteSummary, TeacherRow } from '../../../config/teachers.types';

@Component({
  selector: 'app-teacher-list',
  templateUrl: './teacher-list.component.html',
  styleUrls: ['./teacher-list.component.scss'],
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
    IonCardSubtitle,
    IonCardTitle,
    IonCheckbox,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonItem,
    IonLabel,
    IonList,
    IonNote,
    IonSearchbar,
    IonSpinner,
    IonText,
    IonTitle,
    IonToolbar,
    
  ],
})
export class TeacherListComponent implements OnInit {
  private readonly teachersService = inject(TeachersService);
  private readonly router = inject(Router);
  private readonly toastController = inject(ToastController);
  private readonly location = inject(Location);

  isLoading = false;
  isSubmitting = false;
  query = '';
  showCreateForm = false;

  teachers: TeacherRow[] = [];
  inviteMap = new Map<string, TeacherInviteSummary>();

  form: TeacherCreateInput = this.emptyForm();
  sendInviteNow = true;
  inviteAssessment: TeacherInviteAvailabilityAssessment | null = null;

  constructor() {
    addIcons({
      addCircleOutline,
      arrowBackOutline,
      arrowForwardOutline,
      cloudUploadOutline,
      mailOutline,
      personAddOutline,
      refreshOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    await this.loadData();
  }

  private emptyForm(): TeacherCreateInput {
    return {
      full_name: '',
      email: '',
      phone: '',
      whatsapp_number: '',
      specialization: '',
    };
  }

  get filteredTeachers(): TeacherRow[] {
    const q = String(this.query ?? '').trim().toLowerCase();
    if (!q) return this.teachers;

    return this.teachers.filter((teacher) => {
      const haystack = [
        teacher.full_name,
        teacher.email,
        teacher.phone,
        teacher.whatsapp_number,
        teacher.employee_number,
        teacher.specialization,
        teacher.status,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }

  inviteFor(teacherId: string): TeacherInviteSummary | undefined {
    return this.inviteMap.get(teacherId);
  }

  async loadData(): Promise<void> {
    this.isLoading = true;
    try {
      const [teachers, invites, inviteAssessment] = await Promise.all([
        this.teachersService.list(),
        this.teachersService.listTeacherInviteSummaries(),
        this.teachersService.assessTeacherInviteAvailability({ emailsRequested: this.sendInviteNow ? 1 : 0 }).catch(() => null),
      ]);
      this.teachers = teachers;
      this.inviteMap = new Map(invites.map((invite) => [invite.teacher_record_id, invite]));
      this.inviteAssessment = inviteAssessment;
    } catch (error: any) {
      await this.showToast(error?.message ?? 'Failed to load teachers.', 'danger');
    } finally {
      this.isLoading = false;
    }
  }

  toggleCreateForm(): void {
    this.showCreateForm = !this.showCreateForm;
    if (!this.showCreateForm) {
      this.form = this.emptyForm();
      this.sendInviteNow = true;
    }
  }

  async submitCreate(): Promise<void> {
    this.isSubmitting = true;
    try {
      const payload: TeacherCreateInput = {
        full_name: this.form.full_name ?? '',
        email: this.form.email,
        phone: this.form.phone,
        whatsapp_number: this.form.whatsapp_number,
        specialization: this.form.specialization,
      };

      let createdTeacher: TeacherRow;
      let inviteCode: string | null = null;
      let emailSent = false;

      if (this.sendInviteNow) {
        const result = await this.teachersService.createAndInvite(payload);
        createdTeacher = result.teacher;
        inviteCode = result.invite?.code ? String(result.invite.code) : null;
        emailSent = result.emailSent;
      } else {
        createdTeacher = await this.teachersService.create(payload);
      }

      this.form = this.emptyForm();
      this.showCreateForm = false;
      this.sendInviteNow = true;
      await this.loadData();

      const inviteNote = inviteCode
        ? emailSent
          ? ` Invite code: ${inviteCode}. Email sent now.`
          : ` Invite code: ${inviteCode}. Email queued for automatic retry.`
        : '';
      await this.showToast(`Teacher created successfully.${inviteNote}`, 'success');
      await this.router.navigate(['/establishment-admin/teachers', createdTeacher.id]);
    } catch (error: any) {
      await this.showToast(error?.message ?? 'Failed to create teacher.', 'danger');
    } finally {
      this.isSubmitting = false;
    }
  }

  async resendInvite(teacher: TeacherRow): Promise<void> {
    if (!teacher.email) {
      await this.showToast('This teacher does not have an email address.', 'warning');
      return;
    }

    try {
      const result = await this.teachersService.resendInviteSafely(teacher.id, teacher.establishment_id);
      await this.loadData();
      const inviteCode = result.invite?.code ? ` Code: ${String(result.invite.code)}.` : '';
      const message = result.emailSent
        ? `Invite email sent now.${inviteCode}`
        : result.emailQueued
          ? `Invite email queued for automatic retry.${inviteCode}`
          : result.message + inviteCode;
      await this.showToast(message, result.emailFailed ? 'danger' : 'success');
    } catch (error: any) {
      await this.showToast(error?.message ?? 'Failed to resend invite.', 'danger');
    }
  }

  goToImport(): void {
    void this.router.navigate(['/establishment-admin/teachers/import']);
  }

  openDetail(teacher: TeacherRow): void {
    void this.router.navigate(['/establishment-admin/teachers', teacher.id]);
  }

  goBack(): void {
    if (window.history.length > 1) {
      this.location.back();
      return;
    }
    void this.router.navigate(['/establishment-admin/dashboard']);
  }

  private async showToast(message: string, color: 'success' | 'warning' | 'danger'): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 2600,
      color,
      position: 'top',
    });
    await toast.present();
  }
}
