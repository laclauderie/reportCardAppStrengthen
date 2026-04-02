import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';
import {
  TeacherAssignmentRow,
  TeacherCreateInput,
  TeacherImportExecution,
  TeacherImportPreviewRow,
  TeacherImportResultRow,
  TeacherImportRow,
  TeacherInviteSummary,
  TeacherManagedClassRow,
  TeacherManagedSubjectRow,
  TeacherRow,
  TeacherTimetableEntryRow,
  TeacherUpdatePatch,
} from '../config/teachers.types';

type RpcErrorLike = { message?: string; code?: string; details?: string; hint?: string };

export type TeacherPlanningEstimate = {
  weeklyHours: number;
  maxTeacherHoursWeek: number;
  equivalentTeachers: number;
  recommendedTeachers: number;
  specialistShared: boolean;
  note: string;
  levelLabel: string;
  subsystemLabel: string | null;
};

export type TeacherInviteAvailabilityAssessment = {
  establishmentId: string;
  emailsRequested: number;
  dailyLimitAssumption: number | null;
  sentToday: number;
  estimatedRemainingToday: number | null;
  queuedCount: number;
  quotaBlockedCount: number;
  likelyQuotaBlocked: boolean;
  canProbablySendNow: boolean;
  nextPossibleSendAt: string | null;
  availabilityMessage: string;
  blockedReason: string | null;
};

export type TeacherInviteDispatchResult = {
  invite: any | null;
  emailSent: boolean;
  emailQueued: boolean;
  emailFailed: boolean;
  deliveryGapMs: number;
  message: string;
};


export type TeacherLoadSummary = {
  teacherRecordId: string;
  weeklyAssignedHours: number;
  maxWeeklyHours: number;
  remainingWeeklyHours: number;
  dayAssignedHours: Record<number, number>;
  overloadedDays: number[];
};

export type TeacherAssignmentValidation = {
  canAssign: boolean;
  duplicateInSameClassSubject: boolean;
  targetClassId: string | null;
  targetSubjectId: string | null;
  estimatedSubjectHours: number;
  projectedWeeklyHours: number;
  maxWeeklyHours: number;
  projectedDayHours: number | null;
  maxDayHours: number;
  warnings: string[];
  blockingReason: string | null;
};

@Injectable({
  providedIn: 'root',
})
export class TeachersService {
  private readonly assumedDailyEmailLimit = 100;
  private readonly queueDeliveryGapMs = 4000;

  constructor(private readonly supabase: SupabaseService) {}

  private get client() {
    return this.supabase.client;
  }

  private resolveEstablishmentId(establishmentId?: string): string {
    const value = String(establishmentId ?? localStorage.getItem('rc_establishment_id') ?? '').trim();
    if (!value) throw new Error('No establishment selected');
    return value;
  }

  private cleanString(value?: string | null): string | null {
    const normalized = String(value ?? '').trim();
    return normalized ? normalized : null;
  }

  private cleanEmail(value?: string | null): string | null {
    return this.cleanString(value)?.toLowerCase() ?? null;
  }

  private isValidEmail(email?: string | null): boolean {
    if (!email) return true;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  private isMissingFunctionError(error: unknown): boolean {
    const e = error as RpcErrorLike | null | undefined;
    const text = `${e?.message ?? ''} ${e?.details ?? ''} ${e?.hint ?? ''}`.toLowerCase();
    return (
      e?.code === 'PGRST202' ||
      text.includes('function') && text.includes('not found') ||
      text.includes('could not find the function') ||
      text.includes('schema cache')
    );
  }

  private normalizeCreateInput(input: TeacherCreateInput): Required<Omit<TeacherCreateInput, 'establishment_id'>> {
    return {
      full_name: String(input.full_name ?? '').trim(),
      email: this.cleanEmail(input.email),
      phone: this.cleanString(input.phone),
      whatsapp_number: this.cleanString(input.whatsapp_number),
      specialization: this.cleanString(input.specialization),
    };
  }

  private validateSingleInput(input: TeacherCreateInput): string | null {
    const normalized = this.normalizeCreateInput(input);

    if (!normalized.full_name) {
      return 'Full name is required.';
    }

    if (!normalized.email && !normalized.phone && !normalized.whatsapp_number) {
      return 'Provide at least one contact value: email, phone, or WhatsApp.';
    }

    if (!this.isValidEmail(normalized.email)) {
      return 'Email address is invalid.';
    }

    return null;
  }

  private ensureNotEmpty(value: string | null | undefined, message: string): string {
    const normalized = String(value ?? '').trim();
    if (!normalized) throw new Error(message);
    return normalized;
  }


  private isQuotaErrorMessage(message?: string | null): boolean {
    const normalized = String(message ?? '').toLowerCase();
    return normalized.includes('quota')
      || normalized.includes('daily email sending')
      || normalized.includes('rate limit')
      || normalized.includes('too many requests');
  }

  private normalizeInviteSendError(error: unknown): string {
    const message = String((error as any)?.message ?? error ?? 'Invite email could not be sent.');
    if (this.isQuotaErrorMessage(message)) {
      return 'Invite created, but email sending quota appears to be reached. Send later when email becomes available.';
    }
    return message;
  }

  estimateTeachersNeededForClass(params: { educationSubsystem?: string | null; studyLevel?: string | null }): TeacherPlanningEstimate {
    const subsystem = this.cleanString(params.educationSubsystem) ?? null;
    const level = (this.cleanString(params.studyLevel) ?? 'Other').toLowerCase();

    const weeklyHours = level === 'secondary' ? 36 : level === 'primary' || level === 'nursery' ? 30 : 30;
    const maxTeacherHoursWeek = 20;
    const equivalentTeachers = Number((weeklyHours / maxTeacherHoursWeek).toFixed(1));
    const specialistShared = level === 'secondary' || level === 'technical' || level === 'university';
    const recommendedTeachers = specialistShared ? 2 : Math.max(2, Math.ceil(equivalentTeachers));

    let note = 'Use two teachers for balanced coverage.';
    if (specialistShared) {
      note = 'Use shared specialists across classes while keeping each teacher within 4h/day and 20h/week.';
    } else if (level === 'nursery') {
      note = 'Recommended structure: one titulaire and one assistant.';
    } else if (level === 'primary') {
      note = 'Recommended structure: one main teacher and one complementary teacher.';
    }

    return {
      weeklyHours,
      maxTeacherHoursWeek,
      equivalentTeachers,
      recommendedTeachers,
      specialistShared,
      note,
      levelLabel: this.cleanString(params.studyLevel) ?? 'Other',
      subsystemLabel: subsystem,
    };
  }

  async assessTeacherInviteAvailability(params: { establishmentId?: string; emailsRequested?: number }): Promise<TeacherInviteAvailabilityAssessment> {
    const estId = this.resolveEstablishmentId(params.establishmentId);
    const emailsRequested = Math.max(Number(params.emailsRequested) || 0, 0);

    const startOfUtcDay = new Date();
    startOfUtcDay.setUTCHours(0, 0, 0, 0);

    const { data, error } = await this.client
      .from('email_invite_delivery_queue')
      .select('status,last_error,next_attempt_at,sent_at,created_at,recipient_email')
      .eq('establishment_id', estId)
      .order('created_at', { ascending: false })
      .limit(1000);

    if (error) throw error;

    const rows = Array.isArray(data) ? data as Array<Record<string, any>> : [];
    let sentToday = 0;
    let queuedCount = 0;
    let quotaBlockedCount = 0;
    let nextPossibleSendAt: string | null = null;
    let blockedReason: string | null = null;

    for (const row of rows) {
      const status = String(row['status'] ?? '').toLowerCase();
      const lastError = row['last_error'] ? String(row['last_error']) : null;
      const sentAt = row['sent_at'] ? new Date(String(row['sent_at'])) : null;
      const nextAttemptAt = row['next_attempt_at'] ? String(row['next_attempt_at']) : null;

      if (sentAt && !Number.isNaN(sentAt.getTime()) && sentAt >= startOfUtcDay) {
        sentToday += 1;
      }

      if (['queued', 'processing', 'failed', 'dead_letter'].includes(status)) {
        queuedCount += 1;
      }

      if (this.isQuotaErrorMessage(lastError)) {
        quotaBlockedCount += 1;
        blockedReason = blockedReason ?? lastError;
        if (nextAttemptAt && (!nextPossibleSendAt || nextAttemptAt < nextPossibleSendAt)) {
          nextPossibleSendAt = nextAttemptAt;
        }
      }
    }

    const dailyLimitAssumption = this.assumedDailyEmailLimit;
    const estimatedRemainingToday = Math.max(dailyLimitAssumption - sentToday, 0);
    const likelyQuotaBlocked = quotaBlockedCount > 0;
    const canProbablySendNow = !likelyQuotaBlocked && emailsRequested <= estimatedRemainingToday;

    let availabilityMessage = 'Email sending appears available right now.';
    if (likelyQuotaBlocked) {
      availabilityMessage = nextPossibleSendAt
        ? `Email sending appears paused by provider quota. The next retry window is around ${nextPossibleSendAt}.`
        : 'Email sending appears paused by provider quota.';
    } else if (emailsRequested > estimatedRemainingToday) {
      availabilityMessage = `This action needs ${emailsRequested} email(s), but only about ${estimatedRemainingToday} may still be available today.`;
    }

    return {
      establishmentId: estId,
      emailsRequested,
      dailyLimitAssumption,
      sentToday,
      estimatedRemainingToday,
      queuedCount,
      quotaBlockedCount,
      likelyQuotaBlocked,
      canProbablySendNow,
      nextPossibleSendAt,
      availabilityMessage,
      blockedReason,
    };
  }


  async list(establishmentId?: string): Promise<TeacherRow[]> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const { data, error } = await this.client
      .from('teacher_records')
      .select('*')
      .eq('establishment_id', estId)
      .order('full_name', { ascending: true });

    if (error) throw error;
    return (data ?? []) as TeacherRow[];
  }

  async count(establishmentId?: string): Promise<number> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const { count, error } = await this.client
      .from('teacher_records')
      .select('id', { count: 'exact', head: true })
      .eq('establishment_id', estId);

    if (error) throw error;
    return count ?? 0;
  }

  async getById(id: string, establishmentId?: string): Promise<TeacherRow | null> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const { data, error } = await this.client
      .from('teacher_records')
      .select('*')
      .eq('establishment_id', estId)
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    return (data as TeacherRow | null) ?? null;
  }

  async create(input: TeacherCreateInput): Promise<TeacherRow> {
    const estId = this.resolveEstablishmentId(input.establishment_id);
    const validationError = this.validateSingleInput(input);
    if (validationError) throw new Error(validationError);

    const normalized = this.normalizeCreateInput(input);

    const { data, error } = await this.client.rpc('create_teacher_record', {
      p_establishment_id: estId,
      p_full_name: normalized.full_name,
      p_email: normalized.email,
      p_phone: normalized.phone,
      p_whatsapp_number: normalized.whatsapp_number,
      p_specialization: normalized.specialization,
    });

    if (error) throw error;

    const teacherId = this.ensureNotEmpty(String(data ?? ''), 'Teacher record was created but no id was returned.');
    const created = await this.getById(teacherId, estId);

    if (!created) {
      throw new Error('Teacher record created but could not be reloaded.');
    }

    return created;
  }

  async update(id: string, patch: TeacherUpdatePatch, establishmentId?: string): Promise<TeacherRow> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const normalizedPatch: TeacherUpdatePatch = {
      full_name: this.cleanString(patch.full_name) ?? undefined,
      email: this.cleanEmail(patch.email) ?? undefined,
      phone: this.cleanString(patch.phone) ?? undefined,
      whatsapp_number: this.cleanString(patch.whatsapp_number) ?? undefined,
      specialization: this.cleanString(patch.specialization) ?? undefined,
      status: patch.status,
    };

    if (!normalizedPatch.full_name && patch.full_name !== undefined) {
      throw new Error('Full name cannot be empty.');
    }

    if (!this.isValidEmail(normalizedPatch.email)) {
      throw new Error('Email address is invalid.');
    }

    const { data, error } = await this.client
      .from('teacher_records')
      .update(normalizedPatch)
      .eq('id', id)
      .eq('establishment_id', estId)
      .select('*')
      .single();

    if (error) throw error;
    return data as TeacherRow;
  }

  async createInvite(teacherRecordId: string, establishmentId?: string): Promise<any> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const { data, error } = await this.client.rpc('rpc_create_teacher_invite', {
      p_establishment_id: estId,
      p_teacher_record_id: teacherRecordId,
      p_delivery_channel: 'email',
      p_expires_at: null,
    });

    if (error) throw error;
    return data;
  }

  async sendInviteEmail(inviteId: number): Promise<any> {
    const { data, error } = await this.client.functions.invoke('send-invite-email', {
      body: { invite_id: inviteId },
    });

    if (error) throw error;
    return data;
  }

  private async queueTeacherInviteEmails(inviteIds: number[]): Promise<{
    sentInviteIds: Set<number>;
    queuedInviteIds: Set<number>;
    failedInviteIds: Set<number>;
    deadLetterInviteIds: Set<number>;
    gapMs: number;
    processorMessage: string | null;
  }> {
    const uniqueInviteIds = [...new Set(
      inviteIds.map((value) => Number(value)).filter((value) => Number.isFinite(value) && value > 0),
    )];

    const emptyResult = {
      sentInviteIds: new Set<number>(),
      queuedInviteIds: new Set<number>(),
      failedInviteIds: new Set<number>(),
      deadLetterInviteIds: new Set<number>(),
      gapMs: this.queueDeliveryGapMs,
      processorMessage: null as string | null,
    };

    if (!uniqueInviteIds.length) {
      return emptyResult;
    }

    const jobs = uniqueInviteIds.map((inviteId) => ({
      invite_id: inviteId,
      kind: 'generic' as const,
      payload: {
        source: 'teacher-onboarding',
      },
    }));

    const { data, error } = await this.client.functions.invoke('queue-invite-email-jobs', {
      body: { jobs },
    });

    if (error) throw new Error('Failed to queue teacher invite emails.');
    if (!data || data.ok !== true) throw new Error(data?.error ?? 'Failed to queue teacher invite emails.');

    const toSet = (values: any): Set<number> => new Set(
      Array.isArray(values)
        ? values.map((value: any) => Number(value)).filter((value: number) => Number.isFinite(value) && value > 0)
        : [],
    );

    const result = {
      sentInviteIds: toSet(data.immediate_processing?.sent_invite_ids),
      queuedInviteIds: toSet(data.immediate_processing?.queued_invite_ids),
      failedInviteIds: toSet(data.immediate_processing?.failed_invite_ids),
      deadLetterInviteIds: toSet(data.immediate_processing?.dead_letter_invite_ids),
      gapMs: Number(data.gap_ms ?? this.queueDeliveryGapMs),
      processorMessage: data.processor_message ? String(data.processor_message) : null,
    };

    const unresolvedInviteIds = uniqueInviteIds.filter(
      (inviteId) => !result.sentInviteIds.has(inviteId) && !result.deadLetterInviteIds.has(inviteId),
    );

    if (!unresolvedInviteIds.length) {
      return result;
    }

    const { data: processData, error: processError } = await this.client.functions.invoke('admin-process-invite-email-jobs-safe', {
      body: {
        establishment_id: this.resolveEstablishmentId(),
        invite_ids: unresolvedInviteIds,
        statuses: ['queued', 'failed', 'dead_letter', 'processing'],
        limit: unresolvedInviteIds.length,
        gap_ms: this.queueDeliveryGapMs,
      },
    });

    if (processError || !processData || processData.ok !== true) {
      unresolvedInviteIds.forEach((inviteId) => result.queuedInviteIds.add(inviteId));
      if (!result.processorMessage) {
        result.processorMessage = processData?.error ?? 'Teacher invite emails were queued for retry.';
      }
      return result;
    }

    toSet(processData.sent_invite_ids).forEach((inviteId) => {
      result.sentInviteIds.add(inviteId);
      result.queuedInviteIds.delete(inviteId);
      result.failedInviteIds.delete(inviteId);
      result.deadLetterInviteIds.delete(inviteId);
    });
    toSet(processData.failed_invite_ids).forEach((inviteId) => {
      if (!result.sentInviteIds.has(inviteId) && !result.deadLetterInviteIds.has(inviteId)) {
        result.failedInviteIds.add(inviteId);
        result.queuedInviteIds.add(inviteId);
      }
    });
    toSet(processData.dead_letter_invite_ids).forEach((inviteId) => {
      result.deadLetterInviteIds.add(inviteId);
      result.sentInviteIds.delete(inviteId);
      result.queuedInviteIds.delete(inviteId);
      result.failedInviteIds.delete(inviteId);
    });
    toSet(processData.queued_invite_ids).forEach((inviteId) => {
      if (!result.sentInviteIds.has(inviteId) && !result.deadLetterInviteIds.has(inviteId)) {
        result.queuedInviteIds.add(inviteId);
      }
    });

    unresolvedInviteIds.forEach((inviteId) => {
      if (!result.sentInviteIds.has(inviteId) && !result.deadLetterInviteIds.has(inviteId)) {
        result.queuedInviteIds.add(inviteId);
      }
    });

    result.processorMessage = processData.message ? String(processData.message) : result.processorMessage;
    return result;
  }

  async createAndInvite(input: TeacherCreateInput): Promise<{ teacher: TeacherRow; invite: any | null; emailSent: boolean }> {
    const teacher = await this.create(input);
    const inviteDispatch = await this.createInviteAndQueueDelivery(teacher.id, teacher.establishment_id);

    return {
      teacher,
      invite: inviteDispatch.invite,
      emailSent: inviteDispatch.emailSent,
    };
  }

  async createInviteAndQueueDelivery(teacherRecordId: string, establishmentId?: string): Promise<TeacherInviteDispatchResult> {
    const invite = await this.createInvite(teacherRecordId, establishmentId);
    const inviteId = invite?.id != null ? Number(invite.id) : null;

    if (inviteId == null) {
      throw new Error('Invite id was not returned.');
    }

    const queueResult = await this.queueTeacherInviteEmails([inviteId]);
    const deliveryGapMs = queueResult.gapMs || this.queueDeliveryGapMs;
    const emailSent = queueResult.sentInviteIds.has(inviteId);
    const emailQueued = queueResult.queuedInviteIds.has(inviteId) || queueResult.failedInviteIds.has(inviteId);
    const emailFailed = queueResult.deadLetterInviteIds.has(inviteId);

    let message = queueResult.processorMessage ?? 'Teacher invite was prepared for delivery.';
    if (emailSent) {
      message = `Invite email sent now. Delivery gap: ${Math.round(deliveryGapMs / 1000)} seconds.`;
    } else if (emailQueued) {
      message = `Invite email queued for automatic retry. Delivery gap: ${Math.round(deliveryGapMs / 1000)} seconds.`;
    } else if (emailFailed) {
      message = 'Invite email failed permanently and needs admin attention.';
    }

    return {
      invite,
      emailSent,
      emailQueued,
      emailFailed,
      deliveryGapMs,
      message,
    };
  }

  async resendInviteSafely(teacherRecordId: string, establishmentId?: string): Promise<TeacherInviteDispatchResult> {
    return this.createInviteAndQueueDelivery(teacherRecordId, establishmentId);
  }

  async listTeacherInviteSummaries(establishmentId?: string): Promise<TeacherInviteSummary[]> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const { data, error } = await this.client
      .from('invites')
      .select('id,code,email,expires_at,used_at,created_at,delivery_status,metadata,invite_scopes!inner(establishment_id)')
      .eq('role', 'Teacher')
      .eq('invite_scopes.establishment_id', estId)
      .order('created_at', { ascending: false })
      .limit(500);

    if (error) throw error;

    const rows = Array.isArray(data) ? data : [];
    const summaries: TeacherInviteSummary[] = [];

    for (const row of rows as any[]) {
      const teacherRecordId = String(row?.metadata?.teacher_record_id ?? '').trim();
      if (!teacherRecordId) continue;

      summaries.push({
        invite_id: Number(row.id),
        teacher_record_id: teacherRecordId,
        code: String(row.code ?? ''),
        email: this.cleanEmail(row.email),
        expires_at: row.expires_at ?? null,
        used_at: row.used_at ?? null,
        created_at: String(row.created_at ?? ''),
        delivery_status: row.delivery_status ?? null,
      });
    }

    const latestByTeacher = new Map<string, TeacherInviteSummary>();
    for (const summary of summaries) {
      if (!latestByTeacher.has(summary.teacher_record_id)) {
        latestByTeacher.set(summary.teacher_record_id, summary);
      }
    }

    return Array.from(latestByTeacher.values());
  }

  async listManagedClasses(establishmentId?: string): Promise<TeacherManagedClassRow[]> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const { data, error } = await this.client
      .from('classes')
      .select('id, academic_year_id, name, display_name, class_master_teacher_record_id, is_active, status')
      .eq('establishment_id', estId)
      .order('name', { ascending: true });

    if (error) throw error;

    return ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
      id: String(row['id'] ?? ''),
      academic_year_id: String(row['academic_year_id'] ?? ''),
      name: String(row['name'] ?? ''),
      display_name: this.cleanString(row['display_name'] as string | null | undefined),
      class_master_teacher_record_id: this.cleanString(row['class_master_teacher_record_id'] as string | null | undefined),
      is_active: Boolean(row['is_active'] ?? true),
      status: this.cleanString(row['status'] as string | null | undefined),
    }));
  }

  async setMasterTeacher(classId: string, teacherId: string, establishmentId?: string): Promise<void> {
    this.ensureNotEmpty(classId, 'Class id is required.');
    this.ensureNotEmpty(teacherId, 'Teacher id is required.');

    try {
      const { error } = await this.client.rpc('rpc_set_master_teacher', {
        p_class_id: classId,
        p_teacher_record_id: teacherId,
      });

      if (error) throw error;
    } catch (error) {
      if (!this.isMissingFunctionError(error)) throw error;
      await this.setMasterTeacherForClass(classId, teacherId, establishmentId);
    }
  }

  async clearMasterTeacherForClass(classId: string, establishmentId?: string): Promise<void> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const { error } = await this.client
      .from('classes')
      .update({ class_master_teacher_record_id: null })
      .eq('establishment_id', estId)
      .eq('id', classId);

    if (error) throw error;
  }

  async setMasterTeacherForClass(classId: string, teacherRecordId: string | null, establishmentId?: string): Promise<void> {
    if (!teacherRecordId) {
      await this.clearMasterTeacherForClass(classId, establishmentId);
      return;
    }

    const estId = this.resolveEstablishmentId(establishmentId);

    try {
      const { error } = await this.client.rpc('rpc_set_master_teacher', {
        p_class_id: classId,
        p_teacher_record_id: teacherRecordId,
      });

      if (error) throw error;
    } catch (error) {
      if (!this.isMissingFunctionError(error)) throw error;

      const { error: fallbackError } = await this.client
        .from('classes')
        .update({ class_master_teacher_record_id: teacherRecordId })
        .eq('establishment_id', estId)
        .eq('id', classId);

      if (fallbackError) throw fallbackError;
    }
  }

  async listClassSubjects(classId: string, establishmentId?: string): Promise<TeacherManagedSubjectRow[]> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const { data, error } = await this.client
      .from('class_subjects')
      .select('id, class_id, subject_id, subjects!class_subjects_subject_id_fkey(id, name, code)')
      .eq('establishment_id', estId)
      .eq('class_id', classId)
      .order('created_at', { ascending: true });

    if (error) throw error;

    return ((data ?? []) as Array<Record<string, any>>).map((row) => ({
      class_subject_id: String(row['id'] ?? ''),
      class_id: String(row['class_id'] ?? ''),
      subject_id: String(row['subject_id'] ?? ''),
      subject_name: String(row['subjects']?.name ?? 'Subject'),
      subject_code: this.cleanString(row['subjects']?.code),
    }));
  }

  async assignTeacherToSubject(classSubjectId: string, teacherRecordId: string, establishmentId?: string): Promise<void> {
    this.ensureNotEmpty(classSubjectId, 'Class subject id is required.');
    this.ensureNotEmpty(teacherRecordId, 'Teacher id is required.');

    try {
      const { error } = await this.client.rpc('rpc_assign_teacher_subject', {
        p_class_subject_id: classSubjectId,
        p_teacher_record_id: teacherRecordId,
      });

      if (error) throw error;
    } catch (error) {
      if (!this.isMissingFunctionError(error)) throw error;

      const estId = this.resolveEstablishmentId(establishmentId);
      const { error: fallbackError } = await this.client
        .from('class_subjects')
        .update({ teacher_record_id: teacherRecordId })
        .eq('establishment_id', estId)
        .eq('id', classSubjectId);

      if (fallbackError) throw fallbackError;
    }
  }

  async listAssignmentsForTeacher(teacherRecordId: string, establishmentId?: string): Promise<TeacherAssignmentRow[]> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const { data, error } = await this.client
      .from('teacher_assignments')
      .select('id, academic_year_id, class_id, subject_id, can_enter_grades, is_primary_teacher, status, created_at')
      .eq('establishment_id', estId)
      .eq('teacher_record_id', teacherRecordId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    const rows = (data ?? []) as Array<Record<string, unknown>>;
    const classIds = Array.from(new Set(rows.map((row) => String(row['class_id'] ?? '')).filter(Boolean)));
    const subjectIds = Array.from(new Set(rows.map((row) => String(row['subject_id'] ?? '')).filter(Boolean)));

    const classMap = new Map<string, string>();
    if (classIds.length) {
      const { data: classes, error: classError } = await this.client
        .from('classes')
        .select('id, name, display_name')
        .in('id', classIds);

      if (classError) throw classError;

      for (const row of (classes ?? []) as Array<Record<string, unknown>>) {
        classMap.set(String(row['id'] ?? ''), String(row['display_name'] ?? row['name'] ?? 'Class'));
      }
    }

    const subjectMap = new Map<string, string>();
    if (subjectIds.length) {
      const { data: subjects, error: subjectError } = await this.client
        .from('subjects')
        .select('id, name')
        .in('id', subjectIds);

      if (subjectError) throw subjectError;

      for (const row of (subjects ?? []) as Array<Record<string, unknown>>) {
        subjectMap.set(String(row['id'] ?? ''), String(row['name'] ?? 'Subject'));
      }
    }

    return rows.map((row) => {
      const classId = String(row['class_id'] ?? '');
      const subjectId = this.cleanString(row['subject_id'] as string | null | undefined);

      return {
        assignment_id: String(row['id'] ?? ''),
        academic_year_id: String(row['academic_year_id'] ?? ''),
        class_id: classId,
        class_name: classMap.get(classId) ?? 'Class',
        subject_id: subjectId,
        subject_name: subjectId ? subjectMap.get(subjectId) ?? 'Subject' : null,
        can_enter_grades: typeof row['can_enter_grades'] === 'boolean' ? Boolean(row['can_enter_grades']) : null,
        is_primary_teacher: typeof row['is_primary_teacher'] === 'boolean' ? Boolean(row['is_primary_teacher']) : null,
        status: this.cleanString(row['status'] as string | null | undefined),
        created_at: this.cleanString(row['created_at'] as string | null | undefined),
      };
    });
  }

  async assignTeacherToClassSubject(
    teacherRecordId: string,
    classId: string,
    subjectId: string,
    establishmentId?: string
  ): Promise<void> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const { data: classRow, error: classError } = await this.client
      .from('classes')
      .select('academic_year_id')
      .eq('establishment_id', estId)
      .eq('id', classId)
      .single();

    if (classError) throw classError;

    const { error } = await this.client.rpc('assign_teacher_to_class_subject', {
      p_establishment_id: estId,
      p_academic_year_id: String(classRow?.academic_year_id ?? ''),
      p_teacher_record_id: teacherRecordId,
      p_class_id: classId,
      p_subject_id: subjectId,
      p_is_primary_teacher: true,
      p_can_enter_grades: true,
    });

    if (error) throw error;
  }

  async removeTeacherAssignment(assignmentId: string, establishmentId?: string): Promise<void> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const { error } = await this.client
      .from('teacher_assignments')
      .delete()
      .eq('establishment_id', estId)
      .eq('id', assignmentId);

    if (error) throw error;
  }

  async toggleGradeDelivery(teacherId: string, enabled: boolean, establishmentId?: string): Promise<void> {
    this.ensureNotEmpty(teacherId, 'Teacher id is required.');

    try {
      const { error } = await this.client.rpc('rpc_toggle_grade_delivery', {
        p_teacher_record_id: teacherId,
        p_enabled: enabled,
      });

      if (error) throw error;
    } catch (error) {
      if (!this.isMissingFunctionError(error)) throw error;
      await this.setGradeDeliveryForTeacher(teacherId, enabled, establishmentId);
    }
  }

  async setGradeDeliveryForAssignment(assignmentId: string, enabled: boolean, establishmentId?: string): Promise<void> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const { error } = await this.client
      .from('teacher_assignments')
      .update({ can_enter_grades: enabled })
      .eq('establishment_id', estId)
      .eq('id', assignmentId);

    if (error) throw error;
  }

  async setGradeDeliveryForTeacher(teacherRecordId: string, enabled: boolean, establishmentId?: string): Promise<number> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const { data, error } = await this.client
      .from('teacher_assignments')
      .update({ can_enter_grades: enabled })
      .eq('establishment_id', estId)
      .eq('teacher_record_id', teacherRecordId)
      .select('id');

    if (error) throw error;
    return Array.isArray(data) ? data.length : 0;
  }

  async listTimetableEntries(establishmentId?: string): Promise<TeacherTimetableEntryRow[]> {
    const estId = this.resolveEstablishmentId(establishmentId);

    const { data, error } = await this.client
      .from('timetable_entries')
      .select('id, timetable_id, timetable_slot_id, class_id, subject_id, teacher_record_id, room, notes')
      .eq('establishment_id', estId)
      .order('created_at', { ascending: true });

    if (error) throw error;

    const rows = (data ?? []) as Array<Record<string, unknown>>;
    if (!rows.length) return [];

    const timetableIds = Array.from(new Set(rows.map((row) => String(row['timetable_id'] ?? '')).filter(Boolean)));
    const slotIds = Array.from(new Set(rows.map((row) => String(row['timetable_slot_id'] ?? '')).filter(Boolean)));
    const classIds = Array.from(new Set(rows.map((row) => String(row['class_id'] ?? '')).filter(Boolean)));
    const subjectIds = Array.from(new Set(rows.map((row) => String(row['subject_id'] ?? '')).filter(Boolean)));
    const teacherIds = Array.from(new Set(rows.map((row) => String(row['teacher_record_id'] ?? '')).filter(Boolean)));

    const timetableMap = new Map<string, { name: string; status: string | null }>();
    if (timetableIds.length) {
      const { data: timetables, error: timetableError } = await this.client
        .from('timetables')
        .select('id, name, status')
        .in('id', timetableIds);

      if (timetableError) throw timetableError;

      for (const row of (timetables ?? []) as Array<Record<string, unknown>>) {
        timetableMap.set(String(row['id'] ?? ''), {
          name: String(row['name'] ?? 'Timetable'),
          status: this.cleanString(row['status'] as string | null | undefined),
        });
      }
    }

    const slotMap = new Map<string, Record<string, unknown>>();
    if (slotIds.length) {
      const { data: slots, error: slotError } = await this.client
        .from('timetable_slots')
        .select('id, day_of_week, slot_order, start_time, end_time, label')
        .in('id', slotIds);

      if (slotError) throw slotError;

      for (const row of (slots ?? []) as Array<Record<string, unknown>>) {
        slotMap.set(String(row['id'] ?? ''), row);
      }
    }

    const classMap = new Map<string, string>();
    if (classIds.length) {
      const { data: classes, error: classError } = await this.client
        .from('classes')
        .select('id, name, display_name')
        .in('id', classIds);

      if (classError) throw classError;

      for (const row of (classes ?? []) as Array<Record<string, unknown>>) {
        classMap.set(String(row['id'] ?? ''), String(row['display_name'] ?? row['name'] ?? 'Class'));
      }
    }

    const subjectMap = new Map<string, string>();
    if (subjectIds.length) {
      const { data: subjects, error: subjectError } = await this.client
        .from('subjects')
        .select('id, name')
        .in('id', subjectIds);

      if (subjectError) throw subjectError;

      for (const row of (subjects ?? []) as Array<Record<string, unknown>>) {
        subjectMap.set(String(row['id'] ?? ''), String(row['name'] ?? 'Subject'));
      }
    }

    const teacherMap = new Map<string, string>();
    if (teacherIds.length) {
      const { data: teachers, error: teacherError } = await this.client
        .from('teacher_records')
        .select('id, full_name')
        .in('id', teacherIds);

      if (teacherError) throw teacherError;

      for (const row of (teachers ?? []) as Array<Record<string, unknown>>) {
        teacherMap.set(String(row['id'] ?? ''), String(row['full_name'] ?? 'Teacher'));
      }
    }

    return rows
      .map((row) => {
        const timetableId = String(row['timetable_id'] ?? '');
        const slot = slotMap.get(String(row['timetable_slot_id'] ?? '')) ?? {};
        const teacherRecordId = this.cleanString(row['teacher_record_id'] as string | null | undefined);

        return {
          timetable_entry_id: String(row['id'] ?? ''),
          timetable_id: timetableId,
          timetable_name: timetableMap.get(timetableId)?.name ?? 'Timetable',
          timetable_status: timetableMap.get(timetableId)?.status ?? null,
          class_id: String(row['class_id'] ?? ''),
          class_name: classMap.get(String(row['class_id'] ?? '')) ?? 'Class',
          subject_id: String(row['subject_id'] ?? ''),
          subject_name: subjectMap.get(String(row['subject_id'] ?? '')) ?? 'Subject',
          teacher_record_id: teacherRecordId,
          teacher_name: teacherRecordId ? teacherMap.get(teacherRecordId) ?? null : null,
          day_of_week: Number(slot['day_of_week'] ?? 0),
          slot_order: Number(slot['slot_order'] ?? 0),
          start_time: this.cleanString(slot['start_time'] as string | null | undefined),
          end_time: this.cleanString(slot['end_time'] as string | null | undefined),
          label: this.cleanString(slot['label'] as string | null | undefined),
          room: this.cleanString(row['room'] as string | null | undefined),
          notes: this.cleanString(row['notes'] as string | null | undefined),
        };
      })
      .sort((a, b) => a.day_of_week - b.day_of_week || a.slot_order - b.slot_order || a.class_name.localeCompare(b.class_name));
  }

  async assignTimetableEntry(timetableEntryId: string, teacherRecordId: string | null, establishmentId?: string): Promise<void> {
    const estId = this.resolveEstablishmentId(establishmentId);

    try {
      const { error } = await this.client.rpc('rpc_reassign_timetable_teacher', {
        p_establishment_id: estId,
        p_timetable_entry_id: timetableEntryId,
        p_teacher_record_id: teacherRecordId,
      });

      if (error) throw error;
      return;
    } catch (error) {
      if (!this.isMissingFunctionError(error)) throw error;
    }

    const { error } = await this.client
      .from('timetable_entries')
      .update({ teacher_record_id: teacherRecordId })
      .eq('establishment_id', estId)
      .eq('id', timetableEntryId);

    if (error) throw error;
  }


  private estimateEntryHours(entry: Pick<TeacherTimetableEntryRow, 'start_time' | 'end_time'> | Record<string, unknown>): number {
    const start = String((entry as any)?.start_time ?? '');
    const end = String((entry as any)?.end_time ?? '');
    if (start && end && /^\d{2}:\d{2}/.test(start) && /^\d{2}:\d{2}/.test(end)) {
      const [sh, sm] = start.split(':').map(Number);
      const [eh, em] = end.split(':').map(Number);
      const minutes = ((eh * 60 + em) - (sh * 60 + sm));
      if (minutes > 0) {
        return Number((minutes / 60).toFixed(2));
      }
    }
    return 1;
  }

  private buildTeacherLoadFromEntries(teacherRecordId: string, entries: TeacherTimetableEntryRow[]): TeacherLoadSummary {
    const assigned = entries.filter((entry) => entry.teacher_record_id === teacherRecordId);
    const dayAssignedHours: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let weeklyAssignedHours = 0;

    for (const entry of assigned) {
      const hours = this.estimateEntryHours(entry);
      const day = Number(entry.day_of_week ?? 0);
      weeklyAssignedHours += hours;
      if (day >= 1 && day <= 5) {
        dayAssignedHours[day] = Number(((dayAssignedHours[day] ?? 0) + hours).toFixed(2));
      }
    }

    const maxWeeklyHours = 20;
    const overloadedDays = Object.entries(dayAssignedHours)
      .filter(([, value]) => value > 4)
      .map(([day]) => Number(day));

    return {
      teacherRecordId,
      weeklyAssignedHours: Number(weeklyAssignedHours.toFixed(2)),
      maxWeeklyHours,
      remainingWeeklyHours: Number((maxWeeklyHours - weeklyAssignedHours).toFixed(2)),
      dayAssignedHours,
      overloadedDays,
    };
  }

  private hoursLabel(value: number): string {
    return `${Number(value.toFixed(2))}h`;
  }

  async summarizeTeacherLoad(teacherRecordId: string, establishmentId?: string): Promise<TeacherLoadSummary> {
    this.ensureNotEmpty(teacherRecordId, 'Teacher id is required.');
    const entries = await this.listTimetableEntries(establishmentId);
    return this.buildTeacherLoadFromEntries(teacherRecordId, entries);
  }

  async validateTeacherTimetableAssignment(
    timetableEntryId: string,
    teacherRecordId: string,
    establishmentId?: string
  ): Promise<TeacherAssignmentValidation> {
    this.ensureNotEmpty(timetableEntryId, 'Timetable entry id is required.');
    this.ensureNotEmpty(teacherRecordId, 'Teacher id is required.');

    const entries = await this.listTimetableEntries(establishmentId);
    const target = entries.find((entry) => entry.timetable_entry_id === timetableEntryId);
    if (!target) {
      return {
        canAssign: false,
        duplicateInSameClassSubject: false,
        targetClassId: null,
        targetSubjectId: null,
        estimatedSubjectHours: 0,
        projectedWeeklyHours: 0,
        maxWeeklyHours: 20,
        projectedDayHours: null,
        maxDayHours: 4,
        warnings: [],
        blockingReason: 'Timetable slot not found.',
      };
    }

    if (target.teacher_record_id === teacherRecordId) {
      return {
        canAssign: true,
        duplicateInSameClassSubject: false,
        targetClassId: target.class_id,
        targetSubjectId: target.subject_id,
        estimatedSubjectHours: this.estimateEntryHours(target),
        projectedWeeklyHours: 0,
        maxWeeklyHours: 20,
        projectedDayHours: null,
        maxDayHours: 4,
        warnings: ['This slot is already assigned to the selected teacher.'],
        blockingReason: null,
      };
    }

    const load = this.buildTeacherLoadFromEntries(teacherRecordId, entries);
    const slotHours = this.estimateEntryHours(target);
    const currentDayHours = Number(load.dayAssignedHours[target.day_of_week] ?? 0);
    const projectedDayHours = Number((currentDayHours + slotHours).toFixed(2));
    const projectedWeeklyHours = Number((load.weeklyAssignedHours + slotHours).toFixed(2));

    const sameMomentConflict = entries.some((entry) =>
      entry.teacher_record_id === teacherRecordId &&
      entry.day_of_week === target.day_of_week &&
      entry.slot_order === target.slot_order &&
      entry.timetable_entry_id !== target.timetable_entry_id
    );

    const warnings: string[] = [];
    if (target.teacher_name == null) {
      warnings.push('This class timetable slot does not have a teacher yet. The assignment will fill an unassigned slot.');
    }

    let blockingReason: string | null = null;
    if (sameMomentConflict) {
      blockingReason = 'This teacher already has another slot at the same day and period.';
    } else if (projectedDayHours > 4) {
      blockingReason = `Daily limit exceeded. Projected day load would be ${this.hoursLabel(projectedDayHours)} (max 4h/day).`;
    } else if (projectedWeeklyHours > 20) {
      blockingReason = `Weekly limit exceeded. Projected weekly load would be ${this.hoursLabel(projectedWeeklyHours)} (max 20h/week).`;
    }

    return {
      canAssign: !blockingReason,
      duplicateInSameClassSubject: false,
      targetClassId: target.class_id,
      targetSubjectId: target.subject_id,
      estimatedSubjectHours: slotHours,
      projectedWeeklyHours,
      maxWeeklyHours: 20,
      projectedDayHours,
      maxDayHours: 4,
      warnings,
      blockingReason,
    };
  }

  async validateTeacherSubjectAssignment(
    classSubjectId: string,
    teacherRecordId: string,
    establishmentId?: string
  ): Promise<TeacherAssignmentValidation> {
    this.ensureNotEmpty(classSubjectId, 'Class subject id is required.');
    this.ensureNotEmpty(teacherRecordId, 'Teacher id is required.');
    const estId = this.resolveEstablishmentId(establishmentId);

    const { data: classSubjectRow, error: classSubjectError } = await this.client
      .from('class_subjects')
      .select('id, class_id, subject_id, teacher_record_id')
      .eq('establishment_id', estId)
      .eq('id', classSubjectId)
      .maybeSingle();

    if (classSubjectError) throw classSubjectError;

    const classId = String((classSubjectRow as any)?.class_id ?? '');
    const subjectId = String((classSubjectRow as any)?.subject_id ?? '');
    const currentTeacherId = String((classSubjectRow as any)?.teacher_record_id ?? '');

    const assignments = await this.listAssignmentsForTeacher(teacherRecordId, estId);
    const duplicateInSameClassSubject = assignments.some((item) => item.class_id === classId && (item.subject_id ?? '') === subjectId);
    const duplicateAnyInClass = assignments.some((item) => item.class_id === classId);

    const entries = await this.listTimetableEntries(estId);
    const relevantEntries = entries.filter((entry) => entry.class_id === classId && entry.subject_id === subjectId);
    const estimatedSubjectHours = Number(
      (relevantEntries.reduce((sum, entry) => sum + this.estimateEntryHours(entry), 0) || 2).toFixed(2)
    );

    const load = this.buildTeacherLoadFromEntries(teacherRecordId, entries);
    const projectedWeeklyHours = Number((load.weeklyAssignedHours + estimatedSubjectHours).toFixed(2));

    const dayCandidates = relevantEntries.map((entry) => {
      const currentDay = Number(load.dayAssignedHours[entry.day_of_week] ?? 0);
      return Number((currentDay + this.estimateEntryHours(entry)).toFixed(2));
    });
    const projectedDayHours = dayCandidates.length ? Math.max(...dayCandidates) : null;

    const warnings: string[] = [];
    if (!relevantEntries.length) {
      warnings.push('No timetable slot exists yet for this subject. Weekly hours are estimated with a basic default of 2h.');
    }
    if (duplicateAnyInClass && !duplicateInSameClassSubject) {
      warnings.push('This teacher already works in the same class. Re-assignment is allowed only if the hour quota remains available.');
    }
    if (currentTeacherId && currentTeacherId === teacherRecordId) {
      warnings.push('This class-subject is already linked to the selected teacher.');
    }

    let blockingReason: string | null = null;
    if (duplicateInSameClassSubject || currentTeacherId === teacherRecordId) {
      blockingReason = 'This teacher is already assigned to the same subject in this class.';
    } else if (projectedWeeklyHours > 20) {
      blockingReason = `Weekly limit exceeded. Estimated weekly load would be ${this.hoursLabel(projectedWeeklyHours)} (max 20h/week).`;
    } else if (projectedDayHours != null && projectedDayHours > 4) {
      blockingReason = `Daily limit may be exceeded. A projected day load would reach ${this.hoursLabel(projectedDayHours)} (max 4h/day).`;
    }

    return {
      canAssign: !blockingReason,
      duplicateInSameClassSubject,
      targetClassId: classId || null,
      targetSubjectId: subjectId || null,
      estimatedSubjectHours,
      projectedWeeklyHours,
      maxWeeklyHours: 20,
      projectedDayHours,
      maxDayHours: 4,
      warnings,
      blockingReason,
    };
  }

  buildBasicClassTimetable(
    entries: Array<Partial<TeacherTimetableEntryRow> & Record<string, any>>,
    options?: { classId?: string | null }
  ): Array<{ day: string; hour: string; subject: string; className: string; teacherName: string; slotLabel: string }> {
    const dayMap: Record<number, string> = { 1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri' };
    const filtered = entries.filter((entry) => !options?.classId || String(entry.class_id ?? '') === String(options.classId));
    if (filtered.length) {
      return filtered.map((entry) => ({
        day: dayMap[Number(entry.day_of_week ?? 0)] ?? 'Mon',
        hour: String(entry.start_time ?? entry.label ?? `Slot ${entry.slot_order ?? ''}`),
        subject: String(entry['subject_name'] ?? entry['subject'] ?? 'Subject'),
        className: String(entry['class_name'] ?? entry['class'] ?? 'Class'),
        teacherName: String(entry['teacher_name'] ?? entry['teacherName'] ?? 'Teacher TBD'),
        slotLabel: String(entry.label ?? ''),
      }));
    }

    const defaultHours = ['08:00', '10:00', '12:00', '14:00'];
    const result: Array<{ day: string; hour: string; subject: string; className: string; teacherName: string; slotLabel: string }> = [];
    for (const day of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']) {
      for (const hour of defaultHours) {
        result.push({
          day,
          hour,
          subject: 'Open slot',
          className: options?.classId ? `Class ${options.classId}` : 'Class',
          teacherName: 'Teacher TBD',
          slotLabel: `${day} ${hour}`,
        });
      }
    }
    return result;
  }


  async parseSpreadsheetFile(file: File): Promise<TeacherImportRow[]> {
    const lowerName = String(file?.name ?? '').toLowerCase();

    if (!lowerName.endsWith('.csv') && !lowerName.endsWith('.txt')) {
      throw new Error('Unsupported file type. Please upload a .csv file.');
    }

    const rawText = await file.text();
    return this.parseDelimitedText(rawText);
  }

  parseDelimitedText(rawText: string): TeacherImportRow[] {
    const text = String(rawText ?? '').replace(/^\uFEFF/, '').trim();
    if (!text) return [];

    const delimiter = text.includes('\t') ? '\t' : ',';
    const rows = this.parseRows(text, delimiter);
    if (!rows.length) return [];

    const headers = rows[0].map((value) => this.normalizeHeader(value));
    const body = rows.slice(1);

    return body
      .map((cells, index) => this.mapImportRow(headers, cells, index + 2))
      .filter((row) => Object.values(row).some((value) => value !== null && value !== '' && value !== false));
  }

  private parseRows(text: string, delimiter: string): string[][] {
    const rows: string[][] = [];
    let current = '';
    let row: string[] = [];
    let inQuotes = false;

    for (let i = 0; i < text.length; i += 1) {
      const char = text[i];
      const next = text[i + 1];

      if (char === '"') {
        if (inQuotes && next === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
        continue;
      }

      if (char === delimiter && !inQuotes) {
        row.push(current);
        current = '';
        continue;
      }

      if ((char === '\n' || char === '\r') && !inQuotes) {
        if (char === '\r' && next === '\n') i += 1;
        row.push(current);
        rows.push(row.map((cell) => cell.trim()));
        current = '';
        row = [];
        continue;
      }

      current += char;
    }

    row.push(current);
    rows.push(row.map((cell) => cell.trim()));
    return rows.filter((cells) => cells.some((cell) => cell !== ''));
  }

  private normalizeHeader(value: string): string {
    return String(value ?? '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
  }

  private toBoolean(value: unknown): boolean {
    const normalized = String(value ?? '').trim().toLowerCase();
    return ['1', 'true', 'yes', 'y', 'oui'].includes(normalized);
  }

  private mapImportRow(headers: string[], cells: string[], rowNumber: number): TeacherImportRow {
    const valueByHeader = new Map<string, string>();
    headers.forEach((header, index) => valueByHeader.set(header, String(cells[index] ?? '').trim()));

    return {
      row_number: rowNumber,
      full_name: String(valueByHeader.get('full_name') ?? valueByHeader.get('name') ?? '').trim(),
      email: this.cleanEmail(valueByHeader.get('email')),
      phone: this.cleanString(valueByHeader.get('phone')),
      whatsapp_number: this.cleanString(valueByHeader.get('whatsapp_number') ?? valueByHeader.get('whatsapp')),
      specialization: this.cleanString(valueByHeader.get('specialization') ?? valueByHeader.get('subject') ?? valueByHeader.get('department')),
      send_invite: this.toBoolean(valueByHeader.get('send_invite') || valueByHeader.get('invite') || 'false'),
    };
  }

  validateImportRows(rows: TeacherImportRow[], existingTeachers: TeacherRow[]): TeacherImportPreviewRow[] {
    const existingEmails = new Set(
      existingTeachers.map((teacher) => this.cleanEmail(teacher.email)).filter((value): value is string => Boolean(value))
    );
    const seenEmails = new Set<string>();

    return rows.map((row) => {
      const normalizedEmail = this.cleanEmail(row.email);
      const errors: string[] = [];

      if (!String(row.full_name ?? '').trim()) {
        errors.push('Full name is required.');
      }

      if (!normalizedEmail && !this.cleanString(row.phone) && !this.cleanString(row.whatsapp_number)) {
        errors.push('At least one contact field is required.');
      }

      if (!this.isValidEmail(normalizedEmail)) {
        errors.push('Email address is invalid.');
      }

      if (row.send_invite && !normalizedEmail) {
        errors.push('Email is required when send_invite is yes.');
      }

      if (normalizedEmail && existingEmails.has(normalizedEmail)) {
        errors.push('Email already exists in this establishment.');
      }

      if (normalizedEmail && seenEmails.has(normalizedEmail)) {
        errors.push('Email is duplicated in the import file.');
      }

      if (normalizedEmail) {
        seenEmails.add(normalizedEmail);
      }

      return {
        ...row,
        normalized_email: normalizedEmail,
        is_valid: errors.length === 0,
        errors,
      };
    });
  }

  downloadImportTemplateCsv(): void {
    const lines = [
      ['full_name', 'email', 'phone', 'whatsapp_number', 'specialization', 'send_invite'],
      ['Jane Doe', 'jane.doe@example.com', '+237600000000', '+237600000000', 'Mathematics', 'yes'],
      ['John Smith', '', '+237611111111', '', 'Physics', 'no'],
    ];

    const csv = lines
      .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'teacher-import-template.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async importTeachers(
    previewRows: TeacherImportPreviewRow[],
    options?: { sendEmails?: boolean }
  ): Promise<TeacherImportExecution> {
    const rows = previewRows.filter((row) => row.is_valid);
    const sendEmails = options?.sendEmails !== false;
    let created = 0;
    let failed = 0;
    let invited = 0;
    const results: TeacherImportResultRow[] = [];
    const pendingInviteRows: Array<{ resultIndex: number; inviteId: number }> = [];

    for (const row of rows) {
      try {
        const teacher = await this.create({
          full_name: row.full_name,
          email: row.normalized_email,
          phone: row.phone,
          whatsapp_number: row.whatsapp_number,
          specialization: row.specialization,
        });

        created += 1;
        let inviteId: number | null = null;
        let inviteCode: string | null = null;
        let resultMessage: string | undefined;

        if (row.send_invite && teacher.email) {
          const invite = await this.createInvite(teacher.id, teacher.establishment_id);
          inviteId = invite?.id != null ? Number(invite.id) : null;
          inviteCode = invite?.code ? String(invite.code) : null;

          if (inviteId != null && !sendEmails) {
            resultMessage = 'Invite created. Email sending was intentionally deferred; it can be retried later from the queue.';
          }
        }

        results.push({
          row_number: row.row_number,
          full_name: row.full_name,
          success: true,
          teacher_id: teacher.id,
          invite_id: inviteId,
          invite_code: inviteCode,
          invite_sent: false,
          error: resultMessage,
        });

        if (sendEmails && inviteId != null) {
          pendingInviteRows.push({ resultIndex: results.length - 1, inviteId });
        }
      } catch (error: any) {
        failed += 1;
        results.push({
          row_number: row.row_number,
          full_name: row.full_name,
          success: false,
          error: error?.message ?? 'Import failed.',
        });
      }
    }

    if (sendEmails && pendingInviteRows.length) {
      const queueResult = await this.queueTeacherInviteEmails(pendingInviteRows.map((item) => item.inviteId));

      for (const item of pendingInviteRows) {
        const resultRow = results[item.resultIndex];
        if (!resultRow) continue;

        if (queueResult.sentInviteIds.has(item.inviteId)) {
          resultRow.invite_sent = true;
          resultRow.error = undefined;
          invited += 1;
          continue;
        }

        if (queueResult.deadLetterInviteIds.has(item.inviteId)) {
          resultRow.error = 'Invite email failed permanently and needs admin attention.';
          continue;
        }

        if (queueResult.failedInviteIds.has(item.inviteId) || queueResult.queuedInviteIds.has(item.inviteId)) {
          resultRow.error = `Invite email queued for retry. Delivery gap: ${Math.round((queueResult.gapMs || this.queueDeliveryGapMs) / 1000)} seconds.`;
          continue;
        }

        resultRow.error = queueResult.processorMessage ?? 'Invite email was queued for retry.';
      }
    }

    return {
      created,
      failed,
      invited,
      rows: results,
    };
  }
}

