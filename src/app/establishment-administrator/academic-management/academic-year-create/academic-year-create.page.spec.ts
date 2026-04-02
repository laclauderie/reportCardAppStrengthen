import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AcademicYearCreatePage } from './academic-year-create.page';

describe('AcademicYearCreatePage', () => {
  let component: AcademicYearCreatePage;
  let fixture: ComponentFixture<AcademicYearCreatePage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(AcademicYearCreatePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
