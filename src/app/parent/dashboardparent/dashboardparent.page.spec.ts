import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DashboardparentPage } from './dashboardparent.page';

describe('DashboardparentPage', () => {
  let component: DashboardparentPage;
  let fixture: ComponentFixture<DashboardparentPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(DashboardparentPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
