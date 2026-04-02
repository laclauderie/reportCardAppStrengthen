import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { IonGrid, IonRow, IonCol, IonCard, IonNote } from '@ionic/angular/standalone';

@Component({
  selector: 'app-timetable-grid',
  standalone: true,
  imports: [CommonModule, IonGrid, IonRow, IonCol, IonCard, IonNote],
  templateUrl: './timetable-grid.component.html',
  styleUrls: ['./timetable-grid.component.scss']
})
export class TimetableGridComponent {
  @Input() entries: any[] = [];
  @Input() teacherId!: string;

  readonly days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  readonly hours = ['08:00', '10:00', '12:00', '14:00', '16:00'];

  private normalizeDay(value: any): string {
    if (typeof value === 'string') {
      const normalized = value.slice(0, 3).toLowerCase();
      const match = this.days.find((day) => day.toLowerCase() === normalized);
      if (match) return match;
    }
    const dayOfWeek = Number(value);
    const map: Record<number, string> = { 1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri' };
    return map[dayOfWeek] ?? 'Mon';
  }

  private normalizeHour(entry: any): string {
    return String(entry?.hour ?? entry?.start_time ?? entry?.label ?? '').slice(0, 5) || '08:00';
  }

  getEntry(day: string, hour: string): any | null {
    return this.entries.find((entry) =>
      this.normalizeDay(entry?.day ?? entry?.day_of_week) === day &&
      this.normalizeHour(entry) === hour
    ) ?? null;
  }

  canAssign(entry: any): boolean {
    return !entry?.teacherId && !entry?.teacher_record_id || entry?.teacherId === this.teacherId || entry?.teacher_record_id === this.teacherId;
  }

  subjectLabel(entry: any): string {
    return String(entry?.subject ?? entry?.subject_name ?? 'Open slot');
  }

  classLabel(entry: any): string {
    return String(entry?.class ?? entry?.class_name ?? 'Class');
  }

  teacherLabel(entry: any): string {
    return String(entry?.teacherName ?? entry?.teacher_name ?? 'Teacher TBD');
  }
}
