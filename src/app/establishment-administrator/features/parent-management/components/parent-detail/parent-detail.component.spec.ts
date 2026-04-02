import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { ParentDetailComponent } from './parent-detail.component';

describe('ParentDetailComponent', () => {
  let component: ParentDetailComponent;
  let fixture: ComponentFixture<ParentDetailComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [ParentDetailComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ParentDetailComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
