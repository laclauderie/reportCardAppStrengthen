import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GradeLevelDetailPage } from './grade-level-detail.page';

describe('GradeLevelDetailPage', () => {
  let component: GradeLevelDetailPage;
  let fixture: ComponentFixture<GradeLevelDetailPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(GradeLevelDetailPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
