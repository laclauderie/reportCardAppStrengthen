import { Injectable } from '@angular/core';
import { StudentsService } from './students.service';
import { ParentsService } from './parents.service';
import { ClassesService } from './classes.service';
import { AcademicYearService } from './academic-year.service';
import { SupabaseService } from './supabase.service';
import { StudentRow, StudentUpdatePatch } from '../config/students.types';
import { AcademicYearRow } from '../config/academic-year.types';

export type StudentEnrollmentWorkspace = {
  id: string;
  academic_year_id: string;
  academic_year_name: string | null;
  class_id: string;
  class_name: string | null;
  enrollment_number: string | null;
  enrollment_date: string | null;
  status: string;
  updated_at: string | null;
};

export type StudentParentLinkWorkspace = {
  parent_record_id: string;
  parent_name: string;
  parent_email: string | null;
  parent_phone: string | null;
  parent_whatsapp_number: string | null;
  relationship_type: string;
  reference_label: string;
};

export type StudentLifecycleStateKey = 'created' | 'invited' | 'claimed' | 'enrolled';

export type StudentLifecycleState = {
  key: StudentLifecycleStateKey;
  label: string;
  done: boolean;
  tone: 'success' | 'warning' | 'medium';
  description: string;
};


export type StudentInviteSummary = {
  id: number;
  email: string | null;
  code: string | null;
  delivery_status: string | null;
  created_at: string | null;
  used_at?: string | null;
  revoked_at?: string | null;
  metadata?: any;
};

export type StudentWorkspace = {
  student: StudentRow;
  current_enrollment: StudentEnrollmentWorkspace | null;
  current_year_enrollment: StudentEnrollmentWorkspace | null;
  latest_enrollment: StudentEnrollmentWorkspace | null;
  enrollment_history: StudentEnrollmentWorkspace[];
  historical_enrollments: StudentEnrollmentWorkspace[];
  linked_parents: StudentParentLinkWorkspace[];
  latest_invite: StudentInviteSummary | null;
  invite_status: 'not_invited' | 'claimed' | 'pending';
  current_academic_year: Pick<AcademicYearRow, 'id' | 'name' | 'is_current'> | null;
  lifecycle: StudentLifecycleState[];
  readiness: {
    can_receive_invite: boolean;
    is_enrolled: boolean;
    is_enrolled_this_year: boolean;
    has_parent_link: boolean;
    can_reenroll_this_year: boolean;
    report_card_ready_hint: string;
    next_action_hint: string;
  };
};

export type StudentRegistryStatus =
  | 'enrolled_this_year'
  | 'not_enrolled_this_year'
  | 'former_student'
  | 'returning_candidate'
  | 'withdrawn'
  | 'graduated'
  | 'archived';

export type StudentListItem = StudentRow & {
  current_class_name: string | null;
  current_academic_year_name: string | null;
  parent_count: number;
  last_enrollment_class_name: string | null;
  last_enrollment_year_name: string | null;
  is_enrolled_this_year: boolean;
  has_any_enrollment_history: boolean;
  can_reenroll_this_year: boolean;
  registry_status: StudentRegistryStatus;
  registry_status_label: string;
};

export type EnrollmentDraftValidation = {
  mode: 'new' | 'update';
  status: 'ready' | 'warning' | 'blocked';
  title: string;
  messages: string[];
};

@Injectable({ providedIn: 'root' })
export class StudentEstablishmentAdminService {
  constructor(
    private readonly studentsService: StudentsService,
    private readonly parentsService: ParentsService,
    private readonly classesService: ClassesService,
    private readonly academicYearService: AcademicYearService,
    private readonly supabase: SupabaseService,
  ) {}

  private get client() {
    return this.supabase.client;
  }

  private resolveEstablishmentId(establishmentId?: string): string {
    const value = String(establishmentId ?? localStorage.getItem('rc_establishment_id') ?? '').trim();
    if (!value) throw new Error('No establishment selected');
    return value;
  }

  private buildRegistryStatus(params: {
    studentStatus: string | null | undefined;
    isEnrolledThisYear: boolean;
    hasAnyHistory: boolean;
    inviteStatus: 'not_invited' | 'claimed' | 'pending';
  }): { key: StudentRegistryStatus; label: string } {
    const rawStatus = String(params.studentStatus ?? '').toLowerCase();

    if (rawStatus === 'graduated') return { key: 'graduated', label: 'Graduated' };
    if (rawStatus === 'archived') return { key: 'archived', label: 'Archived' };
    if (rawStatus === 'withdrawn') return { key: 'withdrawn', label: 'Withdrawn' };
    if (params.isEnrolledThisYear) return { key: 'enrolled_this_year', label: 'Enrolled this year' };
    if (params.hasAnyHistory && params.inviteStatus === 'claimed') {
      return { key: 'returning_candidate', label: 'Returning candidate' };
    }
    if (params.hasAnyHistory) return { key: 'former_student', label: 'Former student' };
    return { key: 'not_enrolled_this_year', label: 'Not enrolled this year' };
  }

  private buildLifecycle(params: {
    student: StudentRow;
    inviteStatus: 'not_invited' | 'claimed' | 'pending';
    isEnrolledThisYear: boolean;
    currentAcademicYearName: string | null;
  }): StudentLifecycleState[] {
    return [
      {
        key: 'created',
        label: 'Created',
        done: true,
        tone: 'success',
        description: 'Student identity exists in the establishment registry.',
      },
      {
        key: 'invited',
        label: 'Invited',
        done: params.inviteStatus !== 'not_invited',
        tone: params.inviteStatus !== 'not_invited' ? 'success' : 'warning',
        description:
          params.inviteStatus === 'not_invited'
            ? 'No student registration code has been sent yet.'
            : 'A registration code exists for student account claiming.',
      },
      {
        key: 'claimed',
        label: 'Claimed',
        done: params.inviteStatus === 'claimed' || !!params.student.user_id,
        tone: params.inviteStatus === 'claimed' || !!params.student.user_id ? 'success' : 'medium',
        description:
          params.inviteStatus === 'claimed' || !!params.student.user_id
            ? 'The student account has been claimed.'
            : 'The student can still claim the account later.',
      },
      {
        key: 'enrolled',
        label: 'Enrolled',
        done: params.isEnrolledThisYear,
        tone: params.isEnrolledThisYear ? 'success' : 'medium',
        description: params.isEnrolledThisYear
          ? `Academic-year enrollment is active for ${params.currentAcademicYearName ?? 'the current year'}.`
          : 'No current academic-year enrollment exists yet.',
      },
    ];
  }

  async listStudents(establishmentId?: string): Promise<StudentListItem[]> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const [students, enrollments, links, currentAcademicYear] = await Promise.all([
      this.studentsService.list(estId),
      this.client
        .from('student_enrollments')
        .select('student_record_id, class_id, academic_year_id, status, updated_at, classes(name,display_name), academic_years(name)')
        .eq('establishment_id', estId)
        .order('updated_at', { ascending: false })
        .then(({ data, error }) => {
          if (error) throw error;
          return data ?? [];
        }),
      this.client
        .from('parent_student_links')
        .select('student_record_id')
        .eq('establishment_id', estId)
        .then(({ data, error }) => {
          if (error) throw error;
          return data ?? [];
        }),
      this.academicYearService.getCurrent(estId),
    ]);

    const parentCounts = new Map<string, number>();
    for (const link of links as any[]) {
      const key = String(link.student_record_id ?? '');
      parentCounts.set(key, (parentCounts.get(key) ?? 0) + 1);
    }

    const enrollmentsByStudent = new Map<string, any[]>();
    for (const row of enrollments as any[]) {
      const studentId = String(row.student_record_id ?? '');
      if (!studentId) continue;
      const bucket = enrollmentsByStudent.get(studentId) ?? [];
      bucket.push(row);
      enrollmentsByStudent.set(studentId, bucket);
    }

    return students.map((student) => {
      const history = enrollmentsByStudent.get(student.id) ?? [];
      const currentYearEnrollment = history.find(
        (item) => String(item.academic_year_id ?? '') === String(currentAcademicYear?.id ?? '') && String(item.status ?? 'active') === 'active',
      );
      const latestEnrollment = history[0] ?? null;
      const inviteStatus: 'not_invited' | 'claimed' = student.user_id ? 'claimed' : 'not_invited';
      const isEnrolledThisYear = !!currentYearEnrollment;
      const hasAnyEnrollmentHistory = history.length > 0;
      const registry = this.buildRegistryStatus({
        studentStatus: student.status,
        isEnrolledThisYear,
        hasAnyHistory: hasAnyEnrollmentHistory,
        inviteStatus,
      });

      return {
        ...student,
        current_class_name:
          currentYearEnrollment?.classes?.display_name ?? currentYearEnrollment?.classes?.name ?? null,
        current_academic_year_name:
          currentYearEnrollment?.academic_years?.name ?? currentAcademicYear?.name ?? null,
        parent_count: parentCounts.get(student.id) ?? 0,
        last_enrollment_class_name: latestEnrollment?.classes?.display_name ?? latestEnrollment?.classes?.name ?? null,
        last_enrollment_year_name: latestEnrollment?.academic_years?.name ?? null,
        is_enrolled_this_year: isEnrolledThisYear,
        has_any_enrollment_history: hasAnyEnrollmentHistory,
        can_reenroll_this_year:
          !isEnrolledThisYear && hasAnyEnrollmentHistory && !['graduated', 'archived'].includes(String(student.status ?? '').toLowerCase()),
        registry_status: registry.key,
        registry_status_label: registry.label,
      };
    });
  }

  async getWorkspace(studentId: string, establishmentId?: string): Promise<StudentWorkspace> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const student = await this.studentsService.getById(studentId, estId);
    if (!student) throw new Error('Student not found.');

    const [enrollmentRes, parentLinkRes, inviteRes, currentAcademicYear] = await Promise.all([
      this.client
        .from('student_enrollments')
        .select('id, academic_year_id, class_id, enrollment_number, enrollment_date, status, updated_at, classes(name,display_name), academic_years(name)')
        .eq('establishment_id', estId)
        .eq('student_record_id', studentId)
        .order('updated_at', { ascending: false }),
      this.client
        .from('parent_student_links')
        .select('relationship_type, parent_records(id,full_name,email,phone,whatsapp_number)')
        .eq('establishment_id', estId)
        .eq('student_record_id', studentId),
      this.client
        .from('invites')
        .select('id, email, code, delivery_status, used_at, revoked_at, metadata, created_at')
        .eq('role', 'Student')
        .order('created_at', { ascending: false })
        .limit(50),
      this.academicYearService.getCurrent(estId),
    ]);

    if (enrollmentRes.error) throw enrollmentRes.error;
    if (parentLinkRes.error) throw parentLinkRes.error;
    if (inviteRes.error) throw inviteRes.error;

    const enrollment_history: StudentEnrollmentWorkspace[] = ((enrollmentRes.data ?? []) as any[]).map((row) => ({
      id: String(row.id ?? ''),
      academic_year_id: String(row.academic_year_id ?? ''),
      academic_year_name: row.academic_years?.name ?? null,
      class_id: String(row.class_id ?? ''),
      class_name: row.classes?.display_name ?? row.classes?.name ?? null,
      enrollment_number: row.enrollment_number ?? null,
      enrollment_date: row.enrollment_date ?? null,
      status: String(row.status ?? 'active'),
      updated_at: row.updated_at ?? null,
    }));

    const current_year_enrollment = enrollment_history.find(
      (item) => item.academic_year_id === String(currentAcademicYear?.id ?? '') && item.status === 'active',
    ) ?? null;
    const current_enrollment = enrollment_history.find((item) => item.status === 'active') ?? enrollment_history[0] ?? null;
    const latest_enrollment = enrollment_history[0] ?? null;
    const historical_enrollments = enrollment_history.filter((item) => item.id !== current_year_enrollment?.id);

    const linked_parents: StudentParentLinkWorkspace[] = ((parentLinkRes.data ?? []) as any[]).map((item) => {
      const name = String(item.parent_records?.full_name ?? '');
      const relationship = String(item.relationship_type ?? 'parent');
      return {
        parent_record_id: String(item.parent_records?.id ?? ''),
        parent_name: name,
        parent_email: item.parent_records?.email ?? null,
        parent_phone: item.parent_records?.phone ?? null,
        parent_whatsapp_number: item.parent_records?.whatsapp_number ?? null,
        relationship_type: relationship,
        reference_label: `${name} · ${relationship}`,
      };
    });

    const latestInvite = ((inviteRes.data ?? []) as any[]).find((item) => String(item.metadata?.student_record_id ?? '') === studentId);
    const inviteStatus: 'not_invited' | 'claimed' | 'pending' = student.user_id
      ? 'claimed'
      : latestInvite
        ? 'pending'
        : 'not_invited';
    const isEnrolled = !!current_enrollment && current_enrollment.status !== 'withdrawn';
    const isEnrolledThisYear = !!current_year_enrollment && current_year_enrollment.status === 'active';
    const hasParentLink = linked_parents.length > 0;
    const canReenrollThisYear = !isEnrolledThisYear && enrollment_history.length > 0 && !['graduated', 'archived'].includes(String(student.status ?? '').toLowerCase());

    return {
      student,
      current_enrollment,
      current_year_enrollment,
      latest_enrollment,
      enrollment_history,
      historical_enrollments,
      linked_parents,
      latest_invite: latestInvite
        ? {
            id: Number(latestInvite.id),
            email: latestInvite.email ?? null,
            code: latestInvite.code ?? null,
            delivery_status: latestInvite.delivery_status ?? null,
            created_at: latestInvite.created_at ?? null,
            used_at: latestInvite.used_at ?? null,
            revoked_at: latestInvite.revoked_at ?? null,
            metadata: latestInvite.metadata ?? null,
          }
        : null,
      invite_status: inviteStatus,
      current_academic_year: currentAcademicYear
        ? { id: currentAcademicYear.id, name: currentAcademicYear.name, is_current: currentAcademicYear.is_current }
        : null,
      lifecycle: this.buildLifecycle({
        student,
        inviteStatus,
        isEnrolledThisYear,
        currentAcademicYearName: currentAcademicYear?.name ?? null,
      }),
      readiness: {
        can_receive_invite: !!student.email,
        is_enrolled: isEnrolled,
        is_enrolled_this_year: isEnrolledThisYear,
        has_parent_link: hasParentLink,
        can_reenroll_this_year: canReenrollThisYear,
        report_card_ready_hint: isEnrolledThisYear
          ? hasParentLink
            ? 'Student is academically active for the current year and already connected to guardian records.'
            : 'Student is academically active for the current year, but no parent link is recorded yet.'
          : enrollment_history.length
            ? 'This student already exists in the establishment. Create a new academic-year enrollment instead of another student profile.'
            : 'Student has been created in the registry but is not yet academically active.',
        next_action_hint: isEnrolledThisYear
          ? hasParentLink
            ? 'You can review profile data, confirm invites, and continue grade and report-card workflows.'
            : 'Link father and/or mother records to complete the family view before report-card sharing.'
          : canReenrollThisYear
            ? 'Use the re-enrollment form below to place the student into the current academic year.'
            : 'You can keep this student saved now and complete enrollment later when the academic placement is confirmed.',
      },
    };
  }

  async validateEnrollmentDraft(
    studentId: string,
    payload: { class_id: string; academic_year_id: string },
    establishmentId?: string,
  ): Promise<EnrollmentDraftValidation> {
    const estId = this.resolveEstablishmentId(establishmentId);

    if (!payload.academic_year_id || !payload.class_id) {
      return {
        mode: 'new',
        status: 'blocked',
        title: 'Missing required fields',
        messages: ['Choose both an academic year and a class before saving the enrollment.'],
      };
    }

    const [student, classes, years, existingRes] = await Promise.all([
      this.studentsService.getById(studentId, estId),
      this.classesService.list(estId),
      this.academicYearService.list(estId),
      this.client
        .from('student_enrollments')
        .select('id, status, academic_year_id, class_id')
        .eq('establishment_id', estId)
        .eq('student_record_id', studentId)
        .eq('academic_year_id', payload.academic_year_id)
        .maybeSingle(),
    ]);

    if (!student) {
      return {
        mode: 'new',
        status: 'blocked',
        title: 'Student not found',
        messages: ['The selected student could not be loaded. Refresh the page and try again.'],
      };
    }

    if (existingRes.error) throw existingRes.error;

    const classRow = classes.find((item: any) => String(item.id) === String(payload.class_id));
    const yearRow = years.find((item) => String(item.id) === String(payload.academic_year_id));
    const existing = existingRes.data;
    const messages: string[] = [];

    if (!classRow) messages.push('Selected class does not belong to the active establishment context.');
    if (!yearRow) messages.push('Selected academic year does not belong to the active establishment context.');
    if (['graduated', 'archived'].includes(String(student.status ?? '').toLowerCase())) {
      messages.push(`Student status is ${student.status}. Review the profile before creating another enrollment.`);
    }

    if (!messages.length && existing?.id) {
      return {
        mode: 'update',
        status: 'warning',
        title: 'This year already has an enrollment',
        messages: [
          'Saving now will update the existing academic-year enrollment instead of creating a duplicate.',
          existing.class_id === payload.class_id
            ? 'The selected class matches the current saved class for that academic year.'
            : 'The selected class differs from the saved class and will replace it for that academic year.',
        ],
      };
    }

    if (messages.length) {
      return {
        mode: existing?.id ? 'update' : 'new',
        status: 'blocked',
        title: 'Enrollment cannot be saved yet',
        messages,
      };
    }

    return {
      mode: 'new',
      status: 'ready',
      title: 'Ready to enroll',
      messages: ['This will create a new academic-year enrollment for the existing student profile.'],
    };
  }

  async updateStudent(id: string, patch: StudentUpdatePatch, establishmentId?: string): Promise<StudentRow> {
    return this.studentsService.update(id, patch, establishmentId);
  }

  async saveEnrollment(
    studentId: string,
    payload: { class_id: string; academic_year_id: string; enrollment_number?: string | null; enrollment_date?: string | null; status?: string | null },
    establishmentId?: string,
  ): Promise<void> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const existing = await this.client
      .from('student_enrollments')
      .select('id')
      .eq('establishment_id', estId)
      .eq('student_record_id', studentId)
      .eq('academic_year_id', payload.academic_year_id)
      .maybeSingle();

    if (existing.error) throw existing.error;

    if (existing.data?.id) {
      const { error } = await this.client
        .from('student_enrollments')
        .update({
          class_id: payload.class_id,
          enrollment_number: payload.enrollment_number ?? null,
          enrollment_date: payload.enrollment_date ?? null,
          status: payload.status ?? 'active',
        })
        .eq('id', existing.data.id)
        .eq('establishment_id', estId);
      if (error) throw error;
      return;
    }

    const { error } = await this.client.from('student_enrollments').insert({
      establishment_id: estId,
      student_record_id: studentId,
      academic_year_id: payload.academic_year_id,
      class_id: payload.class_id,
      enrollment_number: payload.enrollment_number ?? null,
      enrollment_date: payload.enrollment_date ?? null,
      status: payload.status ?? 'active',
    });
    if (error) throw error;
  }

  async withdrawEnrollment(enrollmentId: string, establishmentId?: string): Promise<void> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { error } = await this.client
      .from('student_enrollments')
      .update({ status: 'withdrawn' })
      .eq('id', enrollmentId)
      .eq('establishment_id', estId);
    if (error) throw error;
  }

  async reactivateEnrollment(enrollmentId: string, establishmentId?: string): Promise<void> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { error } = await this.client
      .from('student_enrollments')
      .update({ status: 'active' })
      .eq('id', enrollmentId)
      .eq('establishment_id', estId);
    if (error) throw error;
  }

  async createStudentInvite(studentRecordId: string, establishmentId?: string): Promise<any> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const { data, error } = await this.client.rpc('rpc_create_student_invite', {
      p_establishment_id: estId,
      p_student_record_id: studentRecordId,
      p_delivery_channel: 'email',
      p_expires_at: null,
    });

    if (error) throw error;
    return data;
  }

  async sendStudentInviteEmail(inviteId: number): Promise<any> {
    const { data, error } = await this.client.functions.invoke('send-student-invite-email', {
      body: { invite_id: inviteId },
    });

    if (error) throw error;
    if (data?.ok !== true || data?.delivered !== true) {
      throw new Error(String(data?.error ?? 'Student invite email was not sent.'));
    }
    return data;
  }

  async createAndSendStudentInvite(studentRecordId: string, establishmentId?: string): Promise<any> {
    const invite = await this.createStudentInvite(studentRecordId, establishmentId);
    if (invite?.id != null) {
      await this.sendStudentInviteEmail(Number(invite.id));
    }
    return invite;
  }

  async resendLatestStudentInvite(studentRecordId: string, establishmentId?: string): Promise<any> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const student = await this.studentsService.getById(studentRecordId, estId);
    if (!student?.email) throw new Error('Student email is missing.');

    const { data, error } = await this.client
      .from('invites')
      .select('id, email, used_at, revoked_at, metadata, created_at')
      .eq('role', 'Student')
      .eq('email', student.email)
      .order('created_at', { ascending: false })
      .limit(20);

    if (error) throw error;

    const invite = ((data ?? []) as any[]).find((item) =>
      String(item?.metadata?.student_record_id ?? '') === studentRecordId && !item?.used_at && !item?.revoked_at,
    );

    if (!invite?.id) {
      return this.createAndSendStudentInvite(studentRecordId, estId);
    }

    await this.sendStudentInviteEmail(Number(invite.id));
    return invite;
  }


  /**
   * Backward-compatible alias used by the student detail screen.
   * Keeps the existing teacher-style naming without disturbing older callers.
   */
  async createAndSendInvite(studentRecordId: string, establishmentId?: string): Promise<any> {
    return this.createAndSendStudentInvite(studentRecordId, establishmentId);
  }

  /**
   * Backward-compatible alias used by the student detail screen.
   */
  async sendInviteEmail(inviteId: number): Promise<any> {
    return this.sendStudentInviteEmail(inviteId);
  }

  async listReferenceData(establishmentId?: string): Promise<{ classes: any[]; academicYears: any[]; parents: any[] }> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const [classes, academicYears, parents] = await Promise.all([
      this.classesService.list(estId),
      this.academicYearService.list(estId),
      this.parentsService.list(estId),
    ]);

    return { classes, academicYears, parents };
  }
}
