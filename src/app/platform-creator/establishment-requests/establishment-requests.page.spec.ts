import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EstablishmentRequestsPage } from './establishment-requests.page';

describe('EstablishmentRequestsPage', () => {
  let component: EstablishmentRequestsPage;
  let fixture: ComponentFixture<EstablishmentRequestsPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(EstablishmentRequestsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
