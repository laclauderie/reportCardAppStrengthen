import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AttendanceClassPeriodPage } from './attendance-class-period.page';

describe('AttendanceClassPeriodPage', () => {
  let component: AttendanceClassPeriodPage;
  let fixture: ComponentFixture<AttendanceClassPeriodPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(AttendanceClassPeriodPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
