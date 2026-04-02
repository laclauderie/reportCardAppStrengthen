import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AcademicPeriodDetailPage } from './academic-period-detail.page';

describe('AcademicPeriodDetailPage', () => {
  let component: AcademicPeriodDetailPage;
  let fixture: ComponentFixture<AcademicPeriodDetailPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(AcademicPeriodDetailPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
