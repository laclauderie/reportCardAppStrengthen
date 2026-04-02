import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RequestEstablishmentPage } from './request-establishment.page';

describe('RequestEstablishmentPage', () => {
  let component: RequestEstablishmentPage;
  let fixture: ComponentFixture<RequestEstablishmentPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(RequestEstablishmentPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
