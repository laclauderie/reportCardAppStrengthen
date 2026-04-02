import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, MenuController } from '@ionic/angular';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../services/auth.service';

type MenuItem = {
  title: string;
  url: string;
  icon: string;
  note: string;
  badge?: string;
  tone?: 'primary' | 'success' | 'warning' | 'medium';
};

type MenuGroup = {
  title: string;
  caption: string;
  items: MenuItem[];
};

@Component({
  selector: 'app-teacher-layout',
  templateUrl: './teacher-layout.component.html',
  styleUrls: ['./teacher-layout.component.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule, RouterModule],
})
export class TeacherLayoutComponent {
  readonly groups: MenuGroup[] = [
    {
      title: 'Work today',
      caption: 'Move from overview to the pages you use most for timetable follow-up and grade entry.',
      items: [
        {
          title: 'Dashboard',
          url: '/teacher/dashboard',
          icon: 'speedometer-outline',
          note: 'Smart overview with next teaching slot, weekly timetable preview, and grade-entry readiness.',
          badge: 'Today',
          tone: 'primary',
        },
        {
          title: 'Gradebook',
          url: '/teacher/gradebook',
          icon: 'create-outline',
          note: 'Open assessments and enter marks only where the establishment has authorized you.',
          badge: 'Priority',
          tone: 'success',
        },
      ],
    },
    {
      title: 'Teaching workspace',
      caption: 'Track assignments, students, parents, and timetable details without leaving the teacher area.',
      items: [
        {
          title: 'My classes',
          url: '/teacher/classes',
          icon: 'school-outline',
          note: 'Students, linked parents, assigned subjects, and timetable slots by teaching load.',
          tone: 'primary',
        },
        {
          title: 'Teacher status',
          url: '/teacher/pending-approval',
          icon: 'shield-checkmark-outline',
          note: 'Check account activation, assignment visibility, and why grade entry may still be blocked.',
          tone: 'warning',
        },
      ],
    },
  ];

  readonly quickTips: string[] = [
    'Use Dashboard first to see your next slot and blocked items.',
    'Use My classes when you need timetable details by class and subject.',
    'Use Gradebook only for classes and subjects already opened by the establishment administrator.',
  ];

  constructor(
    private readonly auth: AuthService,
    private readonly router: Router,
    private readonly menuCtrl: MenuController,
  ) {}

  isActive(url: string): boolean {
    return this.router.url === url || this.router.url.startsWith(`${url}/`);
  }

  trackByTitle(_: number, item: MenuItem): string {
    return item.title;
  }

  async navigate(url: string): Promise<void> {
    await this.menuCtrl.close('teacher-menu');
    await this.router.navigateByUrl(url);
  }

  async logout(): Promise<void> {
    await this.menuCtrl.close('teacher-menu');
    await this.auth.signOut();
    await this.router.navigateByUrl('/landing');
  }
}
