import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SubjectCreatePage } from './subject-create.page';

describe('SubjectCreatePage', () => {
  let component: SubjectCreatePage;
  let fixture: ComponentFixture<SubjectCreatePage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(SubjectCreatePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
