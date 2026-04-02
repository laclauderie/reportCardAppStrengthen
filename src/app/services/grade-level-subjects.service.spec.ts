import { TestBed } from '@angular/core/testing';

import { GradeLevelSubjects } from './grade-level-subjects.service';

describe('GradeLevelSubjects', () => {
  let service: GradeLevelSubjects;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(GradeLevelSubjects);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
