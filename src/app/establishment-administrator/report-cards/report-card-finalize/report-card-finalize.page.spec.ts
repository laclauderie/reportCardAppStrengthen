import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReportCardFinalizePage } from './report-card-finalize.page';

describe('ReportCardFinalizePage', () => {
  let component: ReportCardFinalizePage;
  let fixture: ComponentFixture<ReportCardFinalizePage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(ReportCardFinalizePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
