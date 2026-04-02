import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular/standalone';

@Component({
  selector: 'app-attendance-class-period',
  templateUrl: './attendance-class-period.page.html',
  styleUrls: ['./attendance-class-period.page.scss'],
  standalone: true,
  imports: [IonContent, IonHeader, IonTitle, IonToolbar, CommonModule, FormsModule]
})
export class AttendanceClassPeriodPage implements OnInit {

  constructor() { }

  ngOnInit() {
  }

}
