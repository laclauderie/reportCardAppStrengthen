import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GradeLevelListPage } from './grade-level-list.page';

describe('GradeLevelListPage', () => {
  let component: GradeLevelListPage;
  let fixture: ComponentFixture<GradeLevelListPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(GradeLevelListPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
