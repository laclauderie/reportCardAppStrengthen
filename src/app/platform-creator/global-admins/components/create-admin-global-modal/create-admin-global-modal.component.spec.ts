import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { CreateAdminGlobalModalComponent } from './create-admin-global-modal.component';

describe('CreateAdminGlobalModalComponent', () => {
  let component: CreateAdminGlobalModalComponent;
  let fixture: ComponentFixture<CreateAdminGlobalModalComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [CreateAdminGlobalModalComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(CreateAdminGlobalModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
