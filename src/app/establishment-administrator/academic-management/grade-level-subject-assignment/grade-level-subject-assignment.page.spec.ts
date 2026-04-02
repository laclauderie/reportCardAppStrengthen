import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GradeLevelSubjectAssignmentPage } from './grade-level-subject-assignment.page';

describe('GradeLevelSubjectAssignmentPage', () => {
  let component: GradeLevelSubjectAssignmentPage;
  let fixture: ComponentFixture<GradeLevelSubjectAssignmentPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(GradeLevelSubjectAssignmentPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
