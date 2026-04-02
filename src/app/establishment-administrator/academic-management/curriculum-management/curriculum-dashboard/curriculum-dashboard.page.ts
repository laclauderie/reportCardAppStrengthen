import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular/standalone';

@Component({
  selector: 'app-curriculum-dashboard',
  templateUrl: './curriculum-dashboard.page.html',
  styleUrls: ['./curriculum-dashboard.page.scss'],
  standalone: true,
  imports: [IonContent, IonHeader, IonTitle, IonToolbar, CommonModule, FormsModule]
})
export class CurriculumDashboardPage implements OnInit {

  constructor() { }

  ngOnInit() {
  }

}
