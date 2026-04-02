import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TeacherGradeEntryPage } from './teacher-grade-entry.page';

describe('TeacherGradeEntryPage', () => {
  let component: TeacherGradeEntryPage;
  let fixture: ComponentFixture<TeacherGradeEntryPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(TeacherGradeEntryPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
