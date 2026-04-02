import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { TimetableGridComponent } from './timetable-grid.component';

describe('TimetableGridComponent', () => {
  let component: TimetableGridComponent;
  let fixture: ComponentFixture<TimetableGridComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [TimetableGridComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TimetableGridComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
