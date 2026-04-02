import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AcademicYearListPage } from './academic-year-list.page';

describe('AcademicYearListPage', () => {
  let component: AcademicYearListPage;
  let fixture: ComponentFixture<AcademicYearListPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(AcademicYearListPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
