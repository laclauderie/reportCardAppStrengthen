import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ToastController,
  IonIcon
} from '@ionic/angular/standalone';
import { ParentEstablishmentAdminService, ParentListItem } from '../../../../../services/parent-establishment-admin.service';
import { AdminBackNavigationService } from 'src/app/services/admin-back-navigation.service';

@Component({
  selector: 'app-parent-list',
  standalone: true,
  templateUrl: './parent-list.component.html',
  styleUrls: ['./parent-list.component.scss'],
  imports: [
    CommonModule,
    FormsModule,
    IonButton,
    IonButtons,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
    IonContent,
    IonHeader,
    IonInput,
    IonItem,
    IonLabel,
    IonList,
    IonNote,
    IonSpinner,
    IonTitle,
    IonToolbar,
    IonIcon
  ],
})
export class ParentListComponent {
  private readonly adminService = inject(ParentEstablishmentAdminService);
  private readonly router = inject(Router);
  private readonly toastController = inject(ToastController);
  private readonly backNavigation = inject(AdminBackNavigationService);

  rows: ParentListItem[] = [];
  filteredRows: ParentListItem[] = [];
  query = '';
  isLoading = false;

  async ionViewWillEnter(): Promise<void> { await this.load(); }
  async ngOnInit(): Promise<void> { await this.load(); }

  async load(): Promise<void> {
    this.isLoading = true;
    try {
      this.rows = await this.adminService.listParents();
      this.applyFilter();
    } catch (error: any) {
      const toast = await this.toastController.create({ message: error?.message ?? 'Failed to load parents.', color: 'danger', duration: 2600, position: 'top' });
      await toast.present();
    } finally {
      this.isLoading = false;
    }
  }

  applyFilter(): void {
    const q = this.query.trim().toLowerCase();
    this.filteredRows = !q ? [...this.rows] : this.rows.filter((row) => [row.full_name, row.email ?? '', row.whatsapp_number ?? '', ...row.child_names, ...row.child_references].some((value) => value.toLowerCase().includes(q)));
  }

  openDetail(row: ParentListItem): void {
    void this.router.navigate(['/establishment-admin/parents', row.id]);
  }

  openOnboardingGuide(): void {
    void this.router.navigate(['/establishment-admin/parents/import']);
  }

  async goBack(): Promise<void> {
    await this.backNavigation.backOrNavigate('/establishment-admin/students');
  }
}
