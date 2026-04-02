import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DashboardstudentPage } from './dashboardstudent.page';

describe('DashboardstudentPage', () => {
  let component: DashboardstudentPage;
  let fixture: ComponentFixture<DashboardstudentPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(DashboardstudentPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
