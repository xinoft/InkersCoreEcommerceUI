import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { HomepageInstagramReels } from '../services/homepage.service';

/** Displays independently configured public Instagram Reels without duplicate external links. */
@Component({selector:'app-homepage-instagram-reels', standalone:true, changeDetection:ChangeDetectionStrategy.OnPush,
  templateUrl:'./homepage-instagram-reels.component.html', styleUrls:['./homepage-instagram-reels.component.css','../homepage-social-carousel.css']})
export class HomepageInstagramReelsComponent {
  readonly configuration=input.required<HomepageInstagramReels>();
  private readonly sanitizer=inject(DomSanitizer);
  readonly videos=computed(()=>this.visibleIds().map(id=>this.embed(id)));

  /** Bounds and validates IDs before constructing a third-party frame URL. */
  private visibleIds():string[] {
    const settings=this.configuration();
    if(!settings.isEnabled||!Array.isArray(settings.videoIds))return [];
    return [...new Set(settings.videoIds.filter(id=>typeof id==='string'&&/^[A-Za-z0-9_-]{5,32}$/.test(id)))].slice(0,4);
  }

  /** Uses Instagram's non-captioned embed URL, retaining its native attribution and controls. */
  private embed(id:string) {
    const url=`https://www.instagram.com/reel/${id}/`;
    return {id,src:this.sanitizer.bypassSecurityTrustResourceUrl(url+'embed/')};
  }
}
