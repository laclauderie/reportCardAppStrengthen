import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DashboardestablishmentPage } from './dashboardestablishment.page';

describe('DashboardestablishmentPage', () => {
  let component: DashboardestablishmentPage;
  let fixture: ComponentFixture<DashboardestablishmentPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(DashboardestablishmentPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
