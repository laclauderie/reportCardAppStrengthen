import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TeacherTimetablePage } from './teacher-timetable.page';

describe('TeacherTimetablePage', () => {
  let component: TeacherTimetablePage;
  let fixture: ComponentFixture<TeacherTimetablePage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(TeacherTimetablePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
