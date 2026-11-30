import { Component, ChangeDetectionStrategy, input } from '@angular/core';
import { HomepageBanners } from '../services/homepage.service';
/** Displays independently published promotional banners using the template layout. */
@Component({selector:'app-homepage-banners',templateUrl:'./homepage-banners.component.html',styleUrl:'./homepage-banners.component.css',changeDetection:ChangeDetectionStrategy.OnPush})
export class HomepageBannersComponent {readonly configuration=input.required<HomepageBanners>();}
