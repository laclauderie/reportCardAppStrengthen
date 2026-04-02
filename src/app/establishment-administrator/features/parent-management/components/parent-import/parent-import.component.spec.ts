import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { ParentImportComponent } from './parent-import.component';

describe('ParentImportComponent', () => {
  let component: ParentImportComponent;
  let fixture: ComponentFixture<ParentImportComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [ParentImportComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ParentImportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
