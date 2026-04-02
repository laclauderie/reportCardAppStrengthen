import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { ParentReportCardsComponent } from './parent-report-cards.component';

describe('ParentReportCardsComponent', () => {
  let component: ParentReportCardsComponent;
  let fixture: ComponentFixture<ParentReportCardsComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [ParentReportCardsComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ParentReportCardsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
