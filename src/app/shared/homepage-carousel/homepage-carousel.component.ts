import { Component, ChangeDetectionStrategy, input, inject, ElementRef, afterNextRender, DestroyRef, NgZone } from '@angular/core';
import { HomepageCarouselSlide } from '../services/homepage.service';
import { TemplateRuntimeService } from '../services/template-runtime.service';

/** Renders saved carousel content using the homepage card shapes and responsive slider behavior. */
@Component({selector:'app-homepage-carousel',standalone:false,templateUrl:'./homepage-carousel.component.html',
  styleUrl:'./homepage-carousel.component.css',changeDetection:ChangeDetectionStrategy.OnPush})
export class HomepageCarouselComponent {
  readonly slides=input.required<HomepageCarouselSlide[]>();
  private readonly host=inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly runtime=inject(TemplateRuntimeService);
  private readonly zone=inject(NgZone);
  private alive=true;
  private slider:any;

  /** Binds rendering and destruction to this component's own slider lifecycle. */
  constructor(){
    inject(DestroyRef).onDestroy(()=>this.dispose());
    afterNextRender(()=>this.initialize());
  }

  /** Waits for template dependencies and avoids initializing after navigation. */
  private async initialize():Promise<void> {
    await this.runtime.load();
    if(this.alive)this.zone.runOutsideAngular(()=>this.createSlider());
  }

  /** Creates one slider only when the saved list has visible content. */
  private createSlider():void {
    const element=this.host.querySelector('.homepage-custom-carousel');
    if(!element||!this.slides().length)return;
    this.slider=new (window as any).Swiper(element,this.sliderOptions());
  }

  /** Keeps pagination scoped to this carousel and avoids looping undersized collections. */
  private sliderOptions(){
    return {spaceBetween:24,slidesPerView:1,slidesPerGroup:1,loop:this.slides().length>3,autoplay:false,
      pagination:{el:this.host.querySelector('.rbt-swiper-pagination'),clickable:true},breakpoints:this.breakpoints()};
  }

  /** Caps responsive slide counts to the available saved images. */
  private breakpoints(){
    const count=this.slides().length;
    return {768:{slidesPerView:Math.min(1.6,count)},992:{slidesPerView:Math.min(2,count)},1200:{slidesPerView:Math.min(3,count)}};
  }

  /** Releases event handlers and rejects late initialization after component destruction. */
  private dispose():void {
    this.alive=false;
    if(this.slider&&!this.slider.destroyed)this.slider.destroy(true,true);
  }
}
