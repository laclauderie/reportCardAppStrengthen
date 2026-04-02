import { TestBed } from '@angular/core/testing';

import { SmartAcademicSetup } from './smart-academic-setup.service';

describe('SmartAcademicSetup', () => {
  let service: SmartAcademicSetup;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(SmartAcademicSetup);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
