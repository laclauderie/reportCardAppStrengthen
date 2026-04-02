import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AcademicPeriodCreatePage } from './academic-period-create.page';

describe('AcademicPeriodCreatePage', () => {
  let component: AcademicPeriodCreatePage;
  let fixture: ComponentFixture<AcademicPeriodCreatePage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(AcademicPeriodCreatePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
