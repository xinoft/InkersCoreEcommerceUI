import { ElementRef, inject } from '@angular/core';
import { tap } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { HomepageService } from '../../shared/services/homepage.service';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { TemplatePage } from '../template-page';

@Component({
 selector: 'app-home',
 standalone: false,
 templateUrl: './home.component.html',
 styleUrl: './home.component.css',
 changeDetection: ChangeDetectionStrategy.OnPush,
 preserveWhitespaces: true,
})
export class HomeComponent extends TemplatePage {
 private readonly homeHost=inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
 readonly homepage = toSignal(inject(HomepageService).read().pipe(tap(configuration=>{
   if(configuration?.lookbook?.isCustomized||configuration?.lookbook?.isEnabled===false)this.disposeTemplateLookbook();
   if(configuration?.weeklyItem?.isCustomized||configuration?.weeklyItem?.isEnabled===false)this.disposeTemplateWeeklyItem();
   if(configuration?.clearance?.isCustomized||configuration?.clearance?.isEnabled===false)this.disposeTemplateClearance();
   if(configuration?.recommendations?.isCustomized||configuration?.recommendations?.isEnabled===false)this.disposeTemplateRecommendations();
   if(configuration && (configuration.isCustomized || configuration.carouselEnabled===false) && configuration.designId===1)this.disposeTemplateCarousel();
 })),{initialValue:null});
 /** Releases the original product slider before asynchronous configured cards replace it. */
 private disposeTemplateRecommendations():void {
  const slider=(this.homeHost.querySelector('#rbt-product-block-01 .swiper') as any)?.swiper;
  if(slider&&!slider.destroyed)slider.destroy(true,true);
 }
 /** Releases the original clearance slider before configured products replace its DOM. */
 private disposeTemplateClearance():void {
  const slider=(this.homeHost.querySelector('[data-template-clearance] .swiper') as any)?.swiper;
  if(slider&&!slider.destroyed)slider.destroy(true,true);
 }
 /** Releases only featured-item gallery instances before their asynchronous replacement. */
 private disposeTemplateWeeklyItem():void {
  this.homeHost.querySelectorAll('#rbt-product-block-02 .swiper').forEach(element=>{
   const slider=(element as any).swiper;if(slider&&!slider.destroyed)slider.destroy(true,true);
  });
 }
 /** Releases only the lookbook's template product sliders before saved content replaces them. */
 private disposeTemplateLookbook():void {
  this.homeHost.querySelectorAll('[data-template-lookbook] .swiper').forEach(element=>{
   const slider=(element as any).swiper;if(slider&&!slider.destroyed)slider.destroy(true,true);
  });
 }
 protected override readonly pageTitle = 'Home Fashion';
 /** Releases the original template slider before an asynchronous saved carousel replaces its DOM. */
 private disposeTemplateCarousel():void {
   const slider=(this.homeHost.querySelector('.rbt-hero-banner-activation-2') as any)?.swiper;
   if(slider&&!slider.destroyed)slider.destroy(true,true);
 }
}
