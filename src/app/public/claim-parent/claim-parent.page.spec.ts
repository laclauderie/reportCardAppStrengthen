import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ClaimParentPage } from './claim-parent.page';

describe('ClaimParentPage', () => {
  let component: ClaimParentPage;
  let fixture: ComponentFixture<ClaimParentPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(ClaimParentPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
