import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GradeEntryControlPage } from './grade-entry-control.page';

describe('GradeEntryControlPage', () => {
  let component: GradeEntryControlPage;
  let fixture: ComponentFixture<GradeEntryControlPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(GradeEntryControlPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
