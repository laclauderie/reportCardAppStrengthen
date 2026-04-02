import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReportCardDashboardPage } from './report-card-dashboard.page';

describe('ReportCardDashboardPage', () => {
  let component: ReportCardDashboardPage;
  let fixture: ComponentFixture<ReportCardDashboardPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(ReportCardDashboardPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
