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
  selector: 'app-parent-layout',
  templateUrl: './parent-layout.component.html',
  styleUrls: ['./parent-layout.component.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule, RouterModule],
})
export class ParentLayoutComponent {
  readonly primaryItems: MenuItem[] = [
    {
      title: 'Dashboard',
      url: '/parent/dashboard',
      icon: 'speedometer-outline',
      note: 'See linked children, visible timetable information, and family academic updates.',
    },
    {
      title: 'Report cards',
      url: '/parent/report-cards',
      icon: 'document-text-outline',
      note: 'Open only published report cards for linked children.',
      badge: 'Published',
    },
  ];

  readonly supportItems: MenuItem[] = [
    {
      title: 'Pending approval',
      url: '/parent/pending-approval',
      icon: 'hourglass-outline',
      note: 'Use this page only if your parent account still needs review.',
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
    await this.menuCtrl.close('parent-menu');
    await this.router.navigateByUrl(url);
  }

  async logout(): Promise<void> {
    await this.menuCtrl.close('parent-menu');
    await this.auth.signOut();
    await this.router.navigateByUrl('/landing');
  }
}
