import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { StudentReportCardViewComponent } from './student-report-card-view.component';

describe('StudentReportCardViewComponent', () => {
  let component: StudentReportCardViewComponent;
  let fixture: ComponentFixture<StudentReportCardViewComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [StudentReportCardViewComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(StudentReportCardViewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
