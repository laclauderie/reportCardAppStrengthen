import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { ParentLayoutComponent } from './parent-layout.component';

describe('ParentLayoutComponent', () => {
  let component: ParentLayoutComponent;
  let fixture: ComponentFixture<ParentLayoutComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [ParentLayoutComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ParentLayoutComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
