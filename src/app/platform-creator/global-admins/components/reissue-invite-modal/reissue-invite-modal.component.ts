import { CommonModule } from '@angular/common';
import { Component, Input, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonicModule, ModalController } from '@ionic/angular';

type ScopeLike = { establishment_id?: string; establishment_name?: string };
type InviteLike = {
  id?: number;
  email?: string;
  role?: string;
  code?: string;
  expires_at?: string;
  scopes?: ScopeLike[];
};

@Component({
  selector: 'app-reissue-invite-modal',
  standalone: true,
  imports: [CommonModule, IonicModule, FormsModule],
  templateUrl: './reissue-invite-modal.component.html',
  styleUrls: ['./reissue-invite-modal.component.scss'],
})
export class ReissueInviteModalComponent implements OnInit {
  @Input() invite: InviteLike | null = null;

  recipientEmail = '';
  roleLabel = '';
  inviteCode = '';
  currentExpiry = '—';
  scopedNames: string[] = [];
  expiryHours: 168 | 336 | 720 = 168;

  constructor(private readonly modalCtrl: ModalController) {}

  ngOnInit(): void {
    const invite = this.invite ?? {};
    this.recipientEmail = String(invite.email ?? '').trim();
    this.roleLabel = String(invite.role ?? 'AdministratorGlobal').trim();
    this.inviteCode = String(invite.code ?? '').trim();
    this.currentExpiry = this.formatDate(invite.expires_at);
    this.scopedNames = (invite.scopes ?? [])
      .map((scope) => String(scope?.establishment_name ?? '').trim())
      .filter(Boolean);
  }

  cancel(): void {
    this.modalCtrl.dismiss(null, 'cancel');
  }

  confirm(): void {
    this.modalCtrl.dismiss(
      {
        confirmed: true,
        expires_hours: Number(this.expiryHours),
      },
      'confirm'
    );
  }

  private formatDate(value?: string): string {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';

    try {
      return new Intl.DateTimeFormat(undefined, {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).format(date);
    } catch {
      return date.toLocaleString();
    }
  }
}
