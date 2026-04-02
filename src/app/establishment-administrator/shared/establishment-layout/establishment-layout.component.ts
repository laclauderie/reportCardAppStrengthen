import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, MenuController } from '@ionic/angular';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../services/auth.service';

type MenuItem = {
  title: string;
  url: string;
  icon: string;
  description: string;
  badge?: string;
  tone?: 'primary' | 'success' | 'warning' | 'medium' | 'tertiary';
  keywords?: string[];
};

type MenuGroup = {
  title: string;
  caption?: string;
  icon?: string;
  items: MenuItem[];
};

@Component({
  selector: 'app-establishment-layout',
  templateUrl: './establishment-layout.component.html',
  styleUrls: ['./establishment-layout.component.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule, RouterModule],
})
export class EstablishmentLayoutComponent {
  searchTerm = '';

  readonly groups: MenuGroup[] = [
    {
      title: 'Overview',
      caption: 'Daily control and school profile.',
      icon: 'home-outline',
      items: [
        {
          title: 'Dashboard',
          url: '/establishment-admin/dashboard',
          icon: 'grid-outline',
          description: 'Open the main control page and see the most urgent actions.',
          badge: 'Start',
          tone: 'primary',
          keywords: ['home', 'overview', 'start', 'summary'],
        },
        {
          title: 'Establishment profile',
          url: '/establishment-admin/establishment-detail',
          icon: 'business-outline',
          description: 'Edit school identity, contacts, city, and education system.',
          tone: 'medium',
          keywords: ['school', 'profile', 'identity', 'contact'],
        },
      ],
    },
    {
      title: 'Academic setup',
      caption: 'Build the school structure first.',
      icon: 'library-outline',
      items: [
        {
          title: 'Academic years',
          url: '/establishment-admin/academic-years',
          icon: 'calendar-clear-outline',
          description: 'Create and manage school years.',
          keywords: ['year', 'session'],
        },
        {
          title: 'Academic periods',
          url: '/establishment-admin/academic-periods',
          icon: 'albums-outline',
          description: 'Manage terms, semesters, trimesters, or sequences.',
          keywords: ['term', 'semester', 'trimester', 'sequence'],
        },
        {
          title: 'Grade levels',
          url: '/establishment-admin/grade-levels',
          icon: 'layers-outline',
          description: 'Configure levels such as Form 1, CM2, or Terminale.',
          keywords: ['levels', 'classes', 'grades'],
        },
        {
          title: 'Subjects',
          url: '/establishment-admin/subjects',
          icon: 'book-outline',
          description: 'Maintain the subject catalog used by the school.',
          keywords: ['courses', 'curriculum'],
        },
        {
          title: 'Grades & subjects',
          url: '/establishment-admin/grades-subjects',
          icon: 'git-network-outline',
          description: 'Attach subjects and coefficients to levels.',
          badge: 'Core',
          tone: 'success',
          keywords: ['coefficients', 'mapping', 'curriculum'],
        },
        {
          title: 'Classes',
          url: '/establishment-admin/classes',
          icon: 'school-outline',
          description: 'Create classes and organize teaching groups.',
          keywords: ['classroom', 'group'],
        },
      ],
    },
    {
      title: 'People',
      caption: 'Register users and operational access.',
      icon: 'people-outline',
      items: [
        {
          title: 'Teachers',
          url: '/establishment-admin/teachers',
          icon: 'person-workspace-outline',
          description: 'Manage teacher records and assignments.',
          keywords: ['staff', 'teaching'],
        },
        {
          title: 'Students',
          url: '/establishment-admin/students',
          icon: 'person-outline',
          description: 'Enroll students and attach them to classes.',
          keywords: ['learners', 'pupils'],
        },
        {
          title: 'Parents',
          url: '/establishment-admin/parents',
          icon: 'people-circle-outline',
          description: 'Register parents and link them to children.',
          keywords: ['guardians', 'family'],
        },
      ],
    },
    {
      title: 'Operations',
      caption: 'Daily admin work for timetable and grade workflow.',
      icon: 'settings-outline',
      items: [
        {
          title: 'Timetable setup',
          url: '/establishment-admin/timetable-setup',
          icon: 'calendar-outline',
          description: 'Create timetable slots and progressively assign teachers.',
          badge: 'Planning',
          tone: 'warning',
          keywords: ['schedule', 'planning', 'periods'],
        },
        {
          title: 'Grade entry control',
          url: '/establishment-admin/grade-entry-control',
          icon: 'create-outline',
          description: 'Authorize or block teacher grade entry by scope.',
          badge: 'Control',
          tone: 'warning',
          keywords: ['marks', 'scores', 'permissions'],
        },
        {
          title: 'Attendance',
          url: '/establishment-admin/attendance/class-period',
          icon: 'checkmark-done-outline',
          description: 'Track attendance by class and period.',
          keywords: ['presence', 'absence'],
        },
        {
          title: 'Conduct',
          url: '/establishment-admin/conduct/class-period',
          icon: 'shield-checkmark-outline',
          description: 'Manage conduct and behavior records.',
          keywords: ['discipline', 'behavior'],
        },
        {
          title: 'Report cards',
          url: '/establishment-admin/report-cards',
          icon: 'document-text-outline',
          description: 'Generate, preview, finalize, and publish report cards.',
          badge: 'Publish',
          tone: 'success',
          keywords: ['bulletin', 'results', 'publication'],
        },
      ],
    },
  ];

  readonly quickActions: MenuItem[] = [
    {
      title: 'Dashboard',
      url: '/establishment-admin/dashboard',
      icon: 'grid-outline',
      description: 'See priorities now.',
      tone: 'primary',
    },
    {
      title: 'Classes',
      url: '/establishment-admin/classes',
      icon: 'school-outline',
      description: 'Open class workspace.',
      tone: 'primary',
    },
    {
      title: 'Timetable setup',
      url: '/establishment-admin/timetable-setup',
      icon: 'calendar-outline',
      description: 'Open planning.',
      tone: 'warning',
    },
    {
      title: 'Report cards',
      url: '/establishment-admin/report-cards',
      icon: 'document-text-outline',
      description: 'Open publication flow.',
      tone: 'success',
    },
  ];

  constructor(
    private readonly auth: AuthService,
    private readonly router: Router,
    private readonly menuCtrl: MenuController,
  ) {}

  get filteredGroups(): MenuGroup[] {
    const query = this.searchTerm.trim().toLowerCase();
    if (!query) {
      return this.groups;
    }

    return this.groups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => this.matchesQuery(item, query)),
      }))
      .filter((group) => group.items.length > 0);
  }

  isActive(url: string): boolean {
    return this.router.url === url || this.router.url.startsWith(url + '/');
  }

  isGroupActive(group: MenuGroup): boolean {
    return group.items.some((item) => this.isActive(item.url));
  }

  onSearch(event: Event): void {
    const target = event.target as any;
    this.searchTerm = String(target && target.value ? target.value : '').trim();
  }

  clearSearch(): void {
    this.searchTerm = '';
  }

  trackByTitle(_: number, item: MenuItem): string {
    return item.title;
  }

  async navigate(url: string): Promise<void> {
    await this.menuCtrl.close('ea-menu');
    await this.router.navigateByUrl(url);
  }

  async logout(): Promise<void> {
    await this.menuCtrl.close('ea-menu');
    await this.auth.signOut();
    await this.router.navigateByUrl('/landing');
  }

  private matchesQuery(item: MenuItem, query: string): boolean {
    const haystack = [item.title, item.description, ...(item.keywords ?? [])]
      .join(' ')
      .toLowerCase();
    return haystack.includes(query);
  }
}
