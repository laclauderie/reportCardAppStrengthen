import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EstablishmentDetailPage } from './establishment-detail.page';

describe('EstablishmentDetailPage', () => {
  let component: EstablishmentDetailPage;
  let fixture: ComponentFixture<EstablishmentDetailPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(EstablishmentDetailPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
