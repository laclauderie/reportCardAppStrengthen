import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TimetableSetupPage } from './timetable-setup.page';

describe('TimetableSetupPage', () => {
  let component: TimetableSetupPage;
  let fixture: ComponentFixture<TimetableSetupPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(TimetableSetupPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
