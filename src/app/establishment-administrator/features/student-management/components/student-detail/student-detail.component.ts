import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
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
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTextarea,
  IonTitle,
  IonToolbar,
  ToastController,
  IonIcon
} from '@ionic/angular/standalone';
import {
  EnrollmentDraftValidation,
  StudentEstablishmentAdminService,
  StudentLifecycleState,
  StudentWorkspace,
} from '../../../../../services/student-establishment-admin.service';
import { AdminBackNavigationService } from '../../../../../services/admin-back-navigation.service';

@Component({
  selector: 'app-student-detail',
  standalone: true,
  templateUrl: './student-detail.component.html',
  styleUrls: ['./student-detail.component.scss'],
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
    IonSegment,
    IonSegmentButton,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonTextarea,
    IonTitle,
    IonToolbar,
    IonIcon
  ],
})
export class StudentDetailComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly adminService = inject(StudentEstablishmentAdminService);
  private readonly toastController = inject(ToastController);
  private readonly backNavigation = inject(AdminBackNavigationService);

  workspace: StudentWorkspace | null = null;
  references = { classes: [] as any[], academicYears: [] as any[], parents: [] as any[] };
  tab: 'overview' | 'profile' | 'enrollment' | 'parents' = 'overview';
  isLoading = false;
  isSaving = false;
  isInviting = false;

  profileForm: any = {};
  enrollmentForm: any = {};
  enrollmentValidation: EnrollmentDraftValidation | null = null;

  async ionViewWillEnter(): Promise<void> {
    await this.load();
  }

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async goBack(): Promise<void> {
    await this.backNavigation.backOrNavigate('/establishment-admin/students');
  }

  get lifecycleStates(): StudentLifecycleState[] {
    return this.workspace?.lifecycle ?? [];
  }

  get enrollmentButtonLabel(): string {
    if (!this.workspace) return 'Save enrollment';
    if (this.enrollmentValidation?.mode === 'update') return 'Update academic-year enrollment';
    if (this.workspace.readiness.can_reenroll_this_year) return 'Re-enroll for new academic year';
    if (this.workspace.enrollment_history.length) return 'Create new academic-year enrollment';
    return 'Enroll student';
  }

  get enrollmentIntroTitle(): string {
    if (this.workspace?.readiness.can_reenroll_this_year) return 'Re-enrollment workflow';
    if (this.workspace?.enrollment_history.length) return 'Academic-year enrollment';
    return 'First enrollment';
  }

  get selectedAcademicYearName(): string {
    const year = this.references.academicYears.find((item) => String(item.id) === String(this.enrollmentForm.academic_year_id));
    return year?.name ?? 'selected academic year';
  }

  get selectedClassName(): string {
    const row = this.references.classes.find((item) => String(item.id) === String(this.enrollmentForm.class_id));
    return row?.display_name ?? row?.name ?? 'selected class';
  }

  get canSendInvite(): boolean {
    return !!this.workspace?.student?.email;
  }

  get inviteActionLabel(): string {
    return this.workspace?.latest_invite ? 'Regenerate code and send email' : 'Generate code and send email';
  }

  get latestInviteCode(): string | null {
    return this.workspace?.latest_invite?.code ?? null;
  }

  get latestInviteEmail(): string | null {
    return this.workspace?.latest_invite?.email ?? this.workspace?.student?.email ?? null;
  }

  get latestInviteDeliveryStatus(): string | null {
    return this.workspace?.latest_invite?.delivery_status ?? null;
  }

  async load(): Promise<void> {
    const id = String(this.route.snapshot.paramMap.get('id') ?? '').trim();
    if (!id) return;
    this.isLoading = true;
    try {
      const [workspace, references] = await Promise.all([
        this.adminService.getWorkspace(id),
        this.adminService.listReferenceData(),
      ]);
      this.workspace = workspace;
      this.references = references;
      this.profileForm = { ...workspace.student };

      const defaultAcademicYearId =
        workspace.current_year_enrollment?.academic_year_id ??
        workspace.current_academic_year?.id ??
        workspace.current_enrollment?.academic_year_id ??
        '';

      this.enrollmentForm = {
        class_id: workspace.current_year_enrollment?.class_id ?? workspace.current_enrollment?.class_id ?? '',
        academic_year_id: defaultAcademicYearId,
        enrollment_number: workspace.current_year_enrollment?.enrollment_number ?? '',
        enrollment_date: workspace.current_year_enrollment?.enrollment_date ?? this.todayIsoDate(),
      };

      await this.refreshEnrollmentValidation();
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Failed to load student.', 'danger');
    } finally {
      this.isLoading = false;
    }
  }

  async refreshEnrollmentValidation(): Promise<void> {
    if (!this.workspace) return;
    this.enrollmentValidation = await this.adminService.validateEnrollmentDraft(this.workspace.student.id, {
      class_id: this.enrollmentForm.class_id,
      academic_year_id: this.enrollmentForm.academic_year_id,
    });
  }

  async saveProfile(): Promise<void> {
    if (!this.workspace) return;
    this.isSaving = true;
    try {
      await this.adminService.updateStudent(this.workspace.student.id, {
        full_name: this.profileForm.full_name,
        email: this.profileForm.email || null,
        phone: this.profileForm.phone || null,
        whatsapp_number: this.profileForm.whatsapp_number || null,
        preferred_contact_channel: this.profileForm.preferred_contact_channel,
        sex: this.profileForm.sex || null,
        date_of_birth: this.profileForm.date_of_birth || null,
        place_of_birth: this.profileForm.place_of_birth || null,
        education_subsystem: this.profileForm.education_subsystem || null,
        study_level: this.profileForm.study_level || null,
        admission_date: this.profileForm.admission_date || null,
        is_repeater: !!this.profileForm.is_repeater,
        status: this.profileForm.status,
        notes: this.profileForm.notes || null,
      });
      await this.load();
      await this.presentToast('Student profile updated.', 'success');
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Failed to save profile.', 'danger');
    } finally {
      this.isSaving = false;
    }
  }

  async saveEnrollment(): Promise<void> {
    if (!this.workspace) return;
    await this.refreshEnrollmentValidation();
    if (this.enrollmentValidation?.status === 'blocked') {
      await this.presentToast(this.enrollmentValidation.messages[0] ?? 'Enrollment cannot be saved yet.', 'danger');
      return;
    }

    this.isSaving = true;
    try {
      await this.adminService.saveEnrollment(this.workspace.student.id, {
        class_id: this.enrollmentForm.class_id,
        academic_year_id: this.enrollmentForm.academic_year_id,
        enrollment_number: this.enrollmentForm.enrollment_number || null,
        enrollment_date: this.enrollmentForm.enrollment_date || null,
      });
      await this.load();
      await this.presentToast(
        this.enrollmentValidation?.mode === 'update'
          ? 'Academic-year enrollment updated.'
          : 'Academic-year enrollment created.',
        'success',
      );
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Failed to save enrollment.', 'danger');
    } finally {
      this.isSaving = false;
    }
  }

  async withdrawCurrentEnrollment(): Promise<void> {
    if (!this.workspace?.current_enrollment) return;
    this.isSaving = true;
    try {
      await this.adminService.withdrawEnrollment(this.workspace.current_enrollment.id);
      await this.load();
      await this.presentToast('Enrollment withdrawn.', 'success');
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Failed to withdraw enrollment.', 'danger');
    } finally {
      this.isSaving = false;
    }
  }

  async generateAndSendInvite(): Promise<void> {
    if (!this.workspace) return;
    if (!this.workspace.student.email) {
      await this.presentToast('Add a student email address before generating a registration code.', 'warning');
      return;
    }

    this.isInviting = true;
    try {
      const invite = await this.adminService.createAndSendInvite(this.workspace.student.id);
      await this.load();
      await this.presentToast(`Registration email sent. Code: ${String(invite.code ?? '')}`, 'success');
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Failed to generate and send the registration email.', 'danger');
    } finally {
      this.isInviting = false;
    }
  }

  async resendLatestInviteEmail(): Promise<void> {
    const inviteId = this.workspace?.latest_invite?.id ?? null;
    if (!inviteId) {
      await this.generateAndSendInvite();
      return;
    }

    this.isInviting = true;
    try {
      await this.adminService.sendInviteEmail(inviteId);
      const code = this.workspace?.latest_invite?.code ?? '';
      await this.load();
      await this.presentToast(`Registration email sent again. Code: ${String(code)}`, 'success');
    } catch (error: any) {
      await this.presentToast(error?.message ?? 'Failed to resend the registration email.', 'danger');
    } finally {
      this.isInviting = false;
    }
  }

  openParent(parentId: string): void {
    if (!parentId) return;
    void this.router.navigate(['/establishment-admin/parents', parentId]);
  }

  validationTone(): 'success' | 'warning' | 'danger' | 'medium' {
    switch (this.enrollmentValidation?.status) {
      case 'ready':
        return 'success';
      case 'warning':
        return 'warning';
      case 'blocked':
        return 'danger';
      default:
        return 'medium';
    }
  }

  badgeTone(state: StudentLifecycleState): 'success' | 'warning' | 'medium' {
    return state.tone;
  }

  historyTone(status: string): 'success' | 'warning' | 'medium' | 'danger' {
    switch (String(status ?? '').toLowerCase()) {
      case 'active':
        return 'success';
      case 'withdrawn':
        return 'danger';
      default:
        return 'medium';
    }
  }

  private todayIsoDate(): string {
    const now = new Date();
    return `${now.getFullYear()}-${`${now.getMonth() + 1}`.padStart(2, '0')}-${`${now.getDate()}`.padStart(2, '0')}`;
  }

  async presentToast(message: string, color: 'success' | 'danger' | 'warning'): Promise<void> {
    const toast = await this.toastController.create({ message, color, duration: 2600, position: 'top' });
    await toast.present();
  }
}
