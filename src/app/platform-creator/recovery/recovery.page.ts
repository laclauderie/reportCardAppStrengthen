import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, ToastController } from '@ionic/angular';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { InvitesService, InviteRow } from '../../services/invites.service';
import { MembershipsService } from '../../services/memberships.service';
import { SupabaseFunctionsService } from '../../services/supabase-functions.service';

@Component({
  selector: 'app-recovery',
  templateUrl: './recovery.page.html',
  styleUrls: ['./recovery.page.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule, RouterModule, FormsModule],
})
export class RecoveryPage {
  loading=false; rows:InviteRow[]=[];
  reissuingId:number|null=null;
  resetUserId=''; resetting=false;

  constructor(private invites:InvitesService, private memberships:MembershipsService, private fn:SupabaseFunctionsService, private toast:ToastController){}

  ionViewWillEnter(){ this.reload(); }

  async reload(){
    this.loading=true;
    try{ this.rows=await this.invites.listRecent(30); }
    finally{ this.loading=false; }
  }

  async reissue(inv:InviteRow){
    this.reissuingId=inv.id;
    try{
      const res=await this.invites.reissueInvite(inv.id,168);
      await this.fn.invoke('send-invite-email',{ to:res.email, role:res.role, invite_code:res.invite_code, invite_id:res.invite_id, expires_at:res.expires_at, establishment_ids:[] });
      (await this.toast.create({message:`Reissued invite. New code: ${res.invite_code}`,duration:3500})).present();
      await this.reload();
    }catch(e:any){
      (await this.toast.create({message:e?.message ?? 'Reissue failed',color:'danger',duration:4000})).present();
    }finally{
      this.reissuingId=null;
    }
  }

  async resetAccess(){
    const uid=this.resetUserId.trim();
    if(!uid){ (await this.toast.create({message:'Enter a Global Admin user_id (uuid).',color:'warning',duration:2500})).present(); return; }
    this.resetting=true;
    try{
      await this.memberships.resetGlobalAdminAccess(uid);
      (await this.toast.create({message:'Global Admin access reset.',duration:2500})).present();
      this.resetUserId='';
    }catch(e:any){
      (await this.toast.create({message:e?.message ?? 'Reset failed',color:'danger',duration:3500})).present();
    }finally{
      this.resetting=false;
    }
  }
}
