import { TestBed } from '@angular/core/testing';

import { GradesSubjects } from './grades-subjects';

describe('GradesSubjects', () => {
  let service: GradesSubjects;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(GradesSubjects);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
