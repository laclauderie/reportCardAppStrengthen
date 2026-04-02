// ============================================
// src/app/public/landing/landing.page.ts
// ============================================

import { Component } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-landing',
  templateUrl: './landing.page.html',
  styleUrls: ['./landing.page.scss'],
  standalone: true,
  imports: [IonicModule, RouterModule, CommonModule]
})
export class LandingPage {
  private readonly cloudName = environment.cloudinary.cloudName;
  private readonly bookCategoryImageId = 'nuh8trvudrph9subsczl';
  
  // Optimized Cloudinary background image URL
  backgroundImageUrl: string = 
    `https://res.cloudinary.com/${this.cloudName}/image/upload/w_1920,h_1080,c_fill,q_auto,f_auto/v1759411324/${this.bookCategoryImageId}.jpg`;

  welcomeMessage: string = 'Welcome to ReportCard App! Manage student performance anytime, anywhere.';
  
  constructor() {}
}

