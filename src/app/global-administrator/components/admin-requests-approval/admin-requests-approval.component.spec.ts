import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { AdminRequestsApprovalComponent } from './admin-requests-approval.component';

describe('AdminRequestsApprovalComponent', () => {
  let component: AdminRequestsApprovalComponent;
  let fixture: ComponentFixture<AdminRequestsApprovalComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [AdminRequestsApprovalComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminRequestsApprovalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
