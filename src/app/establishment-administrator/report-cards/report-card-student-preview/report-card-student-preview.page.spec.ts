import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReportCardStudentPreviewPage } from './report-card-student-preview.page';

describe('ReportCardStudentPreviewPage', () => {
  let component: ReportCardStudentPreviewPage;
  let fixture: ComponentFixture<ReportCardStudentPreviewPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(ReportCardStudentPreviewPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
