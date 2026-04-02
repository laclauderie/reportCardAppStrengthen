import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { PlatformCreatorLayoutComponent } from './platform-creator-layout.component';

describe('PlatformCreatorLayoutComponent', () => {
  let component: PlatformCreatorLayoutComponent;
  let fixture: ComponentFixture<PlatformCreatorLayoutComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [PlatformCreatorLayoutComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(PlatformCreatorLayoutComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
