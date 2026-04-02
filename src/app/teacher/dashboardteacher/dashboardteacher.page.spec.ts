import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DashboardteacherPage } from './dashboardteacher.page';

describe('DashboardteacherPage', () => {
  let component: DashboardteacherPage;
  let fixture: ComponentFixture<DashboardteacherPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(DashboardteacherPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
