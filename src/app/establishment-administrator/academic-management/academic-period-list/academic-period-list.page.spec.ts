import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AcademicPeriodListPage } from './academic-period-list.page';

describe('AcademicPeriodListPage', () => {
  let component: AcademicPeriodListPage;
  let fixture: ComponentFixture<AcademicPeriodListPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(AcademicPeriodListPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
