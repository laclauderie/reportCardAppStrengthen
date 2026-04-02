import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { StudentImportComponent } from './student-import.component';

describe('StudentImportComponent', () => {
  let component: StudentImportComponent;
  let fixture: ComponentFixture<StudentImportComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [StudentImportComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(StudentImportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
