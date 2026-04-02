import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EstablishmentsPage } from './establishments.page';

describe('EstablishmentsPage', () => {
  let component: EstablishmentsPage;
  let fixture: ComponentFixture<EstablishmentsPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(EstablishmentsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
