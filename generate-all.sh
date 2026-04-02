#!/usr/bin/env bash
set -euo pipefail

if [ ! -f package.json ]; then
  echo "❌ Run from your Ionic project root (package.json not found)."
  exit 1
fi

# Pages (standalone)
ionic g page public/landing --standalone
ionic g page public/login --standalone
ionic g page public/register --standalone
ionic g page public/request-establishment --standalone
ionic g page public/about --standalone
ionic g page public/contact --standalone
ionic g page public/reset-password --standalone
ionic g page public/change-password --standalone
ionic g page public/claim-establishment-admin --standalone
ionic g page public/claim-teacher --standalone
ionic g page public/claim-student --standalone
ionic g page public/claim-student-account --standalone
ionic g page public/claim-parent --standalone

ionic g page platform-creator/dashboardcreator --standalone
ionic g page global-administrator/dashboardglobal --standalone
ionic g page establishment-administrator/dashboardestablishment --standalone
ionic g page teacher/dashboardteacher --standalone
ionic g page student/dashboardstudent --standalone
ionic g page parent/dashboardparent --standalone

ionic g page establishment-administrator/academic-management/academic-year-list --standalone
ionic g page establishment-administrator/academic-management/academic-year-detail --standalone
ionic g page establishment-administrator/academic-management/academic-year-create --standalone

ionic g page establishment-administrator/academic-management/academic-period-list --standalone
ionic g page establishment-administrator/academic-management/academic-period-detail --standalone
ionic g page establishment-administrator/academic-management/academic-period-create --standalone

ionic g page establishment-administrator/academic-management/grades-subjects --standalone

ionic g page establishment-administrator/academic-management/curriculum-management/curriculum-dashboard --standalone
ionic g page establishment-administrator/academic-management/curriculum-management/curriculum-class-editor --standalone

ionic g page establishment-administrator/attendance/attendance-class-period --standalone
ionic g page establishment-administrator/conduct/conduct-class-period --standalone
ionic g page establishment-administrator/grade-entry-control/grade-entry-control --standalone

ionic g page establishment-administrator/report-cards/report-card-dashboard --standalone
ionic g page establishment-administrator/report-cards/report-card-class-period --standalone
ionic g page establishment-administrator/report-cards/report-card-student-preview --standalone
ionic g page establishment-administrator/report-cards/report-card-finalize --standalone

ionic g page teacher/teacher-classes --standalone
ionic g page teacher/pending-approval --standalone
ionic g page teacher/gradebook/teacher-gradebook --standalone
ionic g page teacher/gradebook/teacher-grade-entry --standalone

ionic g page student/pending-approval --standalone
ionic g page parent/pending-approval --standalone

# Components (standalone)
ionic g component establishment-administrator/shared/establishment-layout --standalone
ionic g component teacher/shared/teacher-layout --standalone
ionic g component global-administrator/shared/global-admin-layout --standalone
ionic g component platform-creator/shared/platform-creator-layout --standalone

ionic g component global-administrator/components/admin-requests-approval --standalone

ionic g component establishment-administrator/class-management/class-list --standalone
ionic g component establishment-administrator/class-management/class-detail --standalone
ionic g component establishment-administrator/class-management/class-create --standalone
ionic g component establishment-administrator/class-management/class-edit --standalone

ionic g component establishment-administrator/teachers/teacher-list --standalone
ionic g component establishment-administrator/teachers/teacher-detail --standalone
ionic g component establishment-administrator/teachers/teacher-import --standalone

ionic g component establishment-administrator/features/student-management/components/student-list --standalone
ionic g component establishment-administrator/features/student-management/components/student-detail --standalone
ionic g component establishment-administrator/features/student-management/components/student-import --standalone

ionic g component establishment-administrator/features/parent-management/components/parent-list --standalone
ionic g component establishment-administrator/features/parent-management/components/parent-detail --standalone
ionic g component establishment-administrator/features/parent-management/components/parent-import --standalone

ionic g component student/report-cards/student-report-cards --standalone
ionic g component student/report-cards/student-report-card-view --standalone

ionic g component parent/report-cards/parent-report-cards --standalone
ionic g component parent/report-cards/parent-report-card-view --standalone

# Services
ionic g service services/supabase
ionic g service services/supabase-functions
ionic g service services/auth

ionic g service services/academic-year
ionic g service services/academic-period
ionic g service services/academic-setup-flow

ionic g service services/classes
ionic g service services/grades-subjects
ionic g service services/grade-subjects-check

ionic g service services/teachers
ionic g service services/teacher-utils
ionic g service services/students
ionic g service services/parents

# Guards (may prompt - choose CanActivate only)
ionic g guard guards/auth
ionic g guard guards/role
ionic g guard guards/first-login

echo "✅ All generated successfully."
