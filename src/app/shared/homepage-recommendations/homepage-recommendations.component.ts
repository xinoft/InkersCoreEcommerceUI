import { Component, ChangeDetectionStrategy, input } from '@angular/core';
import { HomepageRecommendations } from '../services/homepage.service';

/** Renders a responsive four-card track with the template's heading and navigation structure. */
@Component({selector:'app-homepage-recommendations',standalone:false,templateUrl:'./homepage-recommendations.component.html',
 styleUrl:'./homepage-recommendations.component.css',changeDetection:ChangeDetectionStrategy.OnPush})
export class HomepageRecommendationsComponent {
 readonly configuration=input.required<HomepageRecommendations>();
 /** Moves one visible page while respecting reduced-motion browser preferences. */
 move(track:HTMLElement,direction:number):void {
  track.scrollBy({left:direction*track.clientWidth,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
 }
}
