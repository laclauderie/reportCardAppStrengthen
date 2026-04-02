import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import {
  IonBackButton,
  IonBadge,
  IonButtons,
  IonButton,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { ReportCardClassReadiness, ReportCardFlowService } from 'src/app/services/report-card-flow.service';

@Component({
  selector: 'app-report-card-class-period',
  templateUrl: './report-card-class-period.page.html',
  styleUrls: ['./report-card-class-period.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    IonBackButton,
    IonBadge,
    IonButtons,
    IonButton,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
    IonContent,
    IonHeader,
    IonItem,
    IonLabel,
    IonList,
    IonNote,
    IonSpinner,
    IonText,
    IonTitle,
    IonToolbar,
  ],
})
export class ReportCardClassPeriodPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly flow = inject(ReportCardFlowService);

  loading = true;
  error = '';
  academicYearId = '';
  classId = '';
  periodId = '';
  readiness: ReportCardClassReadiness | null = null;

  async ngOnInit(): Promise<void> {
    this.route.queryParamMap.subscribe(async (params) => {
      this.academicYearId = params.get('academicYearId') ?? '';
      this.classId = params.get('classId') ?? '';
      this.periodId = params.get('periodId') ?? '';
      await this.load();
    });
  }

  async load(): Promise<void> {
    if (!this.academicYearId || !this.classId) {
      this.error = 'Missing class or academic year in the route.';
      this.loading = false;
      return;
    }

    this.loading = true;
    this.error = '';

    try {
      this.readiness = await this.flow.getClassReadiness(this.classId, this.academicYearId);
    } catch (error) {
      this.error = String((error as { message?: string } | null)?.message ?? error ?? 'Unable to load class readiness.');
    } finally {
      this.loading = false;
    }
  }

  createDraft(): void {
    this.router.navigate(['/establishment-admin/report-cards'], {
      queryParams: {
        academicYearId: this.academicYearId,
        classId: this.classId,
        periodId: this.periodId || null,
      },
    });
  }
}
