import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ClaimTeacherPage } from './claim-teacher.page';

describe('ClaimTeacherPage', () => {
  let component: ClaimTeacherPage;
  let fixture: ComponentFixture<ClaimTeacherPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(ClaimTeacherPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
