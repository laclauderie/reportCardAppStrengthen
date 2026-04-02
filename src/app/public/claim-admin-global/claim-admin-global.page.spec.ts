import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ClaimAdminGlobalPage } from './claim-admin-global.page';

describe('ClaimAdminGlobalPage', () => {
  let component: ClaimAdminGlobalPage;
  let fixture: ComponentFixture<ClaimAdminGlobalPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(ClaimAdminGlobalPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
