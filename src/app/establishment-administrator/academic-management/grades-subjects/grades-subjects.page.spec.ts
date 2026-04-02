import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GradesSubjectsPage } from './grades-subjects.page';

describe('GradesSubjectsPage', () => {
  let component: GradesSubjectsPage;
  let fixture: ComponentFixture<GradesSubjectsPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(GradesSubjectsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
