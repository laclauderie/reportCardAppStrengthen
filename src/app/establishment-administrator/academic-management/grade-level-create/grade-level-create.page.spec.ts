import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GradeLevelCreatePage } from './grade-level-create.page';

describe('GradeLevelCreatePage', () => {
  let component: GradeLevelCreatePage;
  let fixture: ComponentFixture<GradeLevelCreatePage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(GradeLevelCreatePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
