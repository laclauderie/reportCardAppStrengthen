import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { EditScopesModalComponent } from './edit-scopes-modal.component';

describe('EditScopesModalComponent', () => {
  let component: EditScopesModalComponent;
  let fixture: ComponentFixture<EditScopesModalComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [EditScopesModalComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(EditScopesModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
