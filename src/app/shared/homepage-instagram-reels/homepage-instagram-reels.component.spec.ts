import { TestBed } from '@angular/core/testing';
import { HomepageInstagramReelsComponent } from './homepage-instagram-reels.component';

describe('Homepage Instagram Reels',()=>{
  it('renders four distinct valid reels as lazy Instagram embeds without duplicate links',()=>{
    const fixture=TestBed.createComponent(HomepageInstagramReelsComponent);
    fixture.componentRef.setInput('configuration',{isEnabled:true,videoIds:['DXZJAFND4L0','DXZJAFND4L0','https://example.com','Cyl1tg_ouO6','DOddv-Yj_Od','DfPjEaUhnTU','abcdefghijk']});
    fixture.detectChanges();
    const frames:HTMLIFrameElement[]=Array.from(fixture.nativeElement.querySelectorAll('iframe'));
    expect(frames.map(frame=>new URL(frame.src).pathname)).toEqual(['/reel/DXZJAFND4L0/embed/','/reel/Cyl1tg_ouO6/embed/','/reel/DOddv-Yj_Od/embed/','/reel/DfPjEaUhnTU/embed/']);
    expect(frames.every(frame=>new URL(frame.src).hostname==='www.instagram.com')).toBe(true);
    expect(fixture.nativeElement.querySelectorAll('a[target="_blank"]')).toHaveLength(0);
  });
  it('hides the section when disabled or the list is empty',()=>{
    const fixture=TestBed.createComponent(HomepageInstagramReelsComponent);
    fixture.componentRef.setInput('configuration',{isEnabled:false,videoIds:['DeekXgLpUa_']});fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('section')).toBeNull();
    fixture.componentRef.setInput('configuration',{isEnabled:true,videoIds:[]});fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('section')).toBeNull();
  });
});
