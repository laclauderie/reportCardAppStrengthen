import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { TeacherImportComponent } from './teacher-import.component';

describe('TeacherImportComponent', () => {
  let component: TeacherImportComponent;
  let fixture: ComponentFixture<TeacherImportComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [TeacherImportComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TeacherImportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
