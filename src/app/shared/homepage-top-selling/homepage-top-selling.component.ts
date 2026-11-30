import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { HomepageTopSelling } from '../services/homepage.service';

/** Uses the template's period tabs and four product cards without publishing partial or disabled tabs. */
@Component({selector:'app-homepage-top-selling',standalone:false,templateUrl:'./homepage-top-selling.component.html',
 styleUrl:'./homepage-top-selling.component.css',changeDetection:ChangeDetectionStrategy.OnPush})
export class HomepageTopSellingComponent {
  readonly configuration=input.required<HomepageTopSelling>();
  readonly selected=signal('');
  readonly tabs=computed(()=>this.configuration().tabs.filter(tab=>tab.items.length===4));
  readonly active=computed(()=>this.tabs().find(tab=>tab.period===this.selected())??this.tabs()[0]);
  readonly labels:Record<string,string>={week:'This Week',month:'This Month',year:'This Year',all:'All Time'};
  /** Supports the standard tab keyboard shortcuts while keeping focus on the selected template button. */
  keydown(event:KeyboardEvent,index:number):void {
    const next=this.nextIndex(event.key,index);
    if(next===null)return;
    event.preventDefault();this.selectAndFocus(event,next);
  }
  /** Keeps roving keyboard focus aligned with the active period. */
  private selectAndFocus(event:KeyboardEvent,index:number):void {
    this.selected.set(this.tabs()[index].period);
    const list=(event.currentTarget as HTMLElement).closest('[role="tablist"]');
    list?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[index]?.focus();
  }
  /** Wraps arrow navigation and supports Home/End without stealing other keyboard input. */
  private nextIndex(key:string,index:number):number|null {
    const count=this.tabs().length;
    const targets:Record<string,number>={Home:0,End:count-1,ArrowRight:(index+1)%count,ArrowLeft:(index+count-1)%count};
    return targets[key]??null;
  }
}
