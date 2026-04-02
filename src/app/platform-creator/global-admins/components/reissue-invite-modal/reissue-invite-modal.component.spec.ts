import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { ReissueInviteModalComponent } from './reissue-invite-modal.component';

describe('ReissueInviteModalComponent', () => {
  let component: ReissueInviteModalComponent;
  let fixture: ComponentFixture<ReissueInviteModalComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [ReissueInviteModalComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ReissueInviteModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
