import { Injectable, inject } from '@angular/core';
import { GradeLevelsService } from './grade-levels.service';
import { GradeLevelSubjectsService } from './grade-level-subjects.service';
import { SubjectsService } from './subjects.service';
import { GradeLevelRow } from '../config/grade-level.types';
import { SubjectRow } from '../config/subject.types';

export type GradeSubjectCoverageRow = {
  gradeLevel: GradeLevelRow;
  assignedSubjects: SubjectRow[];
  availableSubjects: SubjectRow[];
  assignedCount: number;
  availableCount: number;
  coverageStatus: 'empty' | 'partial' | 'ready';
};

@Injectable({
  providedIn: 'root',
})
export class GradesSubjectsService {
  private readonly gradeLevelsService = inject(GradeLevelsService);
  private readonly gradeLevelSubjectsService = inject(GradeLevelSubjectsService);
  private readonly subjectsService = inject(SubjectsService);

  async listCoverage(establishmentId?: string): Promise<GradeSubjectCoverageRow[]> {
    const [gradeLevels, subjects] = await Promise.all([
      this.gradeLevelsService.list(establishmentId),
      this.subjectsService.list(establishmentId),
    ]);

    const activeSubjects = (subjects ?? []).filter((row) => row.is_active !== false);

    const rows = await Promise.all(
      (gradeLevels ?? []).map(async (gradeLevel) => {
        const assignedSubjects = await this.gradeLevelSubjectsService.listAssignedSubjects(
          gradeLevel.id,
          establishmentId
        );
        const assignedIds = new Set(assignedSubjects.map((row) => row.id));
        const availableSubjects = activeSubjects.filter(
          (row) =>
            row.education_subsystem === gradeLevel.education_subsystem &&
            row.study_level === gradeLevel.study_level &&
            !assignedIds.has(row.id)
        );

        let coverageStatus: GradeSubjectCoverageRow['coverageStatus'] = 'ready';
        if (assignedSubjects.length === 0) coverageStatus = 'empty';
        else if (availableSubjects.length > 0) coverageStatus = 'partial';

        return {
          gradeLevel,
          assignedSubjects,
          availableSubjects,
          assignedCount: assignedSubjects.length,
          availableCount: availableSubjects.length,
          coverageStatus,
        } satisfies GradeSubjectCoverageRow;
      })
    );

    return rows.sort((a, b) => {
      const subsystemCompare = String(a.gradeLevel.education_subsystem ?? '').localeCompare(
        String(b.gradeLevel.education_subsystem ?? '')
      );
      if (subsystemCompare !== 0) return subsystemCompare;

      const studyLevelCompare = String(a.gradeLevel.study_level ?? '').localeCompare(
        String(b.gradeLevel.study_level ?? '')
      );
      if (studyLevelCompare !== 0) return studyLevelCompare;

      return String(a.gradeLevel.name ?? '').localeCompare(String(b.gradeLevel.name ?? ''));
    });
  }

  async getCoverageByGradeLevelId(id: string, establishmentId?: string): Promise<GradeSubjectCoverageRow | null> {
    const gradeLevel = await this.gradeLevelsService.getById(id, establishmentId);
    if (!gradeLevel) return null;

    const [assignedSubjects, availableSubjects] = await Promise.all([
      this.gradeLevelSubjectsService.listAssignedSubjects(id, establishmentId),
      this.gradeLevelSubjectsService.listAvailableSubjectsForGradeLevel(gradeLevel, establishmentId),
    ]);

    let coverageStatus: GradeSubjectCoverageRow['coverageStatus'] = 'ready';
    if (assignedSubjects.length === 0) coverageStatus = 'empty';
    else if (availableSubjects.length > 0) coverageStatus = 'partial';

    return {
      gradeLevel,
      assignedSubjects,
      availableSubjects,
      assignedCount: assignedSubjects.length,
      availableCount: availableSubjects.length,
      coverageStatus,
    };
  }
}
