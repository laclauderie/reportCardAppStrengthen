import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DashboardcreatorPage } from './dashboardcreator.page';

describe('DashboardcreatorPage', () => {
  let component: DashboardcreatorPage;
  let fixture: ComponentFixture<DashboardcreatorPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(DashboardcreatorPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
