import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ClaimEstablishmentAdminPage } from './claim-establishment-admin.page';

describe('ClaimEstablishmentAdminPage', () => {
  let component: ClaimEstablishmentAdminPage;
  let fixture: ComponentFixture<ClaimEstablishmentAdminPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(ClaimEstablishmentAdminPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
