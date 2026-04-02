import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, MenuController } from '@ionic/angular';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../services/auth.service';

type MenuGroup = {
  title: string;
  items: Array<{ title: string; url: string; icon: string; disabled?: boolean }>;
};

@Component({
  selector: 'app-platform-creator-layout',
  standalone: true,
  imports: [CommonModule, IonicModule, RouterModule],
  templateUrl: './platform-creator-layout.component.html',
  styleUrls: ['./platform-creator-layout.component.scss'],
})
export class PlatformCreatorLayoutComponent {
  readonly groups: MenuGroup[] = [
    {
      title: 'Overview',
      items: [
        { title: 'Dashboard', url: '/platform-creator/dashboard', icon: 'speedometer-outline' },
      ],
    },
    {
      title: 'Approvals & people',
      items: [
        { title: 'Requests', url: '/platform-creator/establishment-requests', icon: 'mail-unread-outline' },
        { title: 'Establishments', url: '/platform-creator/establishments', icon: 'business-outline' },
        { title: 'Global Admins', url: '/platform-creator/global-admins', icon: 'people-outline' },
      ],
    },
    {
      title: 'Governance',
      items: [
        { title: 'Billing', url: '/platform-creator/billing', icon: 'card-outline' },
        { title: 'Recovery', url: '/platform-creator/recovery', icon: 'shield-checkmark-outline' },
      ],
    },
  ];

  constructor(
    private readonly auth: AuthService,
    private readonly router: Router,
    private readonly menuCtrl: MenuController,
  ) {}

  async navigate(url: string, disabled?: boolean) {
    if (disabled) {
      await this.menuCtrl.close('pc-menu');
      return;
    }
    await this.menuCtrl.close('pc-menu');
    await this.router.navigateByUrl(url);
  }

  async logout() {
    await this.menuCtrl.close('pc-menu');
    await this.auth.signOut();
    await this.router.navigateByUrl('/landing');
  }
}
