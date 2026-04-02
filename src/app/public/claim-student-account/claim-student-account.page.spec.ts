import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ClaimStudentAccountPage } from './claim-student-account.page';

describe('ClaimStudentAccountPage', () => {
  let component: ClaimStudentAccountPage;
  let fixture: ComponentFixture<ClaimStudentAccountPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(ClaimStudentAccountPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
