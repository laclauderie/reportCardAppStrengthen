import { ComponentFixture, TestBed } from '@angular/core/testing';
import { StudentTimetablePage } from './student-timetable.page';

describe('StudentTimetablePage', () => {
  let component: StudentTimetablePage;
  let fixture: ComponentFixture<StudentTimetablePage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(StudentTimetablePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
