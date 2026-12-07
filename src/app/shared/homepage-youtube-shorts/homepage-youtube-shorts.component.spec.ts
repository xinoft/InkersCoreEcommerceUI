import { TestBed } from '@angular/core/testing';
import { HomepageYoutubeShortsComponent } from './homepage-youtube-shorts.component';

describe('Homepage YouTube Shorts',()=>{
  it('renders only the four distinct valid IDs, in the supplied order',()=>{
    const fixture=TestBed.createComponent(HomepageYoutubeShortsComponent);
    fixture.componentRef.setInput('configuration',{isEnabled:true,videoIds:['HtiC2xfb6us','HtiC2xfb6us','https://example.com','Xv5NgMcgtw0','6VOBrGy_Z4k','J-16DVDHxHE','abcdefghijk']});
    fixture.detectChanges();
    const frames:HTMLIFrameElement[]=Array.from(fixture.nativeElement.querySelectorAll('iframe'));
    expect(frames.map(frame=>new URL(frame.src).pathname)).toEqual(['/embed/HtiC2xfb6us','/embed/Xv5NgMcgtw0','/embed/6VOBrGy_Z4k','/embed/J-16DVDHxHE']);
    expect(frames.every(frame=>new URL(frame.src).hostname==='www.youtube.com')).toBe(true);
  });
  it('hides disabled or empty settings, including the heading',()=>{
    const fixture=TestBed.createComponent(HomepageYoutubeShortsComponent);
    fixture.componentRef.setInput('configuration',{isEnabled:false,videoIds:['HtiC2xfb6us']});
    fixture.detectChanges();expect(fixture.nativeElement.querySelector('section')).toBeNull();
    fixture.componentRef.setInput('configuration',{isEnabled:true,videoIds:[]});
    fixture.detectChanges();expect(fixture.nativeElement.querySelector('section')).toBeNull();
  });
});
