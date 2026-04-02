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
};

@Component({
  selector: 'app-student-layout',
  templateUrl: './student-layout.component.html',
  styleUrls: ['./student-layout.component.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule, RouterModule],
})
export class StudentLayoutComponent {
  readonly primaryItems: MenuItem[] = [
    {
      title: 'Dashboard',
      url: '/student/dashboard',
      icon: 'speedometer-outline',
      note: 'See class, timetable, and the latest published academic summary.',
    },
    {
      title: 'Report cards',
      url: '/student/report-cards',
      icon: 'document-text-outline',
      note: 'Open only published report cards and subject details.',
      badge: 'Published',
    },
  ];

  readonly supportItems: MenuItem[] = [
    {
      title: 'Pending approval',
      url: '/student/pending-approval',
      icon: 'hourglass-outline',
      note: 'Use this page only if your account still needs validation.',
    },
  ];

  constructor(
    private readonly auth: AuthService,
    private readonly router: Router,
    private readonly menuCtrl: MenuController,
  ) {}

  isActive(url: string): boolean {
    return this.router.url === url || this.router.url.startsWith(`${url}/`);
  }

  async navigate(url: string): Promise<void> {
    await this.menuCtrl.close('student-menu');
    await this.router.navigateByUrl(url);
  }

  async logout(): Promise<void> {
    await this.menuCtrl.close('student-menu');
    await this.auth.signOut();
    await this.router.navigateByUrl('/landing');
  }
}
