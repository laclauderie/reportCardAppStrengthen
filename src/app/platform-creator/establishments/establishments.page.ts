import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, ToastController } from '@ionic/angular';
import { RouterModule } from '@angular/router';
import { EstablishmentsService, EstablishmentRow } from '../../services/establishments.service';

@Component({
  selector: 'app-establishments',
  templateUrl: './establishments.page.html',
  styleUrls: ['./establishments.page.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule, RouterModule],
})
export class EstablishmentsPage {
  loading = false;
  rows: EstablishmentRow[] = [];
  errorMsg: string | null = null;

  togglingId: string | null = null;

  constructor(
    private readonly establishments: EstablishmentsService,
    private readonly toastCtrl: ToastController
  ) {}

  ionViewWillEnter() {
    this.reload();
  }

  async reload() {
    this.loading = true;
    this.errorMsg = null;
    try {
      this.rows = await this.establishments.listAll();
    } catch (e: any) {
      this.errorMsg = e?.message ?? 'Failed to load establishments';
    } finally {
      this.loading = false;
    }
  }

  isSuspended(r: EstablishmentRow) {
    return !!r.is_suspended;
  }

  async toggle(r: EstablishmentRow) {
    this.togglingId = r.id;
    const target = !this.isSuspended(r);
    try {
      await this.establishments.setSuspended(r.id, target);
      const t = await this.toastCtrl.create({
        message: target ? 'Establishment suspended.' : 'Establishment unsuspended.',
        duration: 2500,
        position: 'top',
      });
      await t.present();
      await this.reload();
    } catch (e: any) {
      const t = await this.toastCtrl.create({
        message: e?.message ?? 'Update failed',
        color: 'danger',
        duration: 3500,
        position: 'top',
      });
      await t.present();
    } finally {
      this.togglingId = null;
    }
  }
}
