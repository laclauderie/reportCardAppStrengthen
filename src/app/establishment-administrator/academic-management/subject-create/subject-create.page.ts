import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  AlertController,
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
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
  IonTextarea,
  ToastController,
} from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { addIcons } from 'ionicons';
import {
  addOutline,
  alertCircleOutline,
  arrowBackOutline,
  bookOutline,
  checkmarkCircleOutline,
  informationCircleOutline,
  layersOutline,
  pricetagOutline,
  refreshOutline,
} from 'ionicons/icons';
import { SubjectsService } from '../../../services/subjects.service';
import {
  SubjectCreateInput,
  SubjectEducationSubsystem,
  SubjectRow,
  SubjectStudyLevel,
} from '../../../config/subject.types';
import {
  SUBJECT_DEFAULTS,
  SUBJECT_STUDY_LEVEL_OPTIONS_BY_SUBSYSTEM,
  SUBJECT_SUBSYSTEMS,
  SUBJECT_TEMPLATE_MAP,
  SubjectStudyLevelOption,
} from '../../../config/subject.constant';
import { SetupContextService } from '../../../services/setup-context.service';

type CreateMode = 'single' | 'bulk';

type BulkPreviewRow = {
  raw: string;
  name: string;
  code: string | null;
  education_subsystem: SubjectEducationSubsystem;
  study_level: SubjectStudyLevel;
  subject_group: string | null;
  coefficient: number;
  max_score: number;
  is_optional: boolean;
  isValid: boolean;
  existsAlready: boolean;
  duplicateInDraft: boolean;
  reason: string | null;
};

@Component({
  selector: 'app-subject-create',
  standalone: true,
  templateUrl: './subject-create.page.html',
  styleUrls: ['./subject-create.page.scss'],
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
    IonSegment,
    IonSegmentButton,
    IonTitle,
    IonToolbar,
    IonTextarea,
    IonSelect,
    IonSelectOption,
  ],
})
export class SubjectCreatePage implements OnInit {
  private readonly service = inject(SubjectsService);
  private readonly router = inject(Router);
  private readonly toastController = inject(ToastController);
  private readonly alertController = inject(AlertController);
  private readonly setupContext = inject(SetupContextService);

  readonly subsystemOptions: readonly SubjectEducationSubsystem[] = SUBJECT_SUBSYSTEMS;

  mode = signal<CreateMode>('single');
  loading = false;
  saving = false;

  existingRows: SubjectRow[] = [];

  form: SubjectCreateInput = {
    name: '',
    code: null,
    education_subsystem: SUBJECT_DEFAULTS.education_subsystem,
    study_level: SUBJECT_DEFAULTS.study_level,
    subject_group: null,
    coefficient: SUBJECT_DEFAULTS.coefficient,
    max_score: SUBJECT_DEFAULTS.max_score,
    is_optional: SUBJECT_DEFAULTS.is_optional,
    is_active: true,
  };

  bulkText = '';
  bulkTextTouched = false;
  bulkDefaults = {
    education_subsystem: SUBJECT_DEFAULTS.education_subsystem,
    study_level: SUBJECT_DEFAULTS.study_level,
    subject_group: 'General',
    coefficient: SUBJECT_DEFAULTS.coefficient,
    max_score: SUBJECT_DEFAULTS.max_score,
    is_optional: SUBJECT_DEFAULTS.is_optional,
    is_active: true,
  };

  constructor() {
    addIcons({
      addOutline,
      alertCircleOutline,
      arrowBackOutline,
      bookOutline,
      checkmarkCircleOutline,
      informationCircleOutline,
      layersOutline,
      pricetagOutline,
      refreshOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    this.applySharedContext();
    this.syncSingleDependencies();
    this.syncBulkDependencies(true);
    await this.loadExisting();
  }

  async ionViewWillEnter(): Promise<void> {
    await this.loadExisting();
  }


  applySharedContext(): void {
    const shared = this.setupContext.snapshot();
    const subsystem = this.setupContext.normalizeSubsystem(shared.educationSubsystem || this.form.education_subsystem);
    const studyLevel = this.setupContext.alignStudyLevelForSubsystem(subsystem, shared.studyLevel || this.form.study_level);

    this.form.education_subsystem = subsystem as SubjectEducationSubsystem;
    this.form.study_level = studyLevel as SubjectStudyLevel;
    this.bulkDefaults.education_subsystem = subsystem as SubjectEducationSubsystem;
    this.bulkDefaults.study_level = studyLevel as SubjectStudyLevel;
    this.pushSharedContext(subsystem as SubjectEducationSubsystem, studyLevel as SubjectStudyLevel);
  }

  private pushSharedContext(subsystem: SubjectEducationSubsystem, studyLevel: SubjectStudyLevel): void {
    this.setupContext.setContext({
      educationSubsystem: subsystem,
      studyLevel: studyLevel,
      studyLevels: this.setupContext.alignStudyLevelsForSubsystem(subsystem, [studyLevel]),
    });
  }

  async loadExisting(): Promise<void> {
    this.loading = true;
    try {
      this.existingRows = await this.service.list();
    } catch (error) {
      await this.toast(
        String((error as { message?: string } | null)?.message ?? 'Unable to load subjects.'),
        'danger'
      );
    } finally {
      this.loading = false;
    }
  }

  onModeChange(event: CustomEvent): void {
    this.mode.set((event.detail.value as CreateMode) ?? 'single');
  }

  goBack(): void {
    void this.router.navigate(['/establishment-admin/subjects']);
  }

  availableStudyLevelOptions(): SubjectStudyLevelOption[] {
    return this.getStudyLevelOptionsForSubsystem(this.form.education_subsystem);
  }

  bulkStudyLevelOptions(): SubjectStudyLevelOption[] {
    return this.getStudyLevelOptionsForSubsystem(this.bulkDefaults.education_subsystem);
  }

  singleStudyLevelHint(): string {
    return this.availableStudyLevelOptions().find((item) => item.value === this.form.study_level)?.hint ?? '';
  }

  bulkStudyLevelHint(): string {
    return this.bulkStudyLevelOptions().find((item) => item.value === this.bulkDefaults.study_level)?.hint ?? '';
  }

  singleValid(): boolean {
    return String(this.form.name ?? '').trim().length > 0;
  }

  bulkRows(): BulkPreviewRow[] {
    const lines: string[] = this.bulkText
      .split('\n')
      .map((line: string) => line.trim())
      .filter((line: string) => !!line);

    const nameCounter = new Map<string, number>();
    const codeCounter = new Map<string, number>();

    const rows: BulkPreviewRow[] = lines.map((line: string) => {
      const parsed = this.parseBulkLine(line);
      const nameKey = this.normalizeKey(parsed.name);
      const codeKey = this.normalizeKey(parsed.code ?? '');

      if (nameKey) nameCounter.set(nameKey, (nameCounter.get(nameKey) ?? 0) + 1);
      if (codeKey) codeCounter.set(codeKey, (codeCounter.get(codeKey) ?? 0) + 1);

      const existsAlready = this.existingRows.some((item: SubjectRow) => {
        const sameName = this.normalizeKey(item.name) === nameKey;
        const sameCode = !!codeKey && this.normalizeKey(item.code ?? '') === codeKey;
        return sameName || sameCode;
      });

      return {
        raw: line,
        name: parsed.name,
        code: parsed.code,
        education_subsystem: parsed.education_subsystem,
        study_level: parsed.study_level,
        subject_group: parsed.subject_group,
        coefficient: parsed.coefficient,
        max_score: parsed.max_score,
        is_optional: parsed.is_optional,
        isValid: !!parsed.name,
        existsAlready,
        duplicateInDraft: false,
        reason: parsed.name ? null : 'Missing subject name',
      };
    });

    return rows.map((row: BulkPreviewRow) => {
      const duplicateName = (nameCounter.get(this.normalizeKey(row.name)) ?? 0) > 1;
      const duplicateCode = !!row.code && (codeCounter.get(this.normalizeKey(row.code)) ?? 0) > 1;

      let reason = row.reason;
      if (!reason && row.existsAlready) reason = 'Already exists';
      if (!reason && (duplicateName || duplicateCode)) reason = 'Duplicate in current draft';

      return {
        ...row,
        duplicateInDraft: duplicateName || duplicateCode,
        isValid: row.isValid && !row.existsAlready && !duplicateName && !duplicateCode,
        reason,
      };
    });
  }

  bulkHasRows(): boolean {
    return this.bulkRows().length > 0;
  }

  bulkValidCount(): number {
    return this.bulkRows().filter((row: BulkPreviewRow) => row.isValid).length;
  }

  previewAdvice(): string {
    if (!this.bulkHasRows()) {
      return 'Pick a subsystem and study level, then review or edit the recommended subject list.';
    }

    return `${this.bulkValidCount()} valid row(s) ready. You can still edit the bulk input before creating.`;
  }

  onSingleSubsystemChange(): void {
    this.form.study_level = this.setupContext.alignStudyLevelForSubsystem(this.form.education_subsystem, this.form.study_level) as SubjectStudyLevel;
    this.syncSingleDependencies();
    this.pushSharedContext(this.form.education_subsystem, this.form.study_level);
  }

  onSingleStudyLevelChange(): void {
    this.form.study_level = this.setupContext.alignStudyLevelForSubsystem(this.form.education_subsystem, this.form.study_level) as SubjectStudyLevel;
    this.syncSingleDependencies();
    this.pushSharedContext(this.form.education_subsystem, this.form.study_level);
  }

  onBulkSubsystemChange(): void {
    this.bulkTextTouched = false;
    this.bulkDefaults.study_level = this.setupContext.alignStudyLevelForSubsystem(this.bulkDefaults.education_subsystem, this.bulkDefaults.study_level) as SubjectStudyLevel;
    this.syncBulkDependencies(true);
    this.pushSharedContext(this.bulkDefaults.education_subsystem, this.bulkDefaults.study_level);
  }

  onBulkStudyLevelChange(): void {
    this.bulkTextTouched = false;
    this.bulkDefaults.study_level = this.setupContext.alignStudyLevelForSubsystem(this.bulkDefaults.education_subsystem, this.bulkDefaults.study_level) as SubjectStudyLevel;
    this.syncBulkDependencies(true);
    this.pushSharedContext(this.bulkDefaults.education_subsystem, this.bulkDefaults.study_level);
  }

  onBulkDefaultsChange(): void {
    this.syncBulkDependencies(false);
  }

  onBulkTextChange(): void {
    this.bulkTextTouched = true;
  }

  resetBulkInputFromParameters(): void {
    this.bulkTextTouched = false;
    this.syncBulkDependencies(true);
  }

  applyPreset(type: 'languages' | 'sciences' | 'arts'): void {
    this.bulkTextTouched = true;

    if (type === 'languages') {
      this.bulkDefaults.subject_group = 'Languages';
      this.bulkText = ['English Language', 'French Language', 'Literature'].join('\n');
      return;
    }

    if (type === 'sciences') {
      this.bulkDefaults.subject_group = 'Sciences';
      this.bulkText = ['Mathematics', 'Physics', 'Chemistry', 'Biology'].join('\n');
      return;
    }

    this.bulkDefaults.subject_group = 'Arts';
    this.bulkText = ['History', 'Geography', 'Fine Arts', 'Music'].join('\n');
  }

  async save(): Promise<void> {
    if (this.saving) return;

    if (this.mode() === 'single') {
      if (!this.singleValid()) {
        await this.toast('Subject name is required.', 'warning');
        return;
      }

      const confirmed = await this.confirmAction(
        'Create this subject?',
        'The subject will be added to the current establishment.'
      );
      if (!confirmed) return;

      await this.saveSingle();
      return;
    }

    if (this.bulkValidCount() === 0) {
      await this.toast('No valid row remains to create.', 'warning');
      return;
    }

    const confirmed = await this.confirmAction(
      `Create ${this.bulkValidCount()} subject(s)?`,
      'Only valid rows in the preview will be created.'
    );
    if (!confirmed) return;

    await this.saveBulk();
  }

  private async saveSingle(): Promise<void> {
    const name = String(this.form.name ?? '').trim();
    const code = String(this.form.code ?? '').trim();

    if (!name) {
      await this.toast('Subject name is required.', 'warning');
      return;
    }

    if (this.existsAlready(name, code || null)) {
      await this.toast('A subject with the same name or code already exists.', 'warning');
      return;
    }

    this.saving = true;

    try {
      await this.service.create({
        name,
        code: code || null,
        education_subsystem: this.form.education_subsystem,
        study_level: this.form.study_level,
        subject_group: this.form.subject_group?.trim() || null,
        coefficient: Number(this.form.coefficient ?? SUBJECT_DEFAULTS.coefficient),
        max_score: Number(this.form.max_score ?? SUBJECT_DEFAULTS.max_score),
        is_optional: Boolean(this.form.is_optional),
        is_active: Boolean(this.form.is_active),
      });

      await this.toast('Subject created.', 'success');
      void this.router.navigate(['/establishment-admin/subjects']);
    } catch (error) {
      await this.toast(
        String((error as { message?: string } | null)?.message ?? 'Unable to create subject.'),
        'danger'
      );
    } finally {
      this.saving = false;
    }
  }

  private async saveBulk(): Promise<void> {
    const validRows = this.bulkRows().filter((row: BulkPreviewRow) => row.isValid);

    if (!this.bulkHasRows()) {
      await this.toast('Add at least one subject.', 'warning');
      return;
    }

    if (validRows.length === 0) {
      await this.toast('No valid row remains to create.', 'warning');
      return;
    }

    this.saving = true;

    try {
      const createdCount = await this.service.bulkCreate(
        validRows.map((row: BulkPreviewRow) => ({
          name: row.name.trim(),
          code: row.code?.trim() || null,
          education_subsystem: row.education_subsystem,
          study_level: row.study_level,
          subject_group: row.subject_group?.trim() || null,
          coefficient: Number(row.coefficient ?? SUBJECT_DEFAULTS.coefficient),
          max_score: Number(row.max_score ?? SUBJECT_DEFAULTS.max_score),
          is_optional: Boolean(row.is_optional),
          is_active: Boolean(this.bulkDefaults.is_active),
        }))
      );

      await this.toast(`${createdCount} subject(s) created.`, 'success');
      void this.router.navigate(['/establishment-admin/subjects']);
    } catch (error) {
      await this.toast(
        String((error as { message?: string } | null)?.message ?? 'Bulk creation failed.'),
        'danger'
      );
      await this.loadExisting();
    } finally {
      this.saving = false;
    }
  }

  private syncSingleDependencies(): void {
    const studyOptions = this.getStudyLevelOptionsForSubsystem(this.form.education_subsystem);
    if (!studyOptions.some((item) => item.value === this.form.study_level)) {
      this.form.study_level = studyOptions[0]?.value ?? SUBJECT_DEFAULTS.study_level;
    }
  }

  private syncBulkDependencies(forcePreview = false): void {
    const studyOptions = this.getStudyLevelOptionsForSubsystem(this.bulkDefaults.education_subsystem);
    if (!studyOptions.some((item) => item.value === this.bulkDefaults.study_level)) {
      this.bulkDefaults.study_level = studyOptions[0]?.value ?? SUBJECT_DEFAULTS.study_level;
    }

    if (forcePreview || !this.bulkTextTouched || !this.bulkText.trim()) {
      this.bulkText = this.getRecommendedSubjects().join('\n');
    }
  }

  private getStudyLevelOptionsForSubsystem(subsystem: SubjectEducationSubsystem): SubjectStudyLevelOption[] {
    return SUBJECT_STUDY_LEVEL_OPTIONS_BY_SUBSYSTEM[subsystem] ?? SUBJECT_STUDY_LEVEL_OPTIONS_BY_SUBSYSTEM.Anglophone;
  }

  private getRecommendedSubjects(): string[] {
    return (
      SUBJECT_TEMPLATE_MAP[this.bulkDefaults.education_subsystem]?.[this.bulkDefaults.study_level] ??
      SUBJECT_TEMPLATE_MAP.Anglophone.Primary
    ).map((item: string) => item.trim()).filter(Boolean);
  }

  private parseBulkLine(line: string): Omit<BulkPreviewRow, 'raw' | 'isValid' | 'existsAlready' | 'duplicateInDraft' | 'reason'> {
    const parts = line.split('|').map((item: string) => item.trim());

    const subsystem = this.parseSubsystem(parts[2]);
    const studyLevel = this.parseStudyLevel(parts[3], subsystem);

    if (parts.length === 1) {
      return {
        name: parts[0] ?? '',
        code: this.buildSubjectCode(parts[0] ?? ''),
        education_subsystem: this.bulkDefaults.education_subsystem,
        study_level: this.bulkDefaults.study_level,
        subject_group: this.bulkDefaults.subject_group,
        coefficient: Number(this.bulkDefaults.coefficient ?? SUBJECT_DEFAULTS.coefficient),
        max_score: Number(this.bulkDefaults.max_score ?? SUBJECT_DEFAULTS.max_score),
        is_optional: Boolean(this.bulkDefaults.is_optional),
      };
    }

    return {
      name: parts[0] ?? '',
      code: parts[1] || this.buildSubjectCode(parts[0] ?? ''),
      education_subsystem: subsystem,
      study_level: studyLevel,
      subject_group: parts[4] || this.bulkDefaults.subject_group,
      coefficient: parts[5] ? Number(parts[5]) : Number(this.bulkDefaults.coefficient ?? SUBJECT_DEFAULTS.coefficient),
      max_score: parts[6] ? Number(parts[6]) : Number(this.bulkDefaults.max_score ?? SUBJECT_DEFAULTS.max_score),
      is_optional: parts[7] ? parts[7].toLowerCase() === 'true' : Boolean(this.bulkDefaults.is_optional),
    };
  }

  private parseSubsystem(raw: string | undefined): SubjectEducationSubsystem {
    if (raw === 'Francophone' || raw === 'Anglophone' || raw === 'Bilingual') {
      return raw;
    }
    return this.bulkDefaults.education_subsystem;
  }

  private parseStudyLevel(raw: string | undefined, subsystem: SubjectEducationSubsystem): SubjectStudyLevel {
    const normalized = String(raw ?? '').trim().toLowerCase();
    const options = this.getStudyLevelOptionsForSubsystem(subsystem);
    const match = options.find((item) => {
      const labelKey = item.label.toLowerCase();
      const valueKey = item.value.toLowerCase();
      return normalized === valueKey || normalized === labelKey;
    });
    return match?.value ?? this.bulkDefaults.study_level;
  }

  private buildSubjectCode(name: string): string | null {
    const cleaned = name
      .trim()
      .replace(/[^a-zA-Z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ');

    if (!cleaned) return null;

    const parts = cleaned.split(' ').filter(Boolean);
    if (parts.length === 1) {
      return parts[0].slice(0, 6).toUpperCase();
    }

    return parts.map((item) => item[0]).join('').slice(0, 6).toUpperCase();
  }

  private existsAlready(name: string, code: string | null): boolean {
    const nameKey = this.normalizeKey(name);
    const codeKey = this.normalizeKey(code ?? '');

    return this.existingRows.some((item: SubjectRow) => {
      const sameName = this.normalizeKey(item.name) === nameKey;
      const sameCode = !!codeKey && this.normalizeKey(item.code ?? '') === codeKey;
      return sameName || sameCode;
    });
  }

  private normalizeKey(value: string): string {
    return value.trim().replace(/\s+/g, ' ').toLowerCase();
  }

  private async confirmAction(header: string, message: string): Promise<boolean> {
    const alert = await this.alertController.create({
      header,
      message,
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        { text: 'Continue', role: 'confirm' },
      ],
    });

    await alert.present();
    const result = await alert.onDidDismiss();
    return result.role === 'confirm';
  }

  private async toast(message: string, color: 'danger' | 'success' | 'warning'): Promise<void> {
    const t = await this.toastController.create({
      message,
      duration: 2500,
      color,
      position: 'top',
    });
    await t.present();
  }
}
