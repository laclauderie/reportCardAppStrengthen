import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GlobalAdminsPage } from './global-admins.page';

describe('GlobalAdminsPage', () => {
  let component: GlobalAdminsPage;
  let fixture: ComponentFixture<GlobalAdminsPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(GlobalAdminsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
