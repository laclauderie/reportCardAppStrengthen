import { TestBed } from '@angular/core/testing';

import { TeacherUtils } from './teacher-utils';

describe('TeacherUtils', () => {
  let service: TeacherUtils;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(TeacherUtils);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
