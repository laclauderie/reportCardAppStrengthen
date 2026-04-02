import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TeacherGradebookPage } from './teacher-gradebook.page';

describe('TeacherGradebookPage', () => {
  let component: TeacherGradebookPage;
  let fixture: ComponentFixture<TeacherGradebookPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(TeacherGradebookPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
