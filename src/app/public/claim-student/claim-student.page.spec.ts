import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ClaimStudentPage } from './claim-student.page';

describe('ClaimStudentPage', () => {
  let component: ClaimStudentPage;
  let fixture: ComponentFixture<ClaimStudentPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(ClaimStudentPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
