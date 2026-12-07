import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { DEFAULT_CURRENCY_CODE, NgModule, provideBrowserGlobalErrorListeners, isDevMode } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { AppRoutingModule } from './app-routing-module';
import { App } from './app';
import { ServiceWorkerModule } from '@angular/service-worker';
import { ComparisonTrayComponent } from './shared/product-comparison/comparison-tray.component';
import { storefrontApiInterceptor } from './shared/services/storefront-api.interceptor';
import { MobileBottomNavigationComponent } from './shared/mobile-bottom-navigation/mobile-bottom-navigation.component';

@NgModule({
  declarations: [App],
  imports: [
    BrowserModule,
    AppRoutingModule,
    ComparisonTrayComponent,
    MobileBottomNavigationComponent,

    ServiceWorkerModule.register('ngsw-worker.js', {
      enabled: !isDevMode(),
      // Register the ServiceWorker as soon as the application is stable
      // or after 30 seconds (whichever comes first).
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
  providers: [{provide:DEFAULT_CURRENCY_CODE,useValue:'INR'},provideBrowserGlobalErrorListeners(), provideHttpClient(withInterceptors([storefrontApiInterceptor]))],
  bootstrap: [App],
})
export class AppModule {}

