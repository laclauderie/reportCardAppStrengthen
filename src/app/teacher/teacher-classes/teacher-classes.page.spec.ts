import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TeacherClassesPage } from './teacher-classes.page';

describe('TeacherClassesPage', () => {
  let component: TeacherClassesPage;
  let fixture: ComponentFixture<TeacherClassesPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(TeacherClassesPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
