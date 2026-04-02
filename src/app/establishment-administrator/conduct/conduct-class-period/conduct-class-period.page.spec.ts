import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConductClassPeriodPage } from './conduct-class-period.page';

describe('ConductClassPeriodPage', () => {
  let component: ConductClassPeriodPage;
  let fixture: ComponentFixture<ConductClassPeriodPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(ConductClassPeriodPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
