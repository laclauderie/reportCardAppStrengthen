import { CommonModule, Location } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonicModule, ToastController } from '@ionic/angular';
import {
  PortalTimetableService,
  StudentTimetableGridRow,
} from '../../../services/portal-timetable.service';

type DayGroup = {
  dayOfWeek: number;
  dayLabel: string;
  entries: StudentTimetableGridRow[];
};

@Component({
  selector: 'app-student-timetable-page',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule],
  templateUrl: './student-timetable.page.html',
  styleUrls: ['./student-timetable.page.scss'],
})
export class StudentTimetablePage {
  loading = false;
  selectedDay: string = 'all';
  entries: StudentTimetableGridRow[] = [];

  constructor(
    private readonly timetableService: PortalTimetableService,
    private readonly toastCtrl: ToastController,
    private readonly location: Location,
  ) {}

  ionViewWillEnter(): void {
    void this.load();
  }

  get todayIndex(): number {
    const day = new Date().getDay();
    return day === 0 ? 7 : day;
  }

  get todayCount(): number {
    return this.entries.filter((entry) => entry.dayOfWeek === this.todayIndex).length;
  }

  get totalCount(): number {
    return this.entries.length;
  }

  get groupedEntries(): DayGroup[] {
    const map = new Map<number, StudentTimetableGridRow[]>();
    for (const entry of this.entries) {
      if (!map.has(entry.dayOfWeek)) map.set(entry.dayOfWeek, []);
      map.get(entry.dayOfWeek)!.push(entry);
    }
    return Array.from(map.entries())
      .map(([dayOfWeek, rows]) => ({
        dayOfWeek,
        dayLabel: this.dayLabel(dayOfWeek),
        entries: [...rows].sort((a, b) => a.slotOrder - b.slotOrder || a.subjectName.localeCompare(b.subjectName)),
      }))
      .sort((a, b) => a.dayOfWeek - b.dayOfWeek);
  }

  async load(): Promise<void> {
    this.loading = true;
    try {
      const dayOfWeek = this.selectedDay === 'all' ? null : Number(this.selectedDay);
      this.entries = await this.timetableService.listCurrentStudentTimetable({
        dayOfWeek,
        onlyPublished: true,
      });
    } catch (error: any) {
      await this.showToast(error?.message ?? 'Failed to load student timetable.', 'danger');
    } finally {
      this.loading = false;
    }
  }

  async onFilterChange(): Promise<void> {
    await this.load();
  }

  dayLabel(dayOfWeek: number): string {
    return ['Not set', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][dayOfWeek] ?? `Day ${dayOfWeek}`;
  }

  timeLabel(entry: StudentTimetableGridRow): string {
    const start = String(entry.startTime ?? '').trim();
    const end = String(entry.endTime ?? '').trim();
    if (start && end) return `${start} - ${end}`;
    if (start) return start;
    if (entry.label) return entry.label;
    return `Slot ${entry.slotOrder}`;
  }

  async goBack(): Promise<void> {
    this.location.back();
  }

  trackByGroup = (_: number, group: DayGroup): number => group.dayOfWeek;
  trackByEntry = (_: number, entry: StudentTimetableGridRow): string => entry.timetableEntryId;

  private async showToast(message: string, color: 'danger' | 'success'): Promise<void> {
    const toast = await this.toastCtrl.create({
      message,
      color,
      duration: 2400,
      position: 'top',
    });
    await toast.present();
  }
}
