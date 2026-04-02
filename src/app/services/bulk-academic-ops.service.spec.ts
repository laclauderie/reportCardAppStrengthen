import { TestBed } from '@angular/core/testing';

import { BulkAcademicOps } from './bulk-academic-ops.service';

describe('BulkAcademicOps', () => {
  let service: BulkAcademicOps;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(BulkAcademicOps);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
