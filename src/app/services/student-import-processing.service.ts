import { Injectable } from '@angular/core';
import { StudentsService } from './students.service';
import { ParentsService } from './parents.service';
import { ClassesService } from './classes.service';
import { AcademicYearService } from './academic-year.service';
import { SupabaseService } from './supabase.service';
import { StudentCreateInput, StudentRow } from '../config/students.types';
import { ParentCreateInput, ParentRow, ParentUpdatePatch } from '../config/parents.types';

export type ImportValidationLevel = 'valid' | 'warning' | 'error';
export type ParentImportRelationship = 'parent' | 'guardian' | 'other';

export type StudentImportParentDraft = {
  full_name: string | null;
  email: string | null;
  phone: string | null;
  whatsapp_number: string | null;
  occupation: string | null;
  relationship_type: ParentImportRelationship;
  send_invite: boolean;
  role_label?: 'father' | 'mother' | 'parent';
};

export type StudentImportRowDraft = {
  row_number: number;
  full_name: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  whatsapp_number: string | null;
  preferred_contact_channel: 'email' | 'phone' | 'whatsapp';
  sex: string | null;
  date_of_birth: string | null;
  place_of_birth: string | null;
  education_subsystem: string | null;
  study_level: string | null;
  admission_date: string | null;
  is_repeater: boolean;
  notes: string | null;
  academic_year_name: string | null;
  class_name: string | null;
  enrollment_number: string | null;
  enrollment_date: string | null;
  enrollment_status: string | null;
  send_student_invite: boolean;
  parents: StudentImportParentDraft[];
};

export type StudentImportPreviewRow = {
  draft: StudentImportRowDraft;
  level: ImportValidationLevel;
  messages: string[];
  resolved_class_id: string | null;
  resolved_academic_year_id: string | null;
  duplicate_parent_matches: string[];
};

export type StudentImportExecutionRow = {
  row_number: number;
  student_name: string;
  student_id: string | null;
  created: boolean;
  enrollment_created: boolean;
  linked_parent_count: number;
  invite_created: boolean;
  invite_sent: boolean;
  status: 'success' | 'partial' | 'failed' | 'skipped';
  messages: string[];
};

export type StudentImportExecution = {
  rows: StudentImportExecutionRow[];
  created_count: number;
  enrollment_count: number;
  linked_parent_count: number;
  invite_sent_count: number;
  failed_count: number;
  skipped_count: number;
};

export type BulkImportQuotaAssessment = {
  quotaLikelyReached: boolean;
  estimatedEmailCount: number;
  estimatedStudentInviteCount: number;
  estimatedParentInviteCount: number;
  blockingNextAttemptAt: string | null;
  interpretation: string | null;
};

export type InviteQuotaAssessment = BulkImportQuotaAssessment & {
  queuedCount: number;
  processingCount: number;
  sentCount: number;
  failedCount: number;
  deadLetterCount: number;
  retryAvailableNow: boolean;
  availabilityText: string | null;
};

export type InviteRecipientStatus = {
  inviteId: number;
  deliveryKind: 'student' | 'generic' | 'parent';
  status: 'queued' | 'processing' | 'sent' | 'failed' | 'dead_letter';
  attemptCount: number;
  maxAttempts: number;
  recipientEmail: string | null;
  recipientName: string | null;
  recipientPhone: string | null;
  recipientWhatsappNumber: string | null;
  inviteCode: string | null;
  claimLink: string | null;
  whatsappLink: string | null;
  whatsappMessage: string | null;
  suggestedChannel: 'email' | 'whatsapp' | 'manual';
  lastError: string | null;
  nextAttemptAt: string | null;
  deliveredAt: string | null;
  updatedAt: string | null;
  canRetry: boolean;
};

export type InviteQueueStatus = {
  establishmentId: string;
  classId: string | null;
  counts: { queued: number; processing: number; sent: number; failed: number; dead_letter: number; total: number };
  recentFailures: Array<{
    inviteId: number;
    deliveryKind: 'student' | 'generic' | 'parent';
    status: string;
    attemptCount: number;
    maxAttempts: number;
    recipientEmail: string | null;
    recipientName: string | null;
    recipientPhone: string | null;
    recipientWhatsappNumber: string | null;
    inviteCode: string | null;
    claimLink: string | null;
    whatsappLink: string | null;
    whatsappMessage: string | null;
    suggestedChannel: 'email' | 'whatsapp' | 'manual';
    lastError: string | null;
    nextAttemptAt: string | null;
    updatedAt: string | null;
  }>;
  recipientStatuses: InviteRecipientStatus[];
  interpretation?: string | null;
  processingConfig: {
    gapMs: number;
    timeBetweenTwoDeliveriesSeconds: number;
    recommendedBatchLimit: number;
    recommendedSchedulerFrequencyMinutes: number;
  };
};


export type QueueInviteEmailsResult = {
  inviteIds: number[];
  sentInviteIds: Set<number>;
  queuedInviteIds: Set<number>;
  deadLetterInviteIds: Set<number>;
  failedInviteIds: Set<number>;
  processorTriggered: boolean;
  processorMessage: string | null;
  gapMs: number;
};

export type SingleStudentInviteDeliverySummary = {
  totalRequested: number;
  totalSentNow: number;
  totalQueued: number;
  studentRequested: number;
  studentSentNow: number;
  studentQueued: number;
  parentRequested: number;
  parentSentNow: number;
  parentQueued: number;
};

export type SingleStudentOnboardingInput = {
  student: StudentCreateInput;
  enrollment?: {
    academic_year_id: string;
    class_id: string;
    enrollment_number?: string | null;
    enrollment_date?: string | null;
    status?: string | null;
  } | null;
  parents?: StudentImportParentDraft[];
  send_student_invite?: boolean;
};

@Injectable({ providedIn: 'root' })
export class StudentImportProcessingService {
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

  private readonly sequentialEmailThreshold = 10;
  private readonly emailBatchChunkSize = 25;
  private readonly emailBatchMaxConcurrent = 5;
  private readonly queueDeliveryGapMs = 4000;
  private readonly queueProcessLimitBulk = 12;
  private readonly queueProcessLimitSingle = 3;

  private resolveEstablishmentId(establishmentId?: string): string {
    const value = String(establishmentId ?? localStorage.getItem('rc_establishment_id') ?? '').trim();
    if (!value) throw new Error('No establishment selected');
    return value;
  }

  private clean(value: unknown): string | null {
    const normalized = String(value ?? '').trim();
    return normalized ? normalized : null;
  }

  private cleanEmail(value: unknown): string | null {
    return this.clean(value)?.toLowerCase() ?? null;
  }

  private normalizePhone(value: unknown): string | null {
    const cleaned = this.clean(value);
    if (!cleaned) return null;
    const normalized = cleaned.replace(/[^\d+]/g, '');
    return normalized || null;
  }

  private normalizeName(value: unknown): string | null {
    const cleaned = this.clean(value);
    return cleaned ? cleaned.toLowerCase().replace(/\s+/g, ' ') : null;
  }

  private yes(value: unknown): boolean {
    const raw = String(value ?? '').trim().toLowerCase();
    return ['1', 'true', 'yes', 'y', 'oui'].includes(raw);
  }

  private normalizeSex(value: unknown): 'male' | 'female' | 'other' | null {
    const cleaned = this.clean(value)?.toLowerCase();
    if (!cleaned) return null;
    if (['m', 'male', 'man', 'boy', 'masculin'].includes(cleaned)) return 'male';
    if (['f', 'female', 'woman', 'girl', 'feminin', 'féminin'].includes(cleaned)) return 'female';
    if (['other', 'autre'].includes(cleaned)) return 'other';
    return null;
  }

  private normalizeEducationSubsystem(value: unknown): string | null {
    const cleaned = this.clean(value)?.toLowerCase();
    if (!cleaned) return null;
    if (cleaned === 'anglophone' || cleaned === 'english') return 'Anglophone';
    if (cleaned === 'francophone' || cleaned === 'french') return 'Francophone';
    if (cleaned === 'bilingual' || cleaned === 'bilingue') return 'Bilingual';
    return this.clean(value);
  }

  private normalizeStudyLevel(value: unknown): string | null {
    const cleaned = this.clean(value)?.toLowerCase();
    if (!cleaned) return null;
    const mapping: Record<string, string> = {
      nursery: 'Nursery',
      maternelle: 'Nursery',
      primary: 'Primary',
      primaire: 'Primary',
      secondary: 'Secondary',
      secondaire: 'Secondary',
      technical: 'Technical',
      technique: 'Technical',
      university: 'University',
      universite: 'University',
      'université': 'University',
      other: 'Other',
      autre: 'Other',
    };
    return mapping[cleaned] ?? this.clean(value);
  }


  private derivePreferredContactChannel(
    requested: unknown,
    contacts: { email?: unknown; whatsapp_number?: unknown; phone?: unknown },
    fallback: 'email' | 'whatsapp' | 'phone' | 'manual_code' = 'manual_code',
  ): 'email' | 'whatsapp' | 'phone' | 'manual_code' {
    const requestedChannel = String(requested ?? '').trim().toLowerCase();
    const hasEmail = !!this.cleanEmail(contacts.email);
    const hasWhatsapp = !!this.normalizePhone(contacts.whatsapp_number);
    const hasPhone = !!this.normalizePhone(contacts.phone);

    if (requestedChannel === 'email' && hasEmail) return 'email';
    if (requestedChannel === 'whatsapp' && hasWhatsapp) return 'whatsapp';
    if (requestedChannel === 'phone' && hasPhone) return 'phone';
    if (requestedChannel === 'manual_code') return 'manual_code';

    if (fallback === 'email' && hasEmail) return 'email';
    if (fallback === 'whatsapp' && hasWhatsapp) return 'whatsapp';
    if (fallback === 'phone' && hasPhone) return 'phone';

    if (hasEmail) return 'email';
    if (hasWhatsapp) return 'whatsapp';
    if (hasPhone) return 'phone';
    return 'manual_code';
  }

  private splitCsvLine(line: string, delimiter: string): string[] {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let index = 0; index < line.length; index += 1) {
      const char = line[index];
      const next = line[index + 1];

      if (char === '"') {
        if (inQuotes && next === '"') {
          current += '"';
          index += 1;
        } else {
          inQuotes = !inQuotes;
        }
        continue;
      }

      if (char === delimiter && !inQuotes) {
        result.push(current.trim());
        current = '';
        continue;
      }

      current += char;
    }

    result.push(current.trim());
    return result;
  }

  private detectDelimiter(text: string): string {
    const sample = text.split(/\r?\n/).slice(0, 3).join('\n');
    const comma = (sample.match(/,/g) ?? []).length;
    const semi = (sample.match(/;/g) ?? []).length;
    const tab = (sample.match(/\t/g) ?? []).length;
    if (tab >= comma && tab >= semi) return '\t';
    if (semi >= comma) return ';';
    return ',';
  }

  private parentColumnValue(row: Record<string, string>, slot: number, field: string): string | null {
    const value = row[`parent${slot}_${field}`] ?? row[`${slot === 1 ? 'father' : 'mother'}_${field}`] ?? '';
    if (field === 'email') return this.cleanEmail(value);
    if (field === 'phone' || field === 'whatsapp_number') return this.normalizePhone(value);
    return this.clean(value);
  }

  private parentLabel(parent: StudentImportParentDraft): string {
    if (parent.role_label === 'father') return 'Father';
    if (parent.role_label === 'mother') return 'Mother';
    return 'Parent';
  }

  private buildParentIdentityKeys(
    parent: Pick<StudentImportParentDraft, 'full_name' | 'email' | 'phone' | 'whatsapp_number'>,
    options?: { includeNameOnly?: boolean; allowContactOnly?: boolean },
  ): string[] {
    const keys = new Set<string>();
    const email = this.cleanEmail(parent.email);
    const whatsapp = this.normalizePhone(parent.whatsapp_number);
    const phone = this.normalizePhone(parent.phone);
    const name = this.normalizeName(parent.full_name);

    // Parent identity must be strict enough to avoid merging different parents
    // who share a family phone/WhatsApp number. Email alone is stable enough.
    if (email) keys.add(`email:${email}`);
    if (name && email) keys.add(`name-email:${name}|${email}`);
    if (name && whatsapp) keys.add(`name-whatsapp:${name}|${whatsapp}`);
    if (name && phone) keys.add(`name-phone:${name}|${phone}`);

    // Only use raw phone/WhatsApp as identity when explicitly allowed.
    // This prevents accidental reuse when many parents share the same number.
    if (options?.allowContactOnly) {
      if (whatsapp) keys.add(`whatsapp:${whatsapp}`);
      if (phone) keys.add(`phone:${phone}`);
    }

    if (options?.includeNameOnly && name) keys.add(`name:${name}`);

    return [...keys];
  }

  private shareAnyParentIdentity(a: Pick<StudentImportParentDraft, 'full_name' | 'email' | 'phone' | 'whatsapp_number'>, b: Pick<StudentImportParentDraft, 'full_name' | 'email' | 'phone' | 'whatsapp_number'>): boolean {
    const aKeys = new Set(this.buildParentIdentityKeys(a));
    return this.buildParentIdentityKeys(b).some((key) => aKeys.has(key));
  }

  private findBestParentMatch(parent: StudentImportParentDraft, candidates: ParentRow[]): ParentRow | null {
    let best: ParentRow | null = null;
    let bestScore = -1;

    const draftName = this.normalizeName(parent.full_name);
    const draftEmail = this.cleanEmail(parent.email);
    const draftWhatsapp = this.normalizePhone(parent.whatsapp_number);
    const draftPhone = this.normalizePhone(parent.phone);

    for (const candidate of candidates) {
      const candidateName = this.normalizeName(candidate.full_name);
      const candidateEmail = this.cleanEmail(candidate.email);
      const candidateWhatsapp = this.normalizePhone(candidate.whatsapp_number);
      const candidatePhone = this.normalizePhone(candidate.phone);

      const sameEmail = Boolean(draftEmail && candidateEmail && draftEmail === candidateEmail);
      const sameWhatsapp = Boolean(draftWhatsapp && candidateWhatsapp && draftWhatsapp === candidateWhatsapp);
      const samePhone = Boolean(draftPhone && candidatePhone && draftPhone === candidatePhone);
      const sameName = Boolean(draftName && candidateName && draftName === candidateName);
      const nameConflict = Boolean(draftName && candidateName && draftName !== candidateName);

      // Safe parent reuse rules:
      // 1) exact same email
      // 2) exact same name + same phone
      // 3) exact same name + same WhatsApp
      // 4) exact same name + same email
      // Never reuse by raw phone/WhatsApp alone because families often share them.
      const isSafeMatch = sameEmail || (sameName && samePhone) || (sameName && sameWhatsapp) || (sameName && sameEmail);
      if (!isSafeMatch) continue;
      if (nameConflict && !sameEmail) continue;

      let score = 0;
      if (sameEmail) score += 100;
      if (sameName) score += 40;
      if (sameWhatsapp) score += sameName ? 30 : 0;
      if (samePhone) score += sameName ? 20 : 0;

      if (score > bestScore) {
        best = candidate;
        bestScore = score;
      }
    }

    return bestScore > 0 ? best : null;
  }

  private buildParentUpdatePatch(existing: ParentRow, incoming: StudentImportParentDraft): ParentUpdatePatch {
    const patch: ParentUpdatePatch = {};

    if (!this.clean(existing.full_name) && incoming.full_name) patch.full_name = incoming.full_name;
    if (!this.clean(existing.email) && incoming.email) patch.email = incoming.email;
    if (!this.clean(existing.phone) && incoming.phone) patch.phone = incoming.phone;
    if (!this.clean(existing.whatsapp_number) && incoming.whatsapp_number) patch.whatsapp_number = incoming.whatsapp_number;
    if (!this.clean(existing.occupation) && incoming.occupation) patch.occupation = incoming.occupation;

    const preferredContact =
      incoming.email ? 'email' : incoming.whatsapp_number ? 'whatsapp' : incoming.phone ? 'phone' : null;

    if (preferredContact && !this.clean(existing.preferred_contact_channel)) {
      patch.preferred_contact_channel = preferredContact as ParentUpdatePatch['preferred_contact_channel'];
    }

    return patch;
  }

  private cacheParent(parentCache: Map<string, ParentRow>, keyToId: Map<string, string>, parent: ParentRow, draft?: StudentImportParentDraft): void {
    parentCache.set(parent.id, parent);

    const keys = new Set<string>([
      ...this.buildParentIdentityKeys({
        full_name: parent.full_name,
        email: parent.email,
        phone: parent.phone,
        whatsapp_number: parent.whatsapp_number,
      }),
      ...(draft ? this.buildParentIdentityKeys(draft) : []),
    ]);

    keys.forEach((key) => keyToId.set(key, parent.id));
  }

  async parseSpreadsheetFile(file: File): Promise<StudentImportRowDraft[]> {
    const text = await file.text();
    return this.parseRawText(text);
  }

  parseRawText(text: string): StudentImportRowDraft[] {
    const normalized = String(text ?? '').replace(/^\uFEFF/, '').trim();
    if (!normalized) return [];

    const delimiter = this.detectDelimiter(normalized);
    const lines = normalized.split(/\r?\n/).filter((line) => line.trim().length > 0);
    if (!lines.length) return [];

    const headers = this.splitCsvLine(lines[0], delimiter).map((item) => item.trim().toLowerCase());
    const rows: StudentImportRowDraft[] = [];

    for (let index = 1; index < lines.length; index += 1) {
      const values = this.splitCsvLine(lines[index], delimiter);
      const row = headers.reduce<Record<string, string>>((acc, header, cellIndex) => {
        acc[header] = values[cellIndex] ?? '';
        return acc;
      }, {});

      const parents: StudentImportParentDraft[] = ([1, 2] as const)
        .map((slot): StudentImportParentDraft => ({
          full_name: this.parentColumnValue(row, slot, 'full_name'),
          email: this.parentColumnValue(row, slot, 'email'),
          phone: this.parentColumnValue(row, slot, 'phone'),
          whatsapp_number: this.parentColumnValue(row, slot, 'whatsapp_number'),
          occupation: this.parentColumnValue(row, slot, 'occupation'),
          relationship_type: (this.parentColumnValue(row, slot, 'relationship_type') ?? 'parent') as ParentImportRelationship,
          send_invite: this.yes(row[`parent${slot}_send_invite`] ?? row[`${slot === 1 ? 'father' : 'mother'}_send_invite`]),
          role_label: slot === 1 ? 'father' : 'mother',
        }))
        .filter((item) => item.full_name || item.email || item.phone || item.whatsapp_number);

      rows.push({
        row_number: index + 1,
        full_name: String(row['full_name'] ?? '').trim(),
        first_name: this.clean(row['first_name']),
        last_name: this.clean(row['last_name']),
        email: this.cleanEmail(row['email']),
        phone: this.normalizePhone(row['phone']),
        whatsapp_number: this.normalizePhone(row['whatsapp_number']),
        preferred_contact_channel: (this.clean(row['preferred_contact_channel']) ?? 'email') as 'email' | 'phone' | 'whatsapp',
        sex: this.normalizeSex(row['sex']),
        date_of_birth: this.clean(row['date_of_birth']),
        place_of_birth: this.clean(row['place_of_birth']),
        education_subsystem: this.normalizeEducationSubsystem(row['education_subsystem']),
        study_level: this.normalizeStudyLevel(row['study_level']),
        admission_date: this.clean(row['admission_date']),
        is_repeater: this.yes(row['is_repeater']),
        notes: this.clean(row['notes']),
        academic_year_name: this.clean(row['academic_year_name']),
        class_name: this.clean(row['class_name']),
        enrollment_number: this.clean(row['enrollment_number']),
        enrollment_date: this.clean(row['enrollment_date']),
        enrollment_status: this.clean(row['enrollment_status']),
        send_student_invite: this.yes(row['send_student_invite']),
        parents,
      });
    }

    return rows;
  }

  async validateRows(rows: StudentImportRowDraft[], establishmentId?: string): Promise<StudentImportPreviewRow[]> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const [existingStudents, existingParents, classes, years] = await Promise.all([
      this.studentsService.list(estId),
      this.parentsService.list(estId),
      this.classesService.list(estId),
      this.academicYearService.list(estId),
    ]);

    const seenEmails = new Set<string>();
    const seenParentKeys = new Map<string, string>();
    const preview: StudentImportPreviewRow[] = [];

    for (const draft of rows) {
      const messages: string[] = [];
      let level: ImportValidationLevel = 'valid';

      if (!draft.full_name) {
        messages.push('Full name is required.');
        level = 'error';
      }

      if (draft.send_student_invite && !draft.email) {
        messages.push('Student invite requested, but student email is missing.');
        level = 'error';
      }

      if (this.clean(draft.sex) && !draft.sex) {
        messages.push('Sex value is not supported. Use male, female, or other.');
        level = 'error';
      }

      if (draft.email) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email)) {
          messages.push('Student email format is invalid.');
          level = 'error';
        }
        if (seenEmails.has(draft.email)) {
          messages.push('Student email is duplicated inside this file.');
          level = 'error';
        }
        seenEmails.add(draft.email);
        if (existingStudents.some((item) => (item.email ?? '').toLowerCase() === draft.email)) {
          messages.push('A student with the same email already exists in this establishment.');
          level = 'error';
        }
      }

      const resolvedClass = draft.class_name
        ? classes.find((item) => item.name.toLowerCase() === draft.class_name!.toLowerCase() || (item.display_name ?? '').toLowerCase() === draft.class_name!.toLowerCase())
        : null;
      const resolvedYear = draft.academic_year_name
        ? years.find((item) => item.name.toLowerCase() === draft.academic_year_name!.toLowerCase())
        : null;

      if ((draft.class_name && !resolvedClass) || (draft.academic_year_name && !resolvedYear)) {
        messages.push('Enrollment target could not be resolved with the supplied class or academic year name.');
        level = 'error';
      }
      if ((draft.class_name && !draft.academic_year_name) || (!draft.class_name && draft.academic_year_name)) {
        messages.push('Enrollment needs both class_name and academic_year_name.');
        level = 'error';
      }
      if (!draft.class_name && !draft.academic_year_name) {
        messages.push('Student can still be created without enrollment and assigned later from the detail page.');
        if (level === 'valid') level = 'warning';
      }

      const duplicateParentMatches: string[] = [];
      for (let index = 0; index < draft.parents.length; index += 1) {
        const parent = draft.parents[index];
        if (!parent.full_name) {
          messages.push(`${this.parentLabel(parent)} full name is required when parent data is provided.`);
          level = 'error';
        }
        if (parent.send_invite && !parent.email) {
          messages.push(`Parent invite requested for ${parent.full_name ?? 'a parent'}, but email is missing.`);
          level = 'error';
        }

        const match = this.findBestParentMatch(parent, existingParents);
        if (match) {
          duplicateParentMatches.push(`${match.full_name} (existing parent will be reused)`);
        }

        const keys = this.buildParentIdentityKeys(parent, { includeNameOnly: true });
        const siblingKey = keys.find((key) => seenParentKeys.has(key));
        if (siblingKey) {
          duplicateParentMatches.push(`${seenParentKeys.get(siblingKey)} (same parent reused for another child in this file)`);
        }

        keys.forEach((key) => seenParentKeys.set(key, parent.full_name ?? this.parentLabel(parent)));

        for (let compareIndex = index + 1; compareIndex < draft.parents.length; compareIndex += 1) {
          const other = draft.parents[compareIndex];
          if (this.shareAnyParentIdentity(parent, other) && this.normalizeName(parent.full_name) !== this.normalizeName(other.full_name)) {
            messages.push(`${this.parentLabel(parent)} and ${this.parentLabel(other)} share the same phone/WhatsApp/email identifiers but have different names. They will be treated as different parents unless the email is exactly the same. Check the CSV before importing.`);
            if (level === 'valid') level = 'warning';
          }
        }
      }

      if (!draft.email && !draft.phone && !draft.whatsapp_number) {
        messages.push('Student has no direct contact. This is allowed, but student self-service invite cannot be sent.');
        if (level === 'valid') level = 'warning';
      }

      preview.push({
        draft,
        level,
        messages,
        resolved_class_id: resolvedClass?.id ?? null,
        resolved_academic_year_id: resolvedYear?.id ?? null,
        duplicate_parent_matches: [...new Set(duplicateParentMatches)],
      });
    }

    return preview;
  }

  async createSingle(payload: SingleStudentOnboardingInput, establishmentId?: string): Promise<{ student: StudentRow; inviteSent: boolean; queuedEmails: number; deliveryGapMs: number; inviteDeliverySummary: SingleStudentInviteDeliverySummary }> {
    const estId = this.resolveEstablishmentId(establishmentId ?? payload.student.establishment_id);
    const parentCache = new Map<string, ParentRow>();
    const parentKeyToId = new Map<string, string>();
    const queueJobs: Array<{ inviteId: number; kind: 'student' | 'parent' | 'generic'; classId?: string | null }> = [];
    const student = await this.studentsService.create({ ...payload.student, establishment_id: estId, matricule: null });

    if (payload.enrollment?.class_id && payload.enrollment?.academic_year_id) {
      await this.createEnrollment(student.id, payload.enrollment, estId);
    }

    for (const parent of payload.parents ?? []) {
      const parentRow = await this.resolveOrCreateParent(parent, estId, parentCache, parentKeyToId);
      await this.linkParentToStudent(parentRow.id, student.id, parent.relationship_type, estId);
      if (parent.send_invite && parentRow.email) {
        const parentInvite = await this.createParentInvite(parentRow.id, student.id, estId);
        if (parentInvite?.id != null) {
          queueJobs.push({ inviteId: Number(parentInvite.id), kind: 'parent', classId: payload.enrollment?.class_id ?? null });
        }
      }
    }

    if (payload.send_student_invite && student.email) {
      const invite = await this.createStudentInvite(student.id, estId);
      if (invite?.id != null) {
        queueJobs.push({ inviteId: Number(invite.id), kind: 'student', classId: payload.enrollment?.class_id ?? null });
      }
    }

    let inviteSent = false;
    let inviteDeliverySummary: SingleStudentInviteDeliverySummary = {
      totalRequested: queueJobs.length,
      totalSentNow: 0,
      totalQueued: queueJobs.length,
      studentRequested: queueJobs.filter((job) => job.kind === 'student').length,
      studentSentNow: 0,
      studentQueued: queueJobs.filter((job) => job.kind === 'student').length,
      parentRequested: queueJobs.filter((job) => job.kind === 'parent').length,
      parentSentNow: 0,
      parentQueued: queueJobs.filter((job) => job.kind === 'parent').length,
    };

    if (queueJobs.length) {
      const queueResult = await this.queueInviteEmails(queueJobs);
      const studentJobs = queueJobs.filter((job) => job.kind === 'student');
      const parentJobs = queueJobs.filter((job) => job.kind === 'parent');

      const studentSentNow = studentJobs.filter((job) => queueResult.sentInviteIds.has(job.inviteId)).length;
      const parentSentNow = parentJobs.filter((job) => queueResult.sentInviteIds.has(job.inviteId)).length;

      const studentQueued = studentJobs.filter((job) => !queueResult.sentInviteIds.has(job.inviteId) && !queueResult.deadLetterInviteIds.has(job.inviteId)).length;
      const parentQueued = parentJobs.filter((job) => !queueResult.sentInviteIds.has(job.inviteId) && !queueResult.deadLetterInviteIds.has(job.inviteId)).length;

      inviteSent = queueResult.sentInviteIds.size > 0;
      inviteDeliverySummary = {
        totalRequested: queueJobs.length,
        totalSentNow: queueResult.sentInviteIds.size,
        totalQueued: studentQueued + parentQueued,
        studentRequested: studentJobs.length,
        studentSentNow,
        studentQueued,
        parentRequested: parentJobs.length,
        parentSentNow,
        parentQueued,
      };
    }

    return {
      student,
      inviteSent,
      queuedEmails: inviteDeliverySummary.totalQueued,
      deliveryGapMs: this.queueDeliveryGapMs,
      inviteDeliverySummary,
    };
  }

  async executeImport(previewRows: StudentImportPreviewRow[], establishmentId?: string): Promise<StudentImportExecution> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const rows: StudentImportExecutionRow[] = [];
    let created_count = 0;
    let enrollment_count = 0;
    let linked_parent_count = 0;
    let invite_sent_count = 0;
    let failed_count = 0;
    let skipped_count = 0;

    const parentCache = new Map<string, ParentRow>();
    const parentKeyToId = new Map<string, string>();
    const pendingParentInviteDispatches: Array<{ inviteId: number; rowIndex: number; label: string }> = [];
    const pendingStudentInviteDispatches: Array<{ inviteId: number; rowIndex: number }> = [];

    for (const preview of previewRows) {
      if (preview.level === 'error') {
        skipped_count += 1;
        rows.push({
          row_number: preview.draft.row_number,
          student_name: preview.draft.full_name || 'Unnamed student',
          student_id: null,
          created: false,
          enrollment_created: false,
          linked_parent_count: 0,
          invite_created: false,
          invite_sent: false,
          status: 'skipped',
          messages: [...preview.messages],
        });
        continue;
      }

      let studentId: string | null = null;
      let created = false;
      let enrollmentCreated = false;
      let linkedParents = 0;
      let inviteCreated = false;
      const messages = [...preview.messages];

      try {
        const student = await this.studentsService.create({
          establishment_id: estId,
          full_name: preview.draft.full_name,
          first_name: preview.draft.first_name,
          last_name: preview.draft.last_name,
          email: preview.draft.email,
          phone: preview.draft.phone,
          whatsapp_number: preview.draft.whatsapp_number,
          preferred_contact_channel: this.derivePreferredContactChannel(
            preview.draft.preferred_contact_channel,
            {
              email: preview.draft.email,
              whatsapp_number: preview.draft.whatsapp_number,
              phone: preview.draft.phone,
            },
            'email',
          ),
          sex: preview.draft.sex,
          date_of_birth: preview.draft.date_of_birth,
          place_of_birth: preview.draft.place_of_birth,
          education_subsystem: preview.draft.education_subsystem as any,
          study_level: preview.draft.study_level as any,
          admission_date: preview.draft.admission_date,
          is_repeater: preview.draft.is_repeater,
          notes: preview.draft.notes,
          matricule: null,
        });
        studentId = student.id;
        created = true;
        created_count += 1;

        if (preview.resolved_class_id && preview.resolved_academic_year_id) {
          await this.createEnrollment(student.id, {
            academic_year_id: preview.resolved_academic_year_id,
            class_id: preview.resolved_class_id,
            enrollment_number: preview.draft.enrollment_number,
            enrollment_date: preview.draft.enrollment_date,
            status: preview.draft.enrollment_status,
          }, estId);
          enrollmentCreated = true;
          enrollment_count += 1;
        }

        for (const parentDraft of preview.draft.parents) {
          const parent = await this.resolveOrCreateParent(parentDraft, estId, parentCache, parentKeyToId);
          await this.linkParentToStudent(parent.id, student.id, parentDraft.relationship_type, estId);
          linkedParents += 1;
          linked_parent_count += 1;

          if (parentDraft.send_invite && parent.email) {
            const parentInvite = await this.createParentInvite(parent.id, student.id, estId);
            if (parentInvite?.id != null) {
              pendingParentInviteDispatches.push({
                inviteId: Number(parentInvite.id),
                rowIndex: rows.length,
                label: `${this.parentLabel(parentDraft)} invite`,
              });
            }
          }
        }

        if (preview.draft.send_student_invite && student.email) {
          const invite = await this.createStudentInvite(student.id, estId);
          if (invite?.id != null) {
            inviteCreated = true;
            pendingStudentInviteDispatches.push({
              inviteId: Number(invite.id),
              rowIndex: rows.length,
            });
          }
        }

        rows.push({
          row_number: preview.draft.row_number,
          student_name: student.full_name,
          student_id: student.id,
          created,
          enrollment_created: enrollmentCreated,
          linked_parent_count: linkedParents,
          invite_created: inviteCreated,
          invite_sent: false,
          status: messages.length ? 'partial' : 'success',
          messages,
        });
      } catch (error: any) {
        failed_count += 1;
        rows.push({
          row_number: preview.draft.row_number,
          student_name: preview.draft.full_name || 'Unnamed student',
          student_id: studentId,
          created,
          enrollment_created: enrollmentCreated,
          linked_parent_count: linkedParents,
          invite_created: inviteCreated,
          invite_sent: false,
          status: 'failed',
          messages: [...messages, error?.message ?? 'Import failed for this row.'],
        });
      }
    }

    const queueJobs = [
      ...pendingStudentInviteDispatches.map((entry) => ({
        inviteId: entry.inviteId,
        kind: 'student' as const,
        classId: previewRows[entry.rowIndex]?.resolved_class_id ?? null,
      })),
      ...pendingParentInviteDispatches.map((entry) => ({
        inviteId: entry.inviteId,
        kind: 'parent' as const,
        classId: previewRows[entry.rowIndex]?.resolved_class_id ?? null,
      })),
    ];

    let sentInviteIds = new Set<number>();
    let queuedInviteIds = new Set<number>();
    let failedInviteIds = new Set<number>();
    let deadLetterInviteIds = new Set<number>();
    if (queueJobs.length) {
      const queueResult = await this.queueInviteEmails(queueJobs);
      sentInviteIds = queueResult.sentInviteIds;
      queuedInviteIds = queueResult.queuedInviteIds;
      failedInviteIds = queueResult.failedInviteIds;
      deadLetterInviteIds = queueResult.deadLetterInviteIds;
    }

    for (const dispatch of pendingStudentInviteDispatches) {
      const row = rows[dispatch.rowIndex];
      if (!row) continue;

      if (sentInviteIds.has(dispatch.inviteId)) {
        row.invite_sent = true;
        invite_sent_count += 1;
      } else if (deadLetterInviteIds.has(dispatch.inviteId)) {
        row.messages = [...row.messages, 'Student invite email failed permanently and needs admin attention.'];
        if (row.status === 'success') row.status = 'partial';
      } else if (failedInviteIds.has(dispatch.inviteId) || queuedInviteIds.has(dispatch.inviteId)) {
        row.messages = [...row.messages, `Student invite email queued for retry. Delivery gap: ${Math.round(this.queueDeliveryGapMs / 1000)} seconds.`];
        if (row.status === 'success') row.status = 'partial';
      } else {
        row.messages = [...row.messages, `Student invite email queued. Delivery gap: ${Math.round(this.queueDeliveryGapMs / 1000)} seconds.`];
        if (row.status === 'success') row.status = 'partial';
      }
    }

    for (const dispatch of pendingParentInviteDispatches) {
      const row = rows[dispatch.rowIndex];
      if (!row) continue;

      if (!sentInviteIds.has(dispatch.inviteId)) {
        if (deadLetterInviteIds.has(dispatch.inviteId)) {
          row.messages = [...row.messages, `${dispatch.label} failed permanently and needs admin attention.`];
        } else if (failedInviteIds.has(dispatch.inviteId) || queuedInviteIds.has(dispatch.inviteId)) {
          row.messages = [...row.messages, `${dispatch.label} queued for retry. Delivery gap: ${Math.round(this.queueDeliveryGapMs / 1000)} seconds.`];
        } else {
          row.messages = [...row.messages, `${dispatch.label} queued. Delivery gap: ${Math.round(this.queueDeliveryGapMs / 1000)} seconds.`];
        }
        if (row.status === 'success') row.status = 'partial';
      }
    }

    return { rows, created_count, enrollment_count, linked_parent_count, invite_sent_count, failed_count, skipped_count };
  }

  private async createEnrollment(
    studentId: string,
    payload: { academic_year_id: string; class_id: string; enrollment_number?: string | null; enrollment_date?: string | null; status?: string | null },
    establishmentId: string,
  ): Promise<void> {
    const { error } = await this.client.from('student_enrollments').insert({
      establishment_id: establishmentId,
      academic_year_id: payload.academic_year_id,
      class_id: payload.class_id,
      student_record_id: studentId,
      enrollment_number: payload.enrollment_number ?? null,
      enrollment_date: payload.enrollment_date ?? new Date().toISOString().slice(0, 10),
      status: payload.status ?? 'active',
    });
    if (error) throw error;
  }

  private async resolveOrCreateParent(
    parent: StudentImportParentDraft,
    establishmentId: string,
    parentCache: Map<string, ParentRow>,
    parentKeyToId: Map<string, string>,
  ): Promise<ParentRow> {
    const cachedId = this.buildParentIdentityKeys(parent).map((key) => parentKeyToId.get(key)).find(Boolean);
    if (cachedId && parentCache.has(cachedId)) {
      const cachedParent = parentCache.get(cachedId)!;
      const patch = this.buildParentUpdatePatch(cachedParent, parent);
      if (Object.keys(patch).length) {
        const updated = await this.parentsService.update(cachedParent.id, patch, establishmentId);
        this.cacheParent(parentCache, parentKeyToId, updated, parent);
        return updated;
      }
      return cachedParent;
    }

    const existing = await this.findExistingParent(parent, establishmentId);
    if (existing) {
      const patch = this.buildParentUpdatePatch(existing, parent);
      const resolved = Object.keys(patch).length ? await this.parentsService.update(existing.id, patch, establishmentId) : existing;
      this.cacheParent(parentCache, parentKeyToId, resolved, parent);
      return resolved;
    }

    const created = await this.parentsService.create({
      establishment_id: establishmentId,
      full_name: parent.full_name ?? 'Unnamed parent',
      email: parent.email,
      phone: parent.phone,
      whatsapp_number: parent.whatsapp_number,
      occupation: parent.occupation,
      preferred_contact_channel: this.derivePreferredContactChannel(
        parent.email ? 'email' : parent.whatsapp_number ? 'whatsapp' : parent.phone ? 'phone' : 'manual_code',
        {
          email: parent.email,
          whatsapp_number: parent.whatsapp_number,
          phone: parent.phone,
        },
        'manual_code',
      ),
    } as ParentCreateInput);

    this.cacheParent(parentCache, parentKeyToId, created, parent);
    return created;
  }

  private async findExistingParent(parent: StudentImportParentDraft, establishmentId: string): Promise<ParentRow | null> {
    const filters = [
      parent.email ? `email.eq.${parent.email}` : null,
      // We still search by phone / WhatsApp / name to gather candidates,
      // but the final reuse decision is made by findBestParentMatch().
      parent.whatsapp_number ? `whatsapp_number.eq.${parent.whatsapp_number}` : null,
      parent.phone ? `phone.eq.${parent.phone}` : null,
      parent.full_name ? `full_name.eq.${parent.full_name}` : null,
    ].filter(Boolean) as string[];

    if (!filters.length) return null;

    const query = this.client
      .from('parent_records')
      .select('*')
      .eq('establishment_id', establishmentId)
      .or(filters.join(','));

    const { data, error } = await query;
    if (error) throw error;

    return this.findBestParentMatch(parent, (data ?? []) as ParentRow[]);
  }

  private async linkParentToStudent(parentId: string, studentId: string, relationshipType: ParentImportRelationship, establishmentId: string): Promise<void> {
    const { data, error } = await this.client
      .from('parent_student_links')
      .select('id')
      .eq('establishment_id', establishmentId)
      .eq('parent_record_id', parentId)
      .eq('student_record_id', studentId)
      .maybeSingle();
    if (error) throw error;
    if (data?.id) return;

    const insertResult = await this.client.from('parent_student_links').insert({
      establishment_id: establishmentId,
      parent_record_id: parentId,
      student_record_id: studentId,
      relationship_type: relationshipType,
    });
    if (insertResult.error) throw insertResult.error;
  }

  private async createStudentInvite(studentRecordId: string, establishmentId: string): Promise<any> {
    const { data, error } = await this.client.rpc('rpc_create_student_invite', {
      p_establishment_id: establishmentId,
      p_student_record_id: studentRecordId,
      p_delivery_channel: 'email',
      p_expires_at: null,
    });
    if (error) throw error;
    return data;
  }

  private async createParentInvite(parentRecordId: string, studentRecordId: string, establishmentId: string): Promise<any> {
    const { data, error } = await this.client.rpc('rpc_create_parent_invite', {
      p_establishment_id: establishmentId,
      p_parent_record_id: parentRecordId,
      p_student_record_id: studentRecordId,
      p_delivery_channel: 'email',
      p_expires_at: null,
    });
    if (error) throw error;
    return data;
  }

  private async sendStudentInviteEmail(inviteId: number): Promise<void> {
    const { data, error } = await this.client.functions.invoke('send-student-invite-email', {
      body: { invite_id: inviteId },
    });

    if (error) {
      console.error('[Student Invite] Edge function error:', error);
      throw new Error('Failed to call student invite email service.');
    }

    if (!data) {
      throw new Error('No response from student invite email service.');
    }

    if (data.ok !== true) {
      throw new Error(data.error ?? 'Student invite failed.');
    }

    if (data.delivered !== true) {
      throw new Error('Email was not delivered by provider.');
    }

    // Optional debug (very useful)
    console.log('[Student Invite] Email sent successfully:', {
      inviteId,
      resendId: data.resend_id,
      to: data.to,
    });
  }

  private async sendInviteEmail(inviteId: number): Promise<void> {
    const { data, error } = await this.client.functions.invoke('send-invite-email', {
      body: { invite_id: inviteId },
    });

    if (error) {
      console.error('[Generic Invite] Edge function error:', error);
      throw new Error('Failed to call invite email service.');
    }

    if (!data) {
      throw new Error('No response from invite email service.');
    }

    if (data.ok !== true) {
      throw new Error(data.error ?? 'Invite email failed.');
    }

    if (data.delivered !== true) {
      throw new Error(data.error ?? data.message ?? 'Email was not delivered by provider.');
    }
  }


  
private async queueInviteEmails(
  jobs: Array<{ inviteId: number; kind: 'student' | 'parent' | 'generic'; classId?: string | null }>,
): Promise<QueueInviteEmailsResult> {
  const uniqueJobs = [...new Map(
    jobs
      .filter((job) => Number.isFinite(Number(job.inviteId)) && Number(job.inviteId) > 0)
      .map((job) => [
        `${job.kind}:${Number(job.inviteId)}`,
        {
          invite_id: Number(job.inviteId),
          kind: job.kind,
          payload: {
            class_id: job.classId ?? null,
            source: 'student-onboarding',
          },
        },
      ]),
  ).values()];

  if (!uniqueJobs.length) {
    return {
      inviteIds: [],
      sentInviteIds: new Set<number>(),
      queuedInviteIds: new Set<number>(),
      deadLetterInviteIds: new Set<number>(),
      failedInviteIds: new Set<number>(),
      processorTriggered: false,
      processorMessage: null,
      gapMs: this.queueDeliveryGapMs,
    };
  }

  const { data, error } = await this.client.functions.invoke('queue-invite-email-jobs', {
    body: { jobs: uniqueJobs },
  });

  if (error) {
    console.error('[Invite Queue] Edge function error:', error);
    throw new Error('Failed to queue invite emails.');
  }

  if (!data || data.ok !== true) {
    throw new Error(data?.error ?? 'Failed to queue invite emails.');
  }

  const inviteIds = Array.isArray(data.invite_ids)
    ? data.invite_ids.map((value: any) => Number(value)).filter((value: number) => Number.isFinite(value) && value > 0)
    : uniqueJobs.map((job: any) => Number(job.invite_id)).filter((value: number) => Number.isFinite(value) && value > 0);

  const toSet = (values: any): Set<number> => new Set(
    Array.isArray(values)
      ? values.map((value: any) => Number(value)).filter((value: number) => Number.isFinite(value) && value > 0)
      : [],
  );

  const sentInviteIds = toSet(data.immediate_processing?.sent_invite_ids);
  const queuedInviteIds = toSet(data.immediate_processing?.queued_invite_ids);
  const deadLetterInviteIds = toSet(data.immediate_processing?.dead_letter_invite_ids);
  const failedInviteIds = toSet(data.immediate_processing?.failed_invite_ids);

  const result: QueueInviteEmailsResult = {
    inviteIds,
    sentInviteIds,
    queuedInviteIds,
    deadLetterInviteIds,
    failedInviteIds,
    processorTriggered: data.processor_triggered === true,
    processorMessage: data.processor_message ? String(data.processor_message) : null,
    gapMs: Number(data.gap_ms ?? this.queueDeliveryGapMs),
  };

  const unresolvedInviteIds = inviteIds.filter((inviteId: number) => !result.sentInviteIds.has(inviteId) && !result.deadLetterInviteIds.has(inviteId));
  if (!unresolvedInviteIds.length) {
    return result;
  }

  try {
    const directResult = await this.processQueuedInviteEmailsDirectly(uniqueJobs, unresolvedInviteIds);
    directResult.sentInviteIds.forEach((inviteId: number) => {
      result.sentInviteIds.add(inviteId);
      result.queuedInviteIds.delete(inviteId);
      result.failedInviteIds.delete(inviteId);
      result.deadLetterInviteIds.delete(inviteId);
    });
    directResult.deadLetterInviteIds.forEach((inviteId: number) => {
      result.deadLetterInviteIds.add(inviteId);
      result.sentInviteIds.delete(inviteId);
      result.queuedInviteIds.delete(inviteId);
      result.failedInviteIds.delete(inviteId);
    });
    directResult.failedInviteIds.forEach((inviteId: number) => {
      if (!result.sentInviteIds.has(inviteId) && !result.deadLetterInviteIds.has(inviteId)) {
        result.failedInviteIds.add(inviteId);
        result.queuedInviteIds.add(inviteId);
      }
    });
    directResult.queuedInviteIds.forEach((inviteId: number) => {
      if (!result.sentInviteIds.has(inviteId) && !result.deadLetterInviteIds.has(inviteId)) {
        result.queuedInviteIds.add(inviteId);
      }
    });

    result.processorTriggered = result.processorTriggered || directResult.processorTriggered;
    if (directResult.processorMessage) {
      result.processorMessage = directResult.processorMessage;
    }
    result.gapMs = directResult.gapMs || result.gapMs;
  } catch (processingError: any) {
    console.warn('[Invite Queue] Direct processing fallback failed:', processingError);
    if (!result.processorMessage) {
      result.processorMessage = processingError?.message ?? 'Direct invite processing failed after queueing.';
    }
    unresolvedInviteIds.forEach((inviteId: number) => {
      if (!result.sentInviteIds.has(inviteId) && !result.deadLetterInviteIds.has(inviteId)) {
        result.queuedInviteIds.add(inviteId);
      }
    });
  }

  return result;
}

private async processQueuedInviteEmailsDirectly(
  jobs: Array<{ invite_id: number; kind: 'student' | 'parent' | 'generic'; payload?: { class_id?: string | null; source?: string } }>,
  inviteIds?: number[],
): Promise<QueueInviteEmailsResult> {
  const targetInviteIds = [...new Set(
    (inviteIds?.length ? inviteIds : jobs.map((job) => Number(job.invite_id)))
      .map((value: number) => Number(value))
      .filter((value: number) => Number.isFinite(value) && value > 0),
  )];

  const sentInviteIds = new Set<number>();
  const queuedInviteIds = new Set<number>();
  const deadLetterInviteIds = new Set<number>();
  const failedInviteIds = new Set<number>();

  if (!targetInviteIds.length) {
    return {
      inviteIds: [],
      sentInviteIds,
      queuedInviteIds,
      deadLetterInviteIds,
      failedInviteIds,
      processorTriggered: false,
      processorMessage: null,
      gapMs: this.queueDeliveryGapMs,
    };
  }

  const chunkSize = 12;
  let processorMessage: string | null = null;

  for (let index = 0; index < targetInviteIds.length; index += chunkSize) {
    const batchInviteIds = targetInviteIds.slice(index, index + chunkSize);
    const batchJobs = jobs.filter((job) => batchInviteIds.includes(Number(job.invite_id)));
    const batchClassIds = [...new Set(batchJobs.map((job) => job.payload?.class_id ?? null).filter((value: string | null | undefined): value is string => !!value))];

    const { data, error } = await this.client.functions.invoke('admin-process-invite-email-jobs-safe', {
      body: {
        invite_ids: batchInviteIds,
        class_id: batchClassIds.length === 1 ? batchClassIds[0] : null,
        statuses: ['queued', 'failed', 'dead_letter', 'processing'],
        limit: batchInviteIds.length,
        gap_ms: this.queueDeliveryGapMs,
      },
    });

    if (error) {
      console.error('[Invite Queue] Direct processor edge function error:', error);
      throw new Error('Failed to process queued invite emails directly.');
    }

    if (!data || data.ok !== true) {
      throw new Error(data?.error ?? 'Failed to process queued invite emails directly.');
    }

    const toIds = (values: any): number[] => Array.isArray(values)
      ? values.map((value: any) => Number(value)).filter((value: number) => Number.isFinite(value) && value > 0)
      : [];

    toIds(data.sent_invite_ids).forEach((inviteId: number) => sentInviteIds.add(inviteId));
    toIds(data.dead_letter_invite_ids).forEach((inviteId: number) => deadLetterInviteIds.add(inviteId));
    toIds(data.failed_invite_ids).forEach((inviteId: number) => failedInviteIds.add(inviteId));
    toIds(data.queued_invite_ids).forEach((inviteId: number) => queuedInviteIds.add(inviteId));

    processorMessage = data.message ? String(data.message) : processorMessage;
  }

  targetInviteIds.forEach((inviteId: number) => {
    if (!sentInviteIds.has(inviteId) && !deadLetterInviteIds.has(inviteId) && !failedInviteIds.has(inviteId)) {
      queuedInviteIds.add(inviteId);
    }
  });

  return {
    inviteIds: targetInviteIds,
    sentInviteIds,
    queuedInviteIds,
    deadLetterInviteIds,
    failedInviteIds,
    processorTriggered: true,
    processorMessage,
    gapMs: this.queueDeliveryGapMs,
  };
}

private isQuotaLikeError(message: string | null | undefined): boolean {
  const value = String(message ?? '').toLowerCase();
  return ['too many requests', 'daily email sending quota', 'quota', 'rate limit', '429', 'limit reached', 'exceeded'].some((pattern) => value.includes(pattern));
}

private countExpectedInviteEmails(previewRows: StudentImportPreviewRow[]): { total: number; students: number; parents: number } {
  let students = 0;
  let parents = 0;

  for (const preview of previewRows) {
    if (preview.level === 'error') continue;
    if (preview.draft.send_student_invite && preview.draft.email) students += 1;
    for (const parent of preview.draft.parents ?? []) {
      if (parent.send_invite && parent.email) parents += 1;
    }
  }

  return { total: students + parents, students, parents };
}

async assessInviteQuotaRisk(params: { studentEmailCount?: number; parentEmailCount?: number; establishmentId?: string; classId?: string | null }): Promise<InviteQuotaAssessment> {
  const students = Math.max(0, Number(params.studentEmailCount) || 0);
  const parents = Math.max(0, Number(params.parentEmailCount) || 0);
  const total = students + parents;
  if (!total) {
    return {
      quotaLikelyReached: false,
      estimatedEmailCount: 0,
      estimatedStudentInviteCount: 0,
      estimatedParentInviteCount: 0,
      blockingNextAttemptAt: null,
      interpretation: null,
      queuedCount: 0,
      processingCount: 0,
      sentCount: 0,
      failedCount: 0,
      deadLetterCount: 0,
      retryAvailableNow: true,
      availabilityText: null,
    };
  }

  const status = await this.getInviteQueueStatus(params.establishmentId, params.classId ?? null);
  const now = Date.now();
  const quotaBlockedRows = status.recipientStatuses.filter((item) => this.isQuotaLikeError(item.lastError));
  const futureQuotaRows = quotaBlockedRows.filter((item) => {
    if (!item.nextAttemptAt) return false;
    const nextAt = new Date(item.nextAttemptAt).getTime();
    return Number.isFinite(nextAt) && nextAt > now;
  });
  const blockingRow = futureQuotaRows.sort((a, b) => new Date(a.nextAttemptAt || 0).getTime() - new Date(b.nextAttemptAt || 0).getTime())[0] ?? null;

  const availabilityText = blockingRow?.nextAttemptAt
    ? `Automatic email sending should become available after ${blockingRow.nextAttemptAt}.`
    : quotaBlockedRows.length
      ? 'Automatic email sending should become available once the provider quota resets.'
      : 'Automatic email sending is currently available.';

  let interpretation: string | null = null;
  if (blockingRow?.nextAttemptAt) {
    interpretation = `The email provider quota appears to be reached. New students and parents can still be created now, but their invite emails will stay pending until after ${blockingRow.nextAttemptAt}.`;
  } else if (quotaBlockedRows.length) {
    interpretation = 'The email provider quota appears to be reached. New students and parents can still be created now, but invite emails may remain pending until the provider quota resets.';
  }

  return {
    quotaLikelyReached: quotaBlockedRows.length > 0,
    estimatedEmailCount: total,
    estimatedStudentInviteCount: students,
    estimatedParentInviteCount: parents,
    blockingNextAttemptAt: blockingRow?.nextAttemptAt ?? null,
    interpretation,
    queuedCount: status.counts.queued,
    processingCount: status.counts.processing,
    sentCount: status.counts.sent,
    failedCount: status.counts.failed,
    deadLetterCount: status.counts.dead_letter,
    retryAvailableNow: !blockingRow,
    availabilityText,
  };
}

async assessBulkImportQuotaRisk(previewRows: StudentImportPreviewRow[], establishmentId?: string, classId?: string | null): Promise<InviteQuotaAssessment> {
  const expected = this.countExpectedInviteEmails(previewRows);
  return this.assessInviteQuotaRisk({
    studentEmailCount: expected.students,
    parentEmailCount: expected.parents,
    establishmentId,
    classId: classId ?? null,
  });
}

async getInviteQueueStatus(establishmentId?: string, classId?: string | null): Promise<InviteQueueStatus> {
  const estId = this.resolveEstablishmentId(establishmentId);
  const { data, error } = await this.client.functions.invoke('get-invite-email-queue-status', {
    body: {
      establishment_id: estId,
      class_id: classId ?? null,
      gap_ms: this.queueDeliveryGapMs,
      recommended_batch_limit: this.queueProcessLimitBulk,
    },
  });

  if (error) {
    console.error('[Invite Queue Status] Edge function error:', error);
    throw new Error('Failed to load invite delivery status.');
  }

  if (!data || data.ok !== true) {
    throw new Error(data?.error ?? 'Failed to load invite delivery status.');
  }

  return {
    establishmentId: String(data.establishment_id ?? estId),
    classId: (data.class_id ?? classId ?? null) as string | null,
    counts: {
      queued: Number(data.counts?.queued ?? 0),
      processing: Number(data.counts?.processing ?? 0),
      sent: Number(data.counts?.sent ?? 0),
      failed: Number(data.counts?.failed ?? 0),
      dead_letter: Number(data.counts?.dead_letter ?? 0),
      total: Number(data.counts?.total ?? 0),
    },
    recentFailures: Array.isArray(data.recent_failures)
      ? data.recent_failures.map((item: any) => ({
          inviteId: Number(item.invite_id ?? 0),
          deliveryKind: (item.delivery_kind ?? 'generic') as 'student' | 'generic' | 'parent',
          status: String(item.status ?? 'failed'),
          attemptCount: Number(item.attempt_count ?? 0),
          maxAttempts: Number(item.max_attempts ?? 0),
          recipientEmail: item.recipient_email ? String(item.recipient_email) : null,
          recipientName: item.recipient_name ? String(item.recipient_name) : null,
          recipientPhone: item.recipient_phone ? String(item.recipient_phone) : null,
          recipientWhatsappNumber: item.recipient_whatsapp_number ? String(item.recipient_whatsapp_number) : null,
          inviteCode: item.invite_code ? String(item.invite_code) : null,
          claimLink: item.claim_link ? String(item.claim_link) : null,
          whatsappLink: item.whatsapp_link ? String(item.whatsapp_link) : null,
          whatsappMessage: item.whatsapp_message ? String(item.whatsapp_message) : null,
          suggestedChannel: (item.suggested_channel ?? 'email') as 'email' | 'whatsapp' | 'manual',
          lastError: item.last_error ? String(item.last_error) : null,
          nextAttemptAt: item.next_attempt_at ? String(item.next_attempt_at) : null,
          updatedAt: item.updated_at ? String(item.updated_at) : null,
        }))
      : [],
    recipientStatuses: Array.isArray(data.recipient_statuses)
      ? data.recipient_statuses.map((item: any) => ({
          inviteId: Number(item.invite_id ?? 0),
          deliveryKind: (item.delivery_kind ?? 'generic') as 'student' | 'generic' | 'parent',
          status: (item.status ?? 'queued') as 'queued' | 'processing' | 'sent' | 'failed' | 'dead_letter',
          attemptCount: Number(item.attempt_count ?? 0),
          maxAttempts: Number(item.max_attempts ?? 0),
          recipientEmail: item.recipient_email ? String(item.recipient_email) : null,
          recipientName: item.recipient_name ? String(item.recipient_name) : null,
          recipientPhone: item.recipient_phone ? String(item.recipient_phone) : null,
          recipientWhatsappNumber: item.recipient_whatsapp_number ? String(item.recipient_whatsapp_number) : null,
          inviteCode: item.invite_code ? String(item.invite_code) : null,
          claimLink: item.claim_link ? String(item.claim_link) : null,
          whatsappLink: item.whatsapp_link ? String(item.whatsapp_link) : null,
          whatsappMessage: item.whatsapp_message ? String(item.whatsapp_message) : null,
          suggestedChannel: (item.suggested_channel ?? 'email') as 'email' | 'whatsapp' | 'manual',
          lastError: item.last_error ? String(item.last_error) : null,
          nextAttemptAt: item.next_attempt_at ? String(item.next_attempt_at) : null,
          deliveredAt: item.delivered_at ? String(item.delivered_at) : null,
          updatedAt: item.updated_at ? String(item.updated_at) : null,
          canRetry: item.can_retry === true,
        }))
      : [],
    interpretation: data.interpretation ? String(data.interpretation) : null,
    processingConfig: {
      gapMs: Number(data.processing_config?.gap_ms ?? this.queueDeliveryGapMs),
      timeBetweenTwoDeliveriesSeconds: Number(data.processing_config?.time_between_two_deliveries_seconds ?? Math.round(this.queueDeliveryGapMs / 1000)),
      recommendedBatchLimit: Number(data.processing_config?.recommended_batch_limit ?? this.queueProcessLimitBulk),
      recommendedSchedulerFrequencyMinutes: Number(data.processing_config?.recommended_scheduler_frequency_minutes ?? 1),
    },
  };
}


private isRetriableInviteStatus(status: InviteRecipientStatus['status']): status is 'queued' | 'failed' | 'dead_letter' | 'processing' {
  return status === 'queued' || status === 'failed' || status === 'dead_letter' || status === 'processing';
}

async safeRetryInviteEmails(params: { establishmentId?: string; classId?: string | null; inviteIds?: number[]; statuses?: Array<'queued' | 'failed' | 'dead_letter' | 'processing'>; batchSize?: number; rounds?: number }): Promise<{ retriedInviteIds: number[]; queuedCount: number; processed: number; remainingQueued: number; stoppedDueToQuota: boolean }> {
  const estId = this.resolveEstablishmentId(params.establishmentId);
  const classId = params.classId ?? null;
  const requestedStatuses: Array<'queued' | 'failed' | 'dead_letter' | 'processing'> = params.statuses?.length
    ? [...new Set(params.statuses)]
    : ['queued', 'failed', 'dead_letter'];
  const batchSize = Math.min(Math.max(Number(params.batchSize) || 12, 1), 50);
  const rounds = Math.min(Math.max(Number(params.rounds) || 1, 1), 10);
  const statusSet = new Set<'queued' | 'failed' | 'dead_letter' | 'processing'>(requestedStatuses);

  const retriedInviteIds = new Set<number>();
  let processed = 0;
  let queuedCount = 0;
  let remainingQueued = 0;
  let stoppedDueToQuota = false;

  for (let round = 0; round < rounds; round += 1) {
    const currentStatus = await this.getInviteQueueStatus(estId, classId);
    const candidates = currentStatus.recipientStatuses
      .filter((item) => this.isRetriableInviteStatus(item.status) && statusSet.has(item.status))
      .filter((item) => !params.inviteIds?.length || params.inviteIds.includes(item.inviteId))
      .map((item) => item.inviteId)
      .filter((value, index, array) => array.indexOf(value) === index)
      .slice(0, batchSize);

    remainingQueued = currentStatus.recipientStatuses
      .filter((item) => this.isRetriableInviteStatus(item.status) && statusSet.has(item.status))
      .filter((item) => !params.inviteIds?.length || params.inviteIds.includes(item.inviteId))
      .map((item) => item.inviteId)
      .filter((value, index, array) => array.indexOf(value) === index).length;

    if (!candidates.length) {
      queuedCount = 0;
      break;
    }

    const { data, error } = await this.client.functions.invoke('admin-process-invite-email-jobs-safe', {
      body: {
        establishment_id: estId,
        class_id: classId,
        invite_ids: candidates,
        statuses: requestedStatuses,
        limit: candidates.length,
        gap_ms: 6000,
      },
    });

    if (error) {
      console.error('[Invite Safe Retry] Edge function error:', error);
      throw new Error('Failed to safely process invite emails.');
    }

    if (!data || data.ok !== true) {
      throw new Error(data?.error ?? 'Failed to safely process invite emails.');
    }

    const processedInviteIds = Array.isArray(data.retried_invite_ids)
      ? data.retried_invite_ids.map((value: any) => Number(value)).filter((value: number) => Number.isFinite(value) && value > 0)
      : candidates;

    processedInviteIds.forEach((inviteId: number) => retriedInviteIds.add(inviteId));
    processed += Number(data.processed ?? processedInviteIds.length);
    queuedCount = Number(data.queued_count ?? 0);
    stoppedDueToQuota = data.stopped_due_to_quota === true;

    const refreshed = await this.getInviteQueueStatus(estId, classId);
    remainingQueued = refreshed.recipientStatuses
      .filter((item) => this.isRetriableInviteStatus(item.status) && statusSet.has(item.status))
      .filter((item) => !params.inviteIds?.length || params.inviteIds.includes(item.inviteId))
      .map((item) => item.inviteId)
      .filter((value, index, array) => array.indexOf(value) === index).length;

    if (!remainingQueued || stoppedDueToQuota) break;
  }

  return {
    retriedInviteIds: [...retriedInviteIds],
    queuedCount,
    processed,
    remainingQueued,
    stoppedDueToQuota,
  };
}


async retryInviteEmails(params: { establishmentId?: string; classId?: string | null; inviteIds?: number[]; statuses?: Array<'queued' | 'failed' | 'dead_letter' | 'processing'>; limit?: number }): Promise<{ retriedInviteIds: number[]; queuedCount: number; processed: number }> {
  const estId = this.resolveEstablishmentId(params.establishmentId);
  const { data, error } = await this.client.functions.invoke('retry-invite-email-jobs', {
    body: {
      establishment_id: estId,
      class_id: params.classId ?? null,
      invite_ids: params.inviteIds ?? [],
      statuses: params.statuses ?? ['failed', 'dead_letter', 'queued'],
      limit: params.limit ?? 100,
      gap_ms: this.queueDeliveryGapMs,
    },
  });

  if (error) {
    console.error('[Invite Retry] Edge function error:', error);
    throw new Error('Failed to retry invite emails.');
  }

  if (!data || data.ok !== true) {
    throw new Error(data?.error ?? 'Failed to retry invite emails.');
  }

  return {
    retriedInviteIds: Array.isArray(data.retried_invite_ids) ? data.retried_invite_ids.map((value: any) => Number(value)).filter((value: number) => Number.isFinite(value) && value > 0) : [],
    queuedCount: Number(data.queued_count ?? 0),
    processed: Number(data.processed ?? 0),
  };
}

  private async dispatchGenericInviteEmails(inviteIds: number[]): Promise<void> {
    const results = await this.dispatchInviteEmailsByType(inviteIds, 'generic');
    const failures = [...results.entries()].filter(([, result]) => !result.success);
    if (failures.length) {
      const firstError = failures[0][1].error ?? 'Invite email delivery failed.';
      throw new Error(firstError);
    }
  }

  private async dispatchInviteEmailsByType(
    inviteIds: number[],
    kind: 'student' | 'generic',
  ): Promise<Map<number, { success: boolean; error?: string }>> {
    const uniqueIds = [...new Set(inviteIds.map((value) => Number(value)).filter((value) => Number.isFinite(value) && value > 0))];
    const results = new Map<number, { success: boolean; error?: string }>();
    if (!uniqueIds.length) return results;

    if (uniqueIds.length <= this.sequentialEmailThreshold) {
      for (const inviteId of uniqueIds) {
        try {
          if (kind === 'student') await this.sendStudentInviteEmail(inviteId);
          else await this.sendInviteEmail(inviteId);
          results.set(inviteId, { success: true });
        } catch (error: any) {
          results.set(inviteId, { success: false, error: error?.message ?? 'Email delivery failed.' });
        }
      }
      return results;
    }

    const functionName = kind === 'student' ? 'send-student-invite-email-batch' : 'send-invite-email-batch';
    const fallbackLabel = kind === 'student' ? 'Student' : 'Invite';

    try {
      const { data, error } = await this.client.functions.invoke(functionName, {
        body: {
          invite_ids: uniqueIds,
          chunk_size: this.emailBatchChunkSize,
          max_concurrent: this.emailBatchMaxConcurrent,
        },
      });

      if (error) throw error;
      if (!data) throw new Error('No response from bulk invite email service.');

      const failures = new Map<number, string>();
      for (const failure of Array.isArray(data.failures) ? data.failures : []) {
        const inviteId = Number(failure?.invite_id);
        if (Number.isFinite(inviteId) && inviteId > 0) {
          failures.set(inviteId, String(failure?.error ?? `${fallbackLabel} email failed.`));
        }
      }

      for (const inviteId of uniqueIds) {
        const errorMessage = failures.get(inviteId);
        results.set(inviteId, errorMessage ? { success: false, error: errorMessage } : { success: true });
      }

      return results;
    } catch (error) {
      console.error(`[${fallbackLabel} Invite Batch] Falling back to sequential delivery`, error);
      for (const inviteId of uniqueIds) {
        try {
          if (kind === 'student') await this.sendStudentInviteEmail(inviteId);
          else await this.sendInviteEmail(inviteId);
          results.set(inviteId, { success: true });
        } catch (singleError: any) {
          results.set(inviteId, { success: false, error: singleError?.message ?? 'Email delivery failed.' });
        }
      }
      return results;
    }
  }
}
