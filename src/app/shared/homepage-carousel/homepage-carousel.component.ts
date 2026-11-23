import { Component, ChangeDetectionStrategy, input, inject, ElementRef, afterNextRender, DestroyRef, NgZone } from '@angular/core';
import { HomepageCarouselSlide } from '../services/homepage.service';
import { TemplateRuntimeService } from '../services/template-runtime.service';

/** Renders saved carousel content using the supplied homepage card shapes and responsive slider behavior. */
@Component({selector:'app-homepage-carousel',standalone:false,templateUrl:'./homepage-carousel.component.html',
  styleUrl:'./homepage-carousel.component.css',changeDetection:ChangeDetectionStrategy.OnPush})
export class HomepageCarouselComponent {
  readonly slides=input.required<HomepageCarouselSlide[]>();
  /** Initializes a scoped gallery after asynchronous homepage data and template libraries are available. */
  constructor(){
    const host=inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const runtime=inject(TemplateRuntimeService), zone=inject(NgZone);
    let alive=true,slider:any;
    inject(DestroyRef).onDestroy(()=>{alive=false;if(slider&&!slider.destroyed)slider.destroy(true,true);});
    afterNextRender(async()=>{
      await runtime.load();if(!alive)return;
      zone.runOutsideAngular(()=>{
        const element=host.querySelector('.homepage-custom-carousel');
        if(!element || !this.slides().length)return;
        slider=new (window as any).Swiper(element,{spaceBetween:24,slidesPerView:1,slidesPerGroup:1,loop:this.slides().length>3,
          autoplay:false,pagination:{el:host.querySelector('.rbt-swiper-pagination'),clickable:true},
          breakpoints:{768:{slidesPerView:Math.min(1.6,this.slides().length)},992:{slidesPerView:Math.min(2,this.slides().length)},1200:{slidesPerView:Math.min(3,this.slides().length)}}});
      });
    });
  }
}
