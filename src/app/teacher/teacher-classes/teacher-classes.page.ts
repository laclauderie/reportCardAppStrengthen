
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardSubtitle,
  IonCardTitle,
  IonChip,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonMenuButton,
  IonSearchbar,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular/standalone';
import {
  TeacherPortalContext,
  TeacherPortalService,
  TeacherClassLink,
  TeacherParent,
  TeacherStudent,
  TeacherTimetableEntry,
} from '../../services/teacher-portal.service';

@Component({
  selector: 'app-teacher-classes',
  templateUrl: './teacher-classes.page.html',
  styleUrls: ['./teacher-classes.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonButton,
    IonButtons,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardSubtitle,
    IonCardTitle,
    IonChip,
    IonContent,
    IonHeader,
    IonIcon,
    IonItem,
    IonLabel,
    IonList,
    IonMenuButton,
    IonSearchbar,
    IonSegment,
    IonSegmentButton,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
})
export class TeacherClassesPage implements OnInit {
  private readonly teacherPortal = inject(TeacherPortalService);
  private readonly toastController = inject(ToastController);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  loading = false;
  selectedView: 'assignments' | 'students' | 'parents' | 'timetable' = 'assignments';
  context: TeacherPortalContext | null = null;
  classLinks: TeacherClassLink[] = [];
  students: TeacherStudent[] = [];
  parents: TeacherParent[] = [];
  timetable: TeacherTimetableEntry[] = [];
  search = '';
  selectedClassId = '';
  selectedSubjectId = '';

  async ngOnInit(): Promise<void> {
    this.selectedClassId = String(this.route.snapshot.queryParamMap.get('classId') ?? '').trim();
    this.selectedSubjectId = String(this.route.snapshot.queryParamMap.get('subjectId') ?? '').trim();
    await this.loadData();
  }

  async loadData(): Promise<void> {
    this.loading = true;
    try {
      this.context = await this.teacherPortal.resolveContext();
      this.classLinks = await this.teacherPortal.listClasses(this.context.establishmentId, this.context.academicYearId);

      if (!this.selectedClassId && this.classLinks.length) {
        this.selectedClassId = this.classLinks[0].classId;
      }

      if (!this.selectedSubjectId) {
        const match = this.classLinks.find((item) => item.classId === this.selectedClassId) ?? this.classLinks[0];
        this.selectedSubjectId = match?.subjectId ?? '';
      }

      await this.refreshDetails();
    } catch (error) {
      console.error('[TeacherClassesPage] loadData failed', error);
      await this.presentToast(this.getMessage(error, 'Unable to load teacher classes.'), 'danger');
    } finally {
      this.loading = false;
    }
  }

  async refreshDetails(): Promise<void> {
    if (!this.context) return;

    const classId = this.selectedClassId || null;
    const subjectId = this.selectedSubjectId || null;

    const [students, parents, timetable] = await Promise.all([
      this.teacherPortal.listStudents({
        establishmentId: this.context.establishmentId,
        academicYearId: this.context.academicYearId,
        classId,
        subjectId,
        search: this.search || null,
      }),
      this.teacherPortal.listParents({
        establishmentId: this.context.establishmentId,
        academicYearId: this.context.academicYearId,
        classId,
        subjectId,
      }),
      this.teacherPortal.listTimetable({ establishmentId: this.context.establishmentId }),
    ]);

    this.students = students;
    this.parents = parents;
    this.timetable = this.filterTimetable(timetable);
  }

  async onSelectionChange(): Promise<void> {
    if (!this.selectedClassId) {
      this.selectedSubjectId = '';
    } else if (!this.subjectOptions.some((item) => item.subjectId === this.selectedSubjectId)) {
      this.selectedSubjectId = this.subjectOptions[0]?.subjectId ?? '';
    }

    await this.refreshDetails();
  }

  async onSearchChange(): Promise<void> {
    await this.refreshDetails();
  }

  get classOptions(): Array<{ classId: string; className: string }> {
    const seen = new Set<string>();
    return this.classLinks
      .filter((item) => {
        if (seen.has(item.classId)) return false;
        seen.add(item.classId);
        return true;
      })
      .map((item) => ({ classId: item.classId, className: item.className }));
  }

  get subjectOptions(): TeacherClassLink[] {
    return this.classLinks.filter((item) => !this.selectedClassId || item.classId === this.selectedClassId);
  }

  classDisplay(link: TeacherClassLink): string {
    return link.classCode ? `${link.className} (${link.classCode})` : link.className;
  }

  statusTone(status: string | null | undefined): 'success' | 'warning' | 'medium' {
    const normalized = String(status ?? '').trim().toLowerCase();
    if (['active', 'approved', 'published'].includes(normalized)) return 'success';
    if (['pending', 'draft'].includes(normalized)) return 'warning';
    return 'medium';
  }

  openGradebook(): void {
    void this.router.navigate(['/teacher/gradebook'], {
      queryParams: {
        classId: this.selectedClassId || null,
        subjectId: this.selectedSubjectId || null,
      },
    });
  }

  timeRange(entry: TeacherTimetableEntry): string {
    const parts = [entry.startTime, entry.endTime].filter(Boolean);
    return parts.length ? parts.join(' - ') : entry.label ?? 'Scheduled slot';
  }

  dayLabel(day: number): string {
    return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][day] ?? 'Day';
  }

  private filterTimetable(entries: TeacherTimetableEntry[]): TeacherTimetableEntry[] {
    const classId = this.selectedClassId || null;
    const subjectId = this.selectedSubjectId || null;
    return entries.filter((entry) => (!classId || entry.classId === classId) && (!subjectId || entry.subjectId === subjectId));
  }

  private getMessage(error: unknown, fallback: string): string {
    return typeof error === 'object' && error && 'message' in error
      ? String((error as { message?: unknown }).message ?? fallback)
      : fallback;
  }

  private async presentToast(message: string, color: 'danger' | 'success'): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 2600,
      color,
      position: 'top',
    });
    await toast.present();
  }
}
