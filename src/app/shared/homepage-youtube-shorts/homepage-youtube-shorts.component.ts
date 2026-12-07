import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { HomepageYoutubeShorts } from '../services/homepage.service';

/** Renders only validated YouTube embeds, preserving the template's responsive video cards. */
@Component({selector:'app-homepage-youtube-shorts', standalone:true, changeDetection:ChangeDetectionStrategy.OnPush,
  templateUrl:'./homepage-youtube-shorts.component.html',styleUrls:['../homepage-social-carousel.css','./homepage-youtube-shorts.component.css']})
export class HomepageYoutubeShortsComponent {
  readonly configuration=input.required<HomepageYoutubeShorts>();
  private readonly sanitizer=inject(DomSanitizer);
  readonly videos=computed(()=>this.visibleIds().map(id=>({id,src:this.embed(id)})));

  /** Enforces the section visibility and four-item limit even on malformed response data. */
  private visibleIds():string[] {
    const settings=this.configuration();
    if(!settings.isEnabled||!Array.isArray(settings.videoIds))return [];
    return [...new Set(settings.videoIds.filter(id=>typeof id==='string'&&/^[A-Za-z0-9_-]{11}$/.test(id)))].slice(0,4);
  }

  /** Trusts only a fixed YouTube origin constructed from a previously checked video ID. */
  private embed(id:string):SafeResourceUrl {
    const url=`https://www.youtube.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&playsinline=1`;
    return this.sanitizer.bypassSecurityTrustResourceUrl(url);
  }
}
