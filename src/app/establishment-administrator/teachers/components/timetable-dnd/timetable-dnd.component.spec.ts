import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { TimetableDndComponent } from './timetable-dnd.component';

describe('TimetableDndComponent', () => {
  let component: TimetableDndComponent;
  let fixture: ComponentFixture<TimetableDndComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [TimetableDndComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TimetableDndComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
