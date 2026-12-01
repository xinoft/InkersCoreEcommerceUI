import { afterNextRender, ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, input, NgZone } from '@angular/core';
import { HomepageHero } from '../services/homepage.service';
import { TemplateRuntimeService } from '../services/template-runtime.service';

/** Renders the original full-width template banner with scoped, independently timed navigation. */
@Component({
  selector: 'app-homepage-hero',
  standalone: true,
  templateUrl: './homepage-hero.component.html',
  styleUrl: './homepage-hero.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomepageHeroComponent {
  readonly settings = input.required<HomepageHero>();
  private readonly runtime = inject(TemplateRuntimeService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly zone = inject(NgZone);
  private alive = true;
  private slider?: {destroyed?:boolean;destroy:(deleteInstance:boolean,cleanStyles:boolean)=>void};

  /** Initializes only this carousel and releases its timers when leaving the page. */
  constructor() {
    inject(DestroyRef).onDestroy(() => this.dispose());
    afterNextRender(() => this.initialize());
  }

  /** Waits for the shared template runtime and ignores late navigation completions. */
  private async initialize(): Promise<void> {
    await this.runtime.load();
    if(this.alive)this.zone.runOutsideAngular(() => this.createSlider());
  }

  /** Creates one scoped slider using the same theme's Swiper dependency. */
  private createSlider(): void {
    const element = this.host.querySelector('.homepage-hero-carousel');
    if(!element)return;
    this.slider = new (window as any).Swiper(element, this.sliderOptions());
    element.classList.add('is-swiper-ready');
  }

  /** Uses the template fade effect, manual controls and administrator-selected rotation delay. */
  private sliderOptions() {
    return {
      slidesPerView:1, loop:this.settings().slides.length>1, effect:'fade', fadeEffect:{crossFade:true},
      speed:500, autoplay:this.autoplay(),
      pagination:{el:this.host.querySelector('.rbt-swiper-pagination'),clickable:true},
      navigation:{prevEl:this.host.querySelector('.rbt-arrow-left'),nextEl:this.host.querySelector('.rbt-arrow-right')},
      a11y:{prevSlideMessage:'Previous promotion',nextSlideMessage:'Next promotion'},
      watchOverflow:true,
    };
  }

  /** Disables automatic rotation for one slide, a zero timer or reduced-motion preferences. */
  private autoplay() {
    const delay=this.settings().autoplaySeconds;
    if(this.settings().slides.length<2||delay<=0||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return false;
    return {delay:delay*1000,disableOnInteraction:false,pauseOnMouseEnter:true};
  }

  /** Releases scoped handlers and automatic rotation on component destruction. */
  private dispose(): void {
    this.alive=false;
    if(this.slider&&!this.slider.destroyed)this.slider.destroy(true,true);
  }
}
