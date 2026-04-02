import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AcademicYearDetailPage } from './academic-year-detail.page';

describe('AcademicYearDetailPage', () => {
  let component: AcademicYearDetailPage;
  let fixture: ComponentFixture<AcademicYearDetailPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(AcademicYearDetailPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
