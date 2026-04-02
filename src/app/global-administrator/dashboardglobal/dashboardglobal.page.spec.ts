import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DashboardglobalPage } from './dashboardglobal.page';

describe('DashboardglobalPage', () => {
  let component: DashboardglobalPage;
  let fixture: ComponentFixture<DashboardglobalPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(DashboardglobalPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
