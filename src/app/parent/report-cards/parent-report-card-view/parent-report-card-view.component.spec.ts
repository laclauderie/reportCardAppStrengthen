import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { ParentReportCardViewComponent } from './parent-report-card-view.component';

describe('ParentReportCardViewComponent', () => {
  let component: ParentReportCardViewComponent;
  let fixture: ComponentFixture<ParentReportCardViewComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [ParentReportCardViewComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ParentReportCardViewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
