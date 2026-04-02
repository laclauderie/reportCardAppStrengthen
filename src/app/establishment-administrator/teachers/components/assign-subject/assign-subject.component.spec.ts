import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { AssignSubjectComponent } from './assign-subject.component';

describe('AssignSubjectComponent', () => {
  let component: AssignSubjectComponent;
  let fixture: ComponentFixture<AssignSubjectComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [AssignSubjectComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(AssignSubjectComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
