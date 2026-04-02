import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SetupWizardPage } from './setup-wizard.page';

describe('SetupWizardPage', () => {
  let component: SetupWizardPage;
  let fixture: ComponentFixture<SetupWizardPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(SetupWizardPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
