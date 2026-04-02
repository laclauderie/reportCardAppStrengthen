import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { EducationSubsystem, StudyLevel } from '../config/academic-context.types';

export interface SetupContext {
  academicYearId: string | null;
  educationSubsystem: EducationSubsystem;
  studyLevel: StudyLevel;
  studyLevels: StudyLevel[];
}

type AcademicYearLike = {
  id: string;
  is_current?: boolean | null;
};

const STORAGE_KEY = 'rc_shared_academic_setup_context';
const LEGACY_KEYS = ['setup_context', 'rc_grade_level_create_context'];

@Injectable({ providedIn: 'root' })
export class SetupContextService {
  private readonly subject = new BehaviorSubject<SetupContext>(this.load());

  getContext() {
    return this.subject.asObservable();
  }

  snapshot(): SetupContext {
    return this.subject.value;
  }

  setContext(next: Partial<SetupContext>): void {
    const merged = this.normalize({ ...this.subject.value, ...next });
    this.persist(merged);
    this.subject.next(merged);
  }

  syncGradeScopedContext(
    params: {
      academicYearId?: string | null;
      educationSubsystem?: unknown;
      studyLevel?: unknown;
    }
  ): void {
    const subsystem = this.normalizeSubsystem(params.educationSubsystem);
    const studyLevel = this.alignStudyLevelForSubsystem(subsystem, params.studyLevel);
    this.setContext({
      academicYearId: this.asNullableString(params.academicYearId),
      educationSubsystem: subsystem,
      studyLevel,
      studyLevels: this.alignStudyLevelsForSubsystem(subsystem, [studyLevel]),
    });
  }

  resolveAcademicYearId(
    candidates: Array<unknown>,
    availableYears: AcademicYearLike[] = []
  ): string | null {
    const availableIds = new Set(
      (availableYears ?? [])
        .map((item) => String(item?.id ?? '').trim())
        .filter(Boolean)
    );

    for (const candidate of candidates) {
      const value = this.asNullableString(candidate);
      if (value && availableIds.has(value)) {
        return value;
      }
    }

    const current = (availableYears ?? []).find((item) => Boolean(item?.is_current));
    return this.asNullableString(current?.id) ?? this.asNullableString(availableYears?.[0]?.id) ?? null;
  }

  isAcademicYearIdValid(academicYearId: unknown, availableYears: AcademicYearLike[] = []): boolean {
    const value = this.asNullableString(academicYearId);
    if (!value) return false;
    return (availableYears ?? []).some((item) => String(item?.id ?? '').trim() === value);
  }

  private persist(ctx: SetupContext): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ctx));
    localStorage.setItem(
      'rc_grade_level_create_context',
      JSON.stringify({
        academic_year_id: ctx.academicYearId,
        education_subsystem: ctx.educationSubsystem,
        study_level: ctx.studyLevel,
        study_levels: ctx.studyLevels,
      })
    );
    localStorage.setItem(
      'setup_context',
      JSON.stringify({
        academicYearId: ctx.academicYearId,
        educationSystemId: ctx.educationSubsystem,
        studyLevelId: ctx.studyLevel,
        studyLevels: ctx.studyLevels,
      })
    );
  }

  private load(): SetupContext {
    const candidates = [
      this.safeParse(localStorage.getItem(STORAGE_KEY)),
      ...LEGACY_KEYS.map((key) => this.safeParse(localStorage.getItem(key))),
    ].filter(Boolean) as Record<string, unknown>[];

    for (const raw of candidates) {
      const ctx = this.fromUnknown(raw);
      if (ctx) {
        return this.normalize(ctx);
      }
    }

    return {
      academicYearId: null,
      educationSubsystem: 'Francophone',
      studyLevel: 'Secondary',
      studyLevels: ['Secondary'],
    };
  }

  private fromUnknown(raw: Record<string, unknown>): Partial<SetupContext> | null {
    const academicYearId = this.asNullableString(
      raw['academicYearId'] ?? raw['academic_year_id'] ?? raw['academicYear'] ?? raw['yearId']
    );
    const educationSubsystem = this.normalizeSubsystem(
      raw['educationSubsystem'] ?? raw['education_subsystem'] ?? raw['educationSystemId'] ?? raw['educationSystem']
    );

    const rawStudyLevels = this.asStudyLevelArray(
      raw['studyLevels'] ?? raw['study_levels'] ?? raw['selectedStudyLevels']
    );
    const fallbackStudyLevel = this.normalizeStudyLevel(
      raw['studyLevel'] ?? raw['study_level'] ?? raw['studyLevelId'],
      educationSubsystem
    );

    return {
      academicYearId,
      educationSubsystem,
      studyLevel: fallbackStudyLevel,
      studyLevels: rawStudyLevels.length ? rawStudyLevels : [fallbackStudyLevel],
    };
  }

  private normalize(ctx: Partial<SetupContext>): SetupContext {
    const educationSubsystem = this.normalizeSubsystem(ctx.educationSubsystem);
    const requestedStudyLevels = this.asStudyLevelArray(ctx.studyLevels);
    const fallbackStudyLevel = this.normalizeStudyLevel(ctx.studyLevel, educationSubsystem);
    const allowedStudyLevels = this.allowedStudyLevelsForSubsystem(educationSubsystem);

    const studyLevels = Array.from(
      new Set(
        (requestedStudyLevels.length ? requestedStudyLevels : [fallbackStudyLevel]).filter((level) =>
          allowedStudyLevels.includes(level)
        )
      )
    );

    const safeStudyLevels = studyLevels.length ? studyLevels : [allowedStudyLevels[0] ?? 'Secondary'];
    const requestedPrimary = this.normalizeStudyLevel(ctx.studyLevel, educationSubsystem);
    const studyLevel = safeStudyLevels.includes(requestedPrimary) ? requestedPrimary : safeStudyLevels[0];

    return {
      academicYearId: this.asNullableString(ctx.academicYearId),
      educationSubsystem,
      studyLevel,
      studyLevels: safeStudyLevels,
    };
  }

  normalizeSubsystem(value: unknown): EducationSubsystem {
    const raw = this.slug(value);
    if (!raw) return 'Francophone';
    if (['anglophone', 'anglo', 'english'].includes(raw)) return 'Anglophone';
    if (['bilingual', 'bilingue', 'fr-en', 'en-fr'].includes(raw)) return 'Bilingual';
    return 'Francophone';
  }

  normalizeStudyLevel(value: unknown, subsystem?: EducationSubsystem): StudyLevel {
    const raw = this.slug(value);
    let normalized: StudyLevel;

    switch (raw) {
      case 'nursery':
      case 'maternelle':
        normalized = 'Nursery';
        break;
      case 'primary':
      case 'primaire':
        normalized = 'Primary';
        break;
      case 'secondary':
      case 'secondaire':
      case 'secondary1':
      case 'secondary2':
        normalized = 'Secondary';
        break;
      case 'technical':
      case 'technique':
        normalized = 'Technical';
        break;
      case 'university':
      case 'universite':
      case 'université':
        normalized = 'University';
        break;
      case 'other':
      case 'autre':
        normalized = 'Other';
        break;
      default:
        normalized = 'Secondary';
        break;
    }

    if (subsystem === 'Francophone' && (normalized === 'University' || normalized === 'Other')) {
      return 'Secondary';
    }

    if (subsystem === 'Anglophone' && normalized === 'Other') {
      return 'Other';
    }

    return normalized;
  }

  allowedStudyLevelsForSubsystem(subsystem: EducationSubsystem): StudyLevel[] {
    if (subsystem === 'Francophone') {
      return ['Nursery', 'Primary', 'Secondary', 'Technical'];
    }

    if (subsystem === 'Anglophone') {
      return ['Nursery', 'Primary', 'Secondary', 'Technical', 'University', 'Other'];
    }

    return ['Nursery', 'Primary', 'Secondary', 'Technical', 'University', 'Other'];
  }

  alignStudyLevelForSubsystem(subsystem: EducationSubsystem, requested?: unknown): StudyLevel {
    const normalizedSubsystem = this.normalizeSubsystem(subsystem);
    const normalizedStudyLevel = this.normalizeStudyLevel(requested, normalizedSubsystem);
    const allowed = this.allowedStudyLevelsForSubsystem(normalizedSubsystem);
    return allowed.includes(normalizedStudyLevel) ? normalizedStudyLevel : (allowed[0] ?? 'Secondary');
  }

  alignStudyLevelsForSubsystem(subsystem: EducationSubsystem, requested: unknown[] = []): StudyLevel[] {
    const normalizedSubsystem = this.normalizeSubsystem(subsystem);
    const allowed = this.allowedStudyLevelsForSubsystem(normalizedSubsystem);
    const normalized = requested
      .map((item) => this.normalizeStudyLevel(item, normalizedSubsystem))
      .filter((item, index, all) => all.indexOf(item) === index)
      .filter((item) => allowed.includes(item));

    return normalized.length ? normalized : [allowed[0] ?? 'Secondary'];
  }

  setPrimaryContext(academicYearId: string | null, educationSubsystem: EducationSubsystem, studyLevel: StudyLevel): void {
    this.setContext({
      academicYearId,
      educationSubsystem,
      studyLevel,
      studyLevels: this.alignStudyLevelsForSubsystem(educationSubsystem, [studyLevel]),
    });
  }

  private asStudyLevelArray(value: unknown): StudyLevel[] {
    if (!Array.isArray(value)) return [];

    return value
      .map((item) => this.normalizeStudyLevel(item))
      .filter((item, index, all) => all.indexOf(item) === index);
  }

  private safeParse(value: string | null): Record<string, unknown> | null {
    if (!value) return null;
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }

  private asNullableString(value: unknown): string | null {
    const text = String(value ?? '').trim();
    return text || null;
  }

  private slug(value: unknown): string {
    return String(value ?? '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }
}
