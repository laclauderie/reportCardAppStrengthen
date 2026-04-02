import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { GlobalAdminLayoutComponent } from './global-admin-layout.component';

describe('GlobalAdminLayoutComponent', () => {
  let component: GlobalAdminLayoutComponent;
  let fixture: ComponentFixture<GlobalAdminLayoutComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [GlobalAdminLayoutComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(GlobalAdminLayoutComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
