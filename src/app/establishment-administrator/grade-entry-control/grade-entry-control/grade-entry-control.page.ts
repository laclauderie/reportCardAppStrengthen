import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular/standalone';

@Component({
  selector: 'app-grade-entry-control',
  templateUrl: './grade-entry-control.page.html',
  styleUrls: ['./grade-entry-control.page.scss'],
  standalone: true,
  imports: [IonContent, IonHeader, IonTitle, IonToolbar, CommonModule, FormsModule]
})
export class GradeEntryControlPage implements OnInit {

  constructor() { }

  ngOnInit() {
  }

}
