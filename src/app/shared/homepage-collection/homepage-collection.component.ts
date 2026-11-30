import { Component, ChangeDetectionStrategy, input } from '@angular/core';
import { HomepageCollection } from '../services/homepage.service';

/** Renders the template's six small tiles and two wide banners without dummy optional headings. */
@Component({selector:'app-homepage-collection',templateUrl:'./homepage-collection.component.html',styleUrl:'./homepage-collection.component.css',changeDetection:ChangeDetectionStrategy.OnPush})
export class HomepageCollectionComponent {
 readonly configuration=input.required<HomepageCollection>();
 readonly slots=[0,1,2,3,4,5,6,7];
 /** Identifies the original template's two double-width banner positions. */
 wide(slot:number):boolean{return slot===3||slot===5;}
 /** Resolves content while retaining the fixed layout for slots not yet configured. */
 tile(slot:number){return this.configuration().items.find(item=>item.slot===slot);}
}
