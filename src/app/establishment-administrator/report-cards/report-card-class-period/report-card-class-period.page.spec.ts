import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReportCardClassPeriodPage } from './report-card-class-period.page';

describe('ReportCardClassPeriodPage', () => {
  let component: ReportCardClassPeriodPage;
  let fixture: ComponentFixture<ReportCardClassPeriodPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(ReportCardClassPeriodPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
