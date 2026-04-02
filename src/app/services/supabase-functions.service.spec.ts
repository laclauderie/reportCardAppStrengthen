import { TestBed } from '@angular/core/testing';

import { SupabaseFunctions } from './supabase-functions';

describe('SupabaseFunctions', () => {
  let service: SupabaseFunctions;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(SupabaseFunctions);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
