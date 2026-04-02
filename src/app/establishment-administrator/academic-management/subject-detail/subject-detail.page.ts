import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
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
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonTitle,
  IonToolbar,
  IonSelect,
  IonSelectOption,
  ToastController,
} from '@ionic/angular/standalone';
import { ActivatedRoute, Router } from '@angular/router';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  arrowBackOutline,
  bookOutline,
  checkmarkCircleOutline,
  createOutline,
  eyeOutline,
  pricetagOutline,
  saveOutline,
} from 'ionicons/icons';
import { SubjectsService } from '../../../services/subjects.service';
import {
  SubjectEducationSubsystem,
  SubjectRow,
  SubjectStudyLevel,
  SubjectUpdatePatch,
} from '../../../config/subject.types';

type DetailTab = 'overview' | 'edit';

@Component({
  selector: 'app-subject-detail',
  standalone: true,
  templateUrl: './subject-detail.page.html',
  styleUrls: ['./subject-detail.page.scss'],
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
    IonSegment,
    IonSegmentButton,
    IonSpinner,
    IonTitle,
    IonToolbar,
    IonSelect,
    IonSelectOption,
  ],
})
export class SubjectDetailPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly service = inject(SubjectsService);
  private readonly toastController = inject(ToastController);

  readonly subsystemOptions: SubjectEducationSubsystem[] = ['Francophone', 'Anglophone', 'Bilingual'];
  readonly studyLevelOptions: SubjectStudyLevel[] = ['Nursery', 'Primary', 'Secondary', 'Technical', 'University', 'Other'];

  row: SubjectRow | null = null;
  originalRow: SubjectRow | null = null;
  form: SubjectUpdatePatch = {};

  loading = false;
  saving = false;
  togglingStatus = false;
  activeTab = signal<DetailTab>('overview');

  constructor() {
    addIcons({
      alertCircleOutline,
      arrowBackOutline,
      bookOutline,
      checkmarkCircleOutline,
      createOutline,
      eyeOutline,
      pricetagOutline,
      saveOutline,
    });
  }

  get id(): string {
    return String(this.route.snapshot.paramMap.get('id') ?? '').trim();
  }

  readonly formChanged = computed(() => {
    if (!this.originalRow) return false;

    return (
      this.normalizeText(this.form.name) !== this.normalizeText(this.originalRow.name) ||
      this.normalizeText(this.form.code) !== this.normalizeText(this.originalRow.code) ||
      this.normalizeText(this.form.education_subsystem) !== this.normalizeText(this.originalRow.education_subsystem) ||
      this.normalizeText(this.form.study_level) !== this.normalizeText(this.originalRow.study_level) ||
      this.normalizeText(this.form.subject_group) !== this.normalizeText(this.originalRow.subject_group) ||
      this.normalizeText(this.form.coefficient) !== this.normalizeText(this.originalRow.coefficient) ||
      this.normalizeText(this.form.max_score) !== this.normalizeText(this.originalRow.max_score) ||
      Boolean(this.form.is_optional) !== Boolean(this.originalRow.is_optional) ||
      Boolean(this.form.is_active) !== Boolean(this.originalRow.is_active)
    );
  });

  readonly isValid = computed(() => {
    return String(this.form.name ?? '').trim().length > 0;
  });

  ngOnInit(): void {
    void this.load();
  }

  ionViewWillEnter(): void {
    void this.load();
  }

  async load(): Promise<void> {
    if (!this.id) return;

    this.loading = true;

    try {
      const result = await this.service.getById(this.id);
      this.row = result;
      this.originalRow = result ? { ...result } : null;

      if (this.row) {
        this.form = {
          ...this.row,
          name: this.row.name,
          code: this.row.code ?? '',
          education_subsystem: this.row.education_subsystem,
          study_level: this.row.study_level,
          subject_group: this.row.subject_group ?? '',
          coefficient: this.row.coefficient,
          max_score: this.row.max_score,
          is_optional: this.row.is_optional,
          is_active: this.row.is_active,
        };
      }
    } catch (error) {
      await this.toast(
        String((error as { message?: string } | null)?.message ?? 'Unable to load subject.'),
        'danger'
      );
    } finally {
      this.loading = false;
    }
  }

  setTab(tab: DetailTab): void {
    this.activeTab.set(tab);
  }

  onTabChange(event: CustomEvent): void {
    this.activeTab.set((event.detail.value as DetailTab) ?? 'overview');
  }

  goBack(): void {
    void this.router.navigate(['/establishment-admin/subjects']);
  }

  async save(): Promise<void> {
    if (!this.row || this.saving) return;

    const name = String(this.form.name ?? '').trim();

    if (!name) {
      await this.toast('Subject name is required.', 'warning');
      return;
    }

    this.saving = true;

    try {
      this.row = await this.service.update(this.row.id, {
        name,
        code: String(this.form.code ?? '').trim() || null,
        education_subsystem: this.form.education_subsystem,
        study_level: this.form.study_level,
        subject_group: String(this.form.subject_group ?? '').trim() || null,
        coefficient: String(this.form.coefficient ?? ''),
        max_score: String(this.form.max_score ?? ''),
        is_optional: Boolean(this.form.is_optional),
        is_active: Boolean(this.form.is_active),
      });

      this.originalRow = this.row ? { ...this.row } : null;
      this.form = this.row ? { ...this.row } : {};
      await this.toast('Subject updated.', 'success');
      this.activeTab.set('overview');
    } catch (error) {
      await this.toast(
        String((error as { message?: string } | null)?.message ?? 'Unable to update subject.'),
        'danger'
      );
    } finally {
      this.saving = false;
    }
  }

  async toggleActive(): Promise<void> {
    if (!this.row || this.togglingStatus) return;

    this.togglingStatus = true;

    try {
      this.row = await this.service.deactivate(this.row.id, !this.row.is_active);

      if (this.row) {
        this.form.is_active = this.row.is_active;
        this.originalRow = { ...this.row };
      }

      await this.toast(
        this.row?.is_active ? 'Subject activated.' : 'Subject deactivated.',
        'success'
      );
    } catch (error) {
      await this.toast(
        String((error as { message?: string } | null)?.message ?? 'Unable to change status.'),
        'danger'
      );
    } finally {
      this.togglingStatus = false;
    }
  }

  private normalizeText(value: unknown): string {
    return String(value ?? '').trim();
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