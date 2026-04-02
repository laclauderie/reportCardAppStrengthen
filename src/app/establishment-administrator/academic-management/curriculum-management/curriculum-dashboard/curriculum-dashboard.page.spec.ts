import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CurriculumDashboardPage } from './curriculum-dashboard.page';

describe('CurriculumDashboardPage', () => {
  let component: CurriculumDashboardPage;
  let fixture: ComponentFixture<CurriculumDashboardPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(CurriculumDashboardPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
