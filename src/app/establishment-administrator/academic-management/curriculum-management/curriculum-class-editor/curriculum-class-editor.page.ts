import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular/standalone';

@Component({
  selector: 'app-curriculum-class-editor',
  templateUrl: './curriculum-class-editor.page.html',
  styleUrls: ['./curriculum-class-editor.page.scss'],
  standalone: true,
  imports: [IonContent, IonHeader, IonTitle, IonToolbar, CommonModule, FormsModule]
})
export class CurriculumClassEditorPage implements OnInit {

  constructor() { }

  ngOnInit() {
  }

}
