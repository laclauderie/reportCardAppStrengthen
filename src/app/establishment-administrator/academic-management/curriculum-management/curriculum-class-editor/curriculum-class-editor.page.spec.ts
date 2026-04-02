import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CurriculumClassEditorPage } from './curriculum-class-editor.page';

describe('CurriculumClassEditorPage', () => {
  let component: CurriculumClassEditorPage;
  let fixture: ComponentFixture<CurriculumClassEditorPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(CurriculumClassEditorPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
