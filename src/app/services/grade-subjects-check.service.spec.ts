import { TestBed } from '@angular/core/testing';

import { GradeSubjectsCheck } from './grade-subjects-check';

describe('GradeSubjectsCheck', () => {
  let service: GradeSubjectsCheck;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(GradeSubjectsCheck);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
