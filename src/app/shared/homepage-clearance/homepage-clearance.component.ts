import { Component, ChangeDetectionStrategy, computed, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { timer, map } from 'rxjs';
import { HomepageClearance } from '../services/homepage.service';
/** Shows a live UTC deadline and automatically removes an expired clearance section. */
@Component({selector:'app-homepage-clearance',standalone:false,templateUrl:'./homepage-clearance.component.html',
 styleUrls:['../homepage-recommendations/homepage-recommendations.component.css','./homepage-clearance.component.css'],changeDetection:ChangeDetectionStrategy.OnPush})
export class HomepageClearanceComponent {
 readonly configuration=input.required<HomepageClearance>();
 private readonly now=toSignal(timer(0,1000).pipe(map(()=>Date.now())),{initialValue:Date.now()});
 readonly active=computed(()=>this.configuration().isEnabled&&Date.parse(this.configuration().endsAt??'')>this.now());
 readonly remaining=computed(()=>this.parts(Math.max(0,Math.floor((Date.parse(this.configuration().endsAt??'')-this.now())/1000))));
 /** Splits a remaining duration into stable day/hour/minute/second display values. */
 private parts(seconds:number){
  return [{label:'Days',value:Math.floor(seconds/86400)},{label:'Hrs',value:Math.floor(seconds/3600)%24},
   {label:'Mins',value:Math.floor(seconds/60)%60},{label:'Secs',value:seconds%60}];
 }
 /** Scrolls one visible group without forcing animation for reduced-motion users. */
 move(track:HTMLElement,direction:number):void {
  track.scrollBy({left:direction*track.clientWidth,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
 }
}
