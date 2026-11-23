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
   if(configuration?.isCustomized && configuration.designId===1)this.disposeTemplateCarousel();
 })),{initialValue:null});
 protected override readonly pageTitle = 'Home Fashion';
 /** Releases the original template slider before an asynchronous saved carousel replaces its DOM. */
 private disposeTemplateCarousel():void {
   const slider=(this.homeHost.querySelector('.rbt-hero-banner-activation-2') as any)?.swiper;
   if(slider&&!slider.destroyed)slider.destroy(true,true);
 }
}
