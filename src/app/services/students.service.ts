import { Injectable } from '@angular/core';
import { PostgrestError } from '@supabase/supabase-js';
import { SupabaseService } from './supabase.service';
import { StudentCreateInput, StudentRow, StudentUpdatePatch } from '../config/students.types';
import { STUDENT_DEFAULTS } from '../config/students.constant';

@Injectable({
  providedIn: 'root',
})
export class StudentsService {
  constructor(private readonly supabase: SupabaseService) {}

  private resolveEstablishmentId(establishmentId?: string): string {
    const value = String(establishmentId ?? localStorage.getItem('rc_establishment_id') ?? '').trim();
    if (!value) throw new Error('No establishment selected');
    return value;
  }

  private cleanText(value: unknown): string | null {
    const cleaned = String(value ?? '').trim();
    return cleaned ? cleaned : null;
  }

  private cleanEmail(value: unknown): string | null {
    const cleaned = this.cleanText(value);
    return cleaned ? cleaned.toLowerCase() : null;
  }

  private cleanDate(value: unknown): string | null {
    const cleaned = this.cleanText(value);
    if (!cleaned) return null;
    return /^\d{4}-\d{2}-\d{2}$/.test(cleaned) ? cleaned : null;
  }

  private normalizePreferredContactChannel(value: unknown): 'email' | 'whatsapp' | 'phone' | 'manual_code' {
    const cleaned = String(value ?? '').trim().toLowerCase();
    if (cleaned === 'email' || cleaned === 'whatsapp' || cleaned === 'phone' || cleaned === 'manual_code') {
      return cleaned;
    }
    return STUDENT_DEFAULTS.preferred_contact_channel as 'email' | 'whatsapp' | 'phone' | 'manual_code';
  }

  private normalizeSex(value: unknown): 'male' | 'female' | 'other' | null {
    const cleaned = String(value ?? '').trim().toLowerCase();
    if (!cleaned) return null;
    if (['m', 'male', 'man', 'boy', 'masculin'].includes(cleaned)) return 'male';
    if (['f', 'female', 'woman', 'girl', 'feminin', 'féminin'].includes(cleaned)) return 'female';
    if (['other', 'autre'].includes(cleaned)) return 'other';
    return null;
  }

  private normalizeEducationSubsystem(value: unknown): 'Anglophone' | 'Francophone' | 'Bilingual' | null {
    const cleaned = String(value ?? '').trim().toLowerCase();
    if (!cleaned) return null;
    if (cleaned === 'anglophone' || cleaned === 'english') return 'Anglophone';
    if (cleaned === 'francophone' || cleaned === 'french') return 'Francophone';
    if (cleaned === 'bilingual' || cleaned === 'bilingue') return 'Bilingual';
    return this.cleanText(value) as 'Anglophone' | 'Francophone' | 'Bilingual' | null;
  }

  private normalizeStudyLevel(value: unknown): string | null {
    const cleaned = String(value ?? '').trim().toLowerCase();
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
    return mapping[cleaned] ?? this.cleanText(value);
  }

  private buildCreatePayload(input: StudentCreateInput, establishmentId?: string) {
    return {
      establishment_id: this.resolveEstablishmentId(establishmentId ?? input.establishment_id),
      full_name: String(input.full_name ?? '').trim(),
      matricule: this.cleanText(input.matricule),
      first_name: this.cleanText(input.first_name),
      last_name: this.cleanText(input.last_name),
      email: this.cleanEmail(input.email),
      phone: this.cleanText(input.phone),
      whatsapp_number: this.cleanText(input.whatsapp_number),
      preferred_contact_channel: this.normalizePreferredContactChannel(input.preferred_contact_channel),
      sex: this.normalizeSex(input.sex),
      date_of_birth: this.cleanDate(input.date_of_birth),
      place_of_birth: this.cleanText(input.place_of_birth),
      education_subsystem: this.normalizeEducationSubsystem(input.education_subsystem),
      study_level: this.normalizeStudyLevel(input.study_level),
      admission_date: this.cleanDate(input.admission_date),
      is_repeater: Boolean(input.is_repeater ?? STUDENT_DEFAULTS.is_repeater),
      notes: this.cleanText(input.notes),
    };
  }

  private shouldFallbackFromRpc(error: PostgrestError | null | undefined): boolean {
    const message = String(error?.message ?? '').toLowerCase();
    const details = String(error?.details ?? '').toLowerCase();
    const hint = String(error?.hint ?? '').toLowerCase();
    const code = String(error?.code ?? '').toLowerCase();
    const combined = `${message} ${details} ${hint} ${code}`;

    return [
      'could not find the function',
      'function public.rpc_create_student_record',
      'pgrst',
      'schema cache',
      'unexpected',
      'invalid input syntax',
      'structure of query does not match function result type',
      'failed to parse',
    ].some((fragment) => combined.includes(fragment));
  }

  async list(establishmentId?: string): Promise<StudentRow[]> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.supabase.client
      .from('student_records')
      .select('*')
      .eq('establishment_id', estId)
      .order('full_name', { ascending: true });

    if (error) throw error;
    return (data ?? []) as StudentRow[];
  }

  async count(establishmentId?: string): Promise<number> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { count, error } = await this.supabase.client
      .from('student_records')
      .select('id', { count: 'exact', head: true })
      .eq('establishment_id', estId);

    if (error) throw error;
    return count ?? 0;
  }

  async getById(id: string, establishmentId?: string): Promise<StudentRow | null> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.supabase.client
      .from('student_records')
      .select('*')
      .eq('establishment_id', estId)
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    return (data as StudentRow | null) ?? null;
  }

  async create(input: StudentCreateInput): Promise<StudentRow> {
    const payload = this.buildCreatePayload(input);

    const rpcPayload = {
      p_establishment_id: payload.establishment_id,
      p_full_name: payload.full_name,
      p_matricule: payload.matricule,
      p_first_name: payload.first_name,
      p_last_name: payload.last_name,
      p_email: payload.email,
      p_phone: payload.phone,
      p_whatsapp_number: payload.whatsapp_number,
      p_preferred_contact_channel: payload.preferred_contact_channel,
      p_sex: payload.sex,
      p_date_of_birth: payload.date_of_birth,
      p_place_of_birth: payload.place_of_birth,
      p_education_subsystem: payload.education_subsystem,
      p_study_level: payload.study_level,
      p_admission_date: payload.admission_date,
      p_is_repeater: payload.is_repeater,
      p_notes: payload.notes,
    };

    const rpcResult = await this.supabase.client.rpc('rpc_create_student_record', rpcPayload);
    if (!rpcResult.error && rpcResult.data) {
      return rpcResult.data as StudentRow;
    }

    if (rpcResult.error && !this.shouldFallbackFromRpc(rpcResult.error)) {
      throw rpcResult.error;
    }

    console.warn('[StudentsService] rpc_create_student_record failed, falling back to direct insert.', rpcResult.error);

    const insertPayload: Record<string, unknown> = {
      establishment_id: payload.establishment_id,
      full_name: payload.full_name,
      matricule: payload.matricule,
      first_name: payload.first_name,
      last_name: payload.last_name,
      email: payload.email,
      phone: payload.phone,
      whatsapp_number: payload.whatsapp_number,
      preferred_contact_channel: payload.preferred_contact_channel,
      sex: payload.sex,
      gender: payload.sex,
      date_of_birth: payload.date_of_birth,
      place_of_birth: payload.place_of_birth,
      education_subsystem: payload.education_subsystem,
      study_level: payload.study_level,
      admission_date: payload.admission_date,
      is_repeater: payload.is_repeater,
      notes: payload.notes,
      status: 'active',
    };

    Object.keys(insertPayload).forEach((key) => {
      if (insertPayload[key] === null || insertPayload[key] === undefined || insertPayload[key] === '') {
        insertPayload[key] = null;
      }
    });

    const { data, error } = await this.supabase.client
      .from('student_records')
      .insert(insertPayload)
      .select('*')
      .single();

    if (error) {
      const fallbackMessage = [rpcResult.error?.message, error.message].filter(Boolean).join(' | ');
      throw new Error(fallbackMessage || 'Unable to create student record.');
    }

    return data as StudentRow;
  }

  async update(id: string, patch: StudentUpdatePatch, establishmentId?: string): Promise<StudentRow> {
    const estId = this.resolveEstablishmentId(establishmentId);
    const { data, error } = await this.supabase.client
      .from('student_records')
      .update(patch)
      .eq('id', id)
      .eq('establishment_id', estId)
      .select('*')
      .single();

    if (error) throw error;
    return data as StudentRow;
  }
}
