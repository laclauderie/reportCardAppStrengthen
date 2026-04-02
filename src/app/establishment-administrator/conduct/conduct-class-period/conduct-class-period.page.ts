import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular/standalone';

@Component({
  selector: 'app-conduct-class-period',
  templateUrl: './conduct-class-period.page.html',
  styleUrls: ['./conduct-class-period.page.scss'],
  standalone: true,
  imports: [IonContent, IonHeader, IonTitle, IonToolbar, CommonModule, FormsModule]
})
export class ConductClassPeriodPage implements OnInit {

  constructor() { }

  ngOnInit() {
  }

}
