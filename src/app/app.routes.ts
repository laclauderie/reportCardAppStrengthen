import { Routes } from '@angular/router';
import { establishmentAdminGuard } from './guards/establishment-admin-guard';
import { globalAdminGuard } from './guards/global-admin.guard';
import { parentGuard } from './guards/parent-guard';
import { platformCreatorGuard } from './guards/platform-creator.guard';
import { studentGuard } from './guards/student-guard';
import { teacherGuard } from './guards/teacher-guard';

const publicRoutes: Routes = [
  { path: '', redirectTo: 'landing', pathMatch: 'full' },
  { path: 'home', redirectTo: 'landing', pathMatch: 'full' },
  {
    path: 'landing',
    loadComponent: () => import('./public/landing/landing.page').then((m) => m.LandingPage),
  },
  {
    path: 'login',
    loadComponent: () => import('./public/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'register',
    loadComponent: () => import('./public/register/register.page').then((m) => m.RegisterPage),
  },
  {
    path: 'request-establishment',
    loadComponent: () =>
      import('./public/request-establishment/request-establishment.page').then(
        (m) => m.RequestEstablishmentPage
      ),
  },
  { path: 'public/request-establishment', redirectTo: 'request-establishment', pathMatch: 'full' },
  {
    path: 'about',
    loadComponent: () => import('./public/about/about.page').then((m) => m.AboutPage),
  },
  {
    path: 'contact',
    loadComponent: () => import('./public/contact/contact.page').then((m) => m.ContactPage),
  },
  {
    path: 'reset-password',
    loadComponent: () =>
      import('./public/reset-password/reset-password.page').then((m) => m.ResetPasswordPage),
  },
  {
    path: 'change-password',
    loadComponent: () =>
      import('./public/change-password/change-password.page').then((m) => m.ChangePasswordPage),
  },
];

const claimRoutes: Routes = [
  {
    path: 'claim/admin-global',
    loadComponent: () =>
      import('./public/claim-admin-global/claim-admin-global.page').then(
        (m) => m.ClaimAdminGlobalPage
      ),
  },
  { path: 'public/claim-admin-global', redirectTo: 'claim/admin-global', pathMatch: 'full' },
  {
    path: 'claim/establishment-admin',
    loadComponent: () =>
      import('./public/claim-establishment-admin/claim-establishment-admin.page').then(
        (m) => m.ClaimEstablishmentAdminPage
      ),
  },
  { path: 'claim/admin-establishment', redirectTo: 'claim/establishment-admin', pathMatch: 'full' },
  {
    path: 'claim/teacher',
    loadComponent: () =>
      import('./public/claim-teacher/claim-teacher.page').then((m) => m.ClaimTeacherPage),
  },
  {
    path: 'claim/student',
    loadComponent: () =>
      import('./public/claim-student/claim-student.page').then((m) => m.ClaimStudentPage),
  },
  {
    path: 'claim/student-account',
    loadComponent: () =>
      import('./public/claim-student-account/claim-student-account.page').then(
        (m) => m.ClaimStudentAccountPage
      ),
  },
  {
    path: 'claim/parent',
    loadComponent: () =>
      import('./public/claim-parent/claim-parent.page').then((m) => m.ClaimParentPage),
  },
];

const platformCreatorRoutes: Routes = [
  {
    path: 'platform-creator',
    canActivate: [platformCreatorGuard],
    loadComponent: () =>
      import('./platform-creator/shared/platform-creator-layout/platform-creator-layout.component').then(
        (m) => m.PlatformCreatorLayoutComponent
      ),
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./platform-creator/dashboardcreator/dashboardcreator.page').then(
            (m) => m.DashboardcreatorPage
          ),
      },
      {
        path: 'billing',
        loadComponent: () =>
          import('./platform-creator/billing/billing.page').then((m) => m.BillingPage),
      },
      {
        path: 'establishments',
        loadComponent: () =>
          import('./platform-creator/establishments/establishments.page').then(
            (m) => m.EstablishmentsPage
          ),
      },
      {
        path: 'global-admins',
        loadComponent: () =>
          import('./platform-creator/global-admins/global-admins.page').then(
            (m) => m.GlobalAdminsPage
          ),
      },
      {
        path: 'establishment-requests',
        loadComponent: () =>
          import('./platform-creator/establishment-requests/establishment-requests.page').then(
            (m) => m.EstablishmentRequestsPage
          ),
      },
      {
        path: 'recovery',
        loadComponent: () =>
          import('./platform-creator/recovery/recovery.page').then((m) => m.RecoveryPage),
      },
    ],
  },
];

const globalAdminRoutes: Routes = [
  {
    path: 'global-admin',
    canActivate: [globalAdminGuard],
    loadComponent: () =>
      import('./global-administrator/shared/global-admin-layout/global-admin-layout.component').then(
        (m) => m.GlobalAdminLayoutComponent
      ),
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./global-administrator/dashboardglobal/dashboardglobal.page').then(
            (m) => m.DashboardglobalPage
          ),
      },
      {
        path: 'establishments',
        loadComponent: () =>
          import('./global-administrator/establishments/establishments.page').then(
            (m) => m.GlobalAdminEstablishmentsPage
          ),
      },
      {
        path: 'establishments/create',
        loadComponent: () =>
          import('./global-administrator/establishments/create/create.page').then(
            (m) => m.GlobalAdminEstablishmentCreatePage
          ),
      },
      {
        path: 'establishments/:id',
        loadComponent: () =>
          import('./global-administrator/establishments/detail/detail.page').then(
            (m) => m.GlobalAdminEstablishmentDetailPage
          ),
      },
      {
        path: 'billing',
        loadComponent: () =>
          import('./global-administrator/billing/billing.page').then(
            (m) => m.GlobalAdminBillingPage
          ),
      },
      {
        path: 'invites',
        loadComponent: () =>
          import('./global-administrator/invites/invites.page').then(
            (m) => m.GlobalAdminInvitesPage
          ),
      },
    ],
  },
];

const establishmentAdminChildren: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./establishment-administrator/dashboardestablishment/dashboardestablishment.page').then(
        (m) => m.DashboardestablishmentPage
      ),
  },
  {
    path: 'establishment-detail',
    loadComponent: () =>
      import(
        './establishment-administrator/dashboardestablishment/establishment-detail/establishment-detail.page'
      ).then((m) => m.EstablishmentDetailPage),
  },
  {
    path: 'academic-management',
    loadComponent: () =>
      import(
        './establishment-administrator/academic-management/grades-subjects/grades-subjects.page'
      ).then((m) => m.GradesSubjectsPage),
  },
  {
    path: 'academic-management/setup-wizard',
    loadComponent: () =>
      import(
        './establishment-administrator/academic-management/setup-wizard/setup-wizard.page'
      ).then((m) => m.SetupWizardPage),
  },
  {
    path: 'academic-years',
    loadComponent: () =>
      import(
        './establishment-administrator/academic-management/academic-year-list/academic-year-list.page'
      ).then((m) => m.AcademicYearListPage),
  },
  {
    path: 'academic-years/create',
    loadComponent: () =>
      import(
        './establishment-administrator/academic-management/academic-year-create/academic-year-create.page'
      ).then((m) => m.AcademicYearCreatePage),
  },
  {
    path: 'academic-years/:id',
    loadComponent: () =>
      import(
        './establishment-administrator/academic-management/academic-year-detail/academic-year-detail.page'
      ).then((m) => m.AcademicYearDetailPage),
  },
  {
    path: 'academic-periods',
    loadComponent: () =>
      import(
        './establishment-administrator/academic-management/academic-period-list/academic-period-list.page'
      ).then((m) => m.AcademicPeriodListPage),
  },
  {
    path: 'academic-periods/create',
    loadComponent: () =>
      import(
        './establishment-administrator/academic-management/academic-period-create/academic-period-create.page'
      ).then((m) => m.AcademicPeriodCreatePage),
  },
  {
    path: 'academic-periods/:id',
    loadComponent: () =>
      import(
        './establishment-administrator/academic-management/academic-period-detail/academic-period-detail.page'
      ).then((m) => m.AcademicPeriodDetailPage),
  },
  {
    path: 'grades-subjects',
    loadComponent: () =>
      import('./establishment-administrator/academic-management/grades-subjects/list/list.page').then(
        (m) => m.ListPage
      ),
  },
  {
    path: 'grades-subjects/:id',
    loadComponent: () =>
      import('./establishment-administrator/academic-management/grades-subjects/detail/detail.page').then(
        (m) => m.DetailPage
      ),
  },
  {
    path: 'grade-levels',
    loadComponent: () =>
      import(
        './establishment-administrator/academic-management/grade-level-list/grade-level-list.page'
      ).then((m) => m.GradeLevelListPage),
  },
  {
    path: 'grade-levels/create',
    loadComponent: () =>
      import(
        './establishment-administrator/academic-management/grade-level-create/grade-level-create.page'
      ).then((m) => m.GradeLevelCreatePage),
  },
  {
    path: 'grade-levels/:id',
    loadComponent: () =>
      import(
        './establishment-administrator/academic-management/grade-level-detail/grade-level-detail.page'
      ).then((m) => m.GradeLevelDetailPage),
  },
  {
    path: 'grade-levels/:id/subjects',
    loadComponent: () =>
      import(
        './establishment-administrator/academic-management/grade-level-subject-assignment/grade-level-subject-assignment.page'
      ).then((m) => m.GradeLevelSubjectAssignmentPage),
  },
  {
    path: 'subjects',
    loadComponent: () =>
      import('./establishment-administrator/academic-management/subject-list/subject-list.page').then(
        (m) => m.SubjectListPage
      ),
  },
  {
    path: 'subjects/create',
    loadComponent: () =>
      import(
        './establishment-administrator/academic-management/subject-create/subject-create.page'
      ).then((m) => m.SubjectCreatePage),
  },
  {
    path: 'subjects/:id',
    loadComponent: () =>
      import(
        './establishment-administrator/academic-management/subject-detail/subject-detail.page'
      ).then((m) => m.SubjectDetailPage),
  },
  {
    path: 'classes',
    loadComponent: () =>
      import('./establishment-administrator/class-management/class-list/class-list.component').then(
        (m) => m.ClassListComponent
      ),
  },
  {
    path: 'classes/create',
    loadComponent: () =>
      import('./establishment-administrator/class-management/class-create/class-create.component').then(
        (m) => m.ClassCreateComponent
      ),
  },
  {
    path: 'classes/:id',
    loadComponent: () =>
      import('./establishment-administrator/class-management/class-detail/class-detail.component').then(
        (m) => m.ClassDetailComponent
      ),
  },
  {
    path: 'classes/:id/edit',
    loadComponent: () =>
      import('./establishment-administrator/class-management/class-edit/class-edit.component').then(
        (m) => m.ClassEditComponent
      ),
  },
  {
    path: 'timetable-setup',
    loadComponent: () =>
      import('./establishment-administrator/timetable-setup/timetable-setup.page').then(
        (m) => m.TimetableSetupPage
      ),
  },
  {
    path: 'teachers',
    loadComponent: () =>
      import('./establishment-administrator/teachers/teacher-list/teacher-list.component').then(
        (m) => m.TeacherListComponent
      ),
  },
  {
    path: 'teachers/import',
    loadComponent: () =>
      import('./establishment-administrator/teachers/teacher-import/teacher-import.component').then(
        (m) => m.TeacherImportComponent
      ),
  },
  {
    path: 'teachers/:id',
    loadComponent: () =>
      import('./establishment-administrator/teachers/teacher-detail/teacher-detail.component').then(
        (m) => m.TeacherDetailComponent
      ),
  },
  {
    path: 'students',
    children: [
      {
        path: '',
        loadComponent: () =>
          import(
            './establishment-administrator/features/student-management/components/student-list/student-list.component'
          ).then((m) => m.StudentListComponent),
      },
      {
        path: 'import',
        loadComponent: () =>
          import(
            './establishment-administrator/features/student-management/components/student-import/student-import.component'
          ).then((m) => m.StudentImportComponent),
      },
      {
        path: ':id',
        loadComponent: () =>
          import(
            './establishment-administrator/features/student-management/components/student-detail/student-detail.component'
          ).then((m) => m.StudentDetailComponent),
      },
    ],
  },
  {
    path: 'parents',
    children: [
      {
        path: '',
        loadComponent: () =>
          import(
            './establishment-administrator/features/parent-management/components/parent-list/parent-list.component'
          ).then((m) => m.ParentListComponent),
      },
      {
        path: 'import',
        loadComponent: () =>
          import(
            './establishment-administrator/features/parent-management/components/parent-import/parent-import.component'
          ).then((m) => m.ParentImportComponent),
      },
      {
        path: ':id',
        loadComponent: () =>
          import(
            './establishment-administrator/features/parent-management/components/parent-detail/parent-detail.component'
          ).then((m) => m.ParentDetailComponent),
      },
    ],
  },
  {
    path: 'grade-entry-control',
    loadComponent: () =>
      import(
        './establishment-administrator/grade-entry-control/grade-entry-control/grade-entry-control.page'
      ).then((m) => m.GradeEntryControlPage),
  },
  {
    path: 'attendance/class-period',
    loadComponent: () =>
      import(
        './establishment-administrator/attendance/attendance-class-period/attendance-class-period.page'
      ).then((m) => m.AttendanceClassPeriodPage),
  },
  {
    path: 'conduct/class-period',
    loadComponent: () =>
      import(
        './establishment-administrator/conduct/conduct-class-period/conduct-class-period.page'
      ).then((m) => m.ConductClassPeriodPage),
  },
  {
    path: 'report-cards',
    loadComponent: () =>
      import(
        './establishment-administrator/report-cards/report-card-dashboard/report-card-dashboard.page'
      ).then((m) => m.ReportCardDashboardPage),
  },
  {
    path: 'report-cards/class-period',
    loadComponent: () =>
      import(
        './establishment-administrator/report-cards/report-card-class-period/report-card-class-period.page'
      ).then((m) => m.ReportCardClassPeriodPage),
  },
  {
    path: 'report-cards/finalize',
    loadComponent: () =>
      import(
        './establishment-administrator/report-cards/report-card-finalize/report-card-finalize.page'
      ).then((m) => m.ReportCardFinalizePage),
  },
  {
    path: 'report-cards/student-preview',
    loadComponent: () =>
      import(
        './establishment-administrator/report-cards/report-card-student-preview/report-card-student-preview.page'
      ).then((m) => m.ReportCardStudentPreviewPage),
  },
];

const establishmentAdminRoutes: Routes = [
  {
    path: 'establishment-admin',
    canActivate: [establishmentAdminGuard],
    loadComponent: () =>
      import(
        './establishment-administrator/shared/establishment-layout/establishment-layout.component'
      ).then((m) => m.EstablishmentLayoutComponent),
    children: establishmentAdminChildren,
  },
];

const teacherRoutes: Routes = [
  {
    path: 'teacher',
    canActivate: [teacherGuard],
    loadComponent: () =>
      import('./teacher/shared/teacher-layout/teacher-layout.component').then(
        (m) => m.TeacherLayoutComponent
      ),
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./teacher/dashboardteacher/dashboardteacher.page').then(
            (m) => m.DashboardteacherPage
          ),
      },
      {
        path: 'classes',
        loadComponent: () =>
          import('./teacher/teacher-classes/teacher-classes.page').then((m) => m.TeacherClassesPage),
      },
      {
        path: 'gradebook',
        loadComponent: () =>
          import('./teacher/gradebook/teacher-gradebook/teacher-gradebook.page').then(
            (m) => m.TeacherGradebookPage
          ),
      },
      {
        path: 'grade-entry',
        loadComponent: () =>
          import('./teacher/gradebook/teacher-grade-entry/teacher-grade-entry.page').then(
            (m) => m.TeacherGradeEntryPage
          ),
      },
      {
        path: 'timetable',
        loadComponent: () =>
          import('./teacher/timetable/teacher-timetable/teacher-timetable.page').then(
            (m) => m.TeacherTimetablePage
          ),
      },
      {
        path: 'pending-approval',
        loadComponent: () =>
          import('./teacher/pending-approval/pending-approval.page').then(
            (m) => m.PendingApprovalPage
          ),
      },
    ],
  },
];

const studentRoutes: Routes = [
  {
    path: 'student',
    canActivate: [studentGuard],
    loadComponent: () =>
      import('./student/shared/student-layout/student-layout.component').then(
        (m) => m.StudentLayoutComponent
      ),
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./student/dashboardstudent/dashboardstudent.page').then(
            (m) => m.DashboardstudentPage
          ),
      },
      {
        path: 'report-cards',
        loadComponent: () =>
          import('./student/report-cards/student-report-cards/student-report-cards.component').then(
            (m) => m.StudentReportCardsComponent
          ),
      },
      {
        path: 'report-cards/view',
        loadComponent: () =>
          import('./student/report-cards/student-report-card-view/student-report-card-view.component').then(
            (m) => m.StudentReportCardViewComponent
          ),
      },
      {
        path: 'timetable',
        loadComponent: () =>
          import('./student/timetable/student-timetable/student-timetable.page').then(
            (m) => m.StudentTimetablePage
          ),
      },
      {
        path: 'pending-approval',
        loadComponent: () =>
          import('./student/pending-approval/pending-approval.page').then(
            (m) => m.PendingApprovalPage
          ),
      },
    ],
  },
];

const parentRoutes: Routes = [
  {
    path: 'parent',
    canActivate: [parentGuard],
    loadComponent: () =>
      import('./parent/shared/parent-layout/parent-layout.component').then(
        (m) => m.ParentLayoutComponent
      ),
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./parent/dashboardparent/dashboardparent.page').then(
            (m) => m.DashboardparentPage
          ),
      },
      {
        path: 'report-cards',
        loadComponent: () =>
          import('./parent/report-cards/parent-report-cards/parent-report-cards.component').then(
            (m) => m.ParentReportCardsComponent
          ),
      },
      {
        path: 'report-cards/view',
        loadComponent: () =>
          import('./parent/report-cards/parent-report-card-view/parent-report-card-view.component').then(
            (m) => m.ParentReportCardViewComponent
          ),
      },
      {
        path: 'pending-approval',
        loadComponent: () =>
          import('./parent/pending-approval/pending-approval.page').then(
            (m) => m.PendingApprovalPage
          ),
      },
    ],
  },
];

const legacyRedirects: Routes = [
  { path: 'establishment-administrator', redirectTo: 'establishment-admin', pathMatch: 'full' },
  { path: 'establishment-administrator/dashboard', redirectTo: 'establishment-admin/dashboard', pathMatch: 'full' },
  {
    path: 'establishment-administrator/establishment-detail',
    redirectTo: 'establishment-admin/establishment-detail',
    pathMatch: 'full',
  },
  {
    path: 'establishment-administrator/academic-management',
    redirectTo: 'establishment-admin/academic-management',
    pathMatch: 'full',
  },
  {
    path: 'establishment-administrator/academic-management/setup-wizard',
    redirectTo: 'establishment-admin/academic-management/setup-wizard',
    pathMatch: 'full',
  },
  { path: 'establishment-administrator/academic-years', redirectTo: 'establishment-admin/academic-years', pathMatch: 'full' },
  { path: 'establishment-administrator/academic-years/create', redirectTo: 'establishment-admin/academic-years/create', pathMatch: 'full' },
  { path: 'establishment-administrator/academic-periods', redirectTo: 'establishment-admin/academic-periods', pathMatch: 'full' },
  { path: 'establishment-administrator/academic-periods/create', redirectTo: 'establishment-admin/academic-periods/create', pathMatch: 'full' },
  { path: 'establishment-administrator/grade-levels', redirectTo: 'establishment-admin/grade-levels', pathMatch: 'full' },
  { path: 'establishment-administrator/grade-levels/create', redirectTo: 'establishment-admin/grade-levels/create', pathMatch: 'full' },
  { path: 'establishment-administrator/subjects', redirectTo: 'establishment-admin/subjects', pathMatch: 'full' },
  { path: 'establishment-administrator/subjects/create', redirectTo: 'establishment-admin/subjects/create', pathMatch: 'full' },
  {
    path: 'establishment-administrator/grade-levels/:id/subjects',
    redirectTo: 'establishment-admin/grade-levels/:id/subjects',
    pathMatch: 'full',
  },
  { path: 'grade-level-create', redirectTo: 'establishment-admin/grade-levels/create', pathMatch: 'full' },
  { path: 'grade-levels/:id/subjects', redirectTo: 'establishment-admin/grade-levels/:id/subjects', pathMatch: 'full' },
  { path: 'establishment-detail', redirectTo: 'establishment-admin/establishment-detail', pathMatch: 'full' },
  { path: 'list', redirectTo: 'establishment-admin/grades-subjects', pathMatch: 'full' },
  { path: 'detail', redirectTo: 'establishment-admin/grades-subjects', pathMatch: 'full' },
  { path: 'teacher-timetable', redirectTo: 'teacher/timetable', pathMatch: 'full' },
  { path: 'student-timetable', redirectTo: 'student/timetable', pathMatch: 'full' },
];

export const routes: Routes = [
  ...publicRoutes,
  ...claimRoutes,
  ...platformCreatorRoutes,
  ...globalAdminRoutes,
  ...establishmentAdminRoutes,
  ...teacherRoutes,
  ...studentRoutes,
  ...parentRoutes,
  ...legacyRedirects,
  { path: '**', redirectTo: 'landing' },
];
