import { TestBed } from '@angular/core/testing';

import { AcademicSetupFlow } from './academic-setup-flow';

describe('AcademicSetupFlow', () => {
  let service: AcademicSetupFlow;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(AcademicSetupFlow);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
