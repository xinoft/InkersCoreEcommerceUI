const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'..'), source=path.resolve(root,'../Template');
fs.cpSync(path.join(source,'dest/assets'),path.join(root,'public/assets'),{recursive:true});
require('./prepare-logo.cjs');
const parts=['vendor/jquery-appear.js','vendor/animation.js','vendor/text-type.js','vendor/backtotop.js','vendor/countdown.js','plugins/color-swatches.js','main.js'];
const behavior=parts.map(file=>{
 let code=fs.readFileSync(path.join(source,'src/assets/js',file),'utf8');
 if(file==='vendor/backtotop.js')code="if (document.querySelector('.rbt-progress-parent path')) {\n"+code+'\n}';
 return '\n/* Original template: '+file+' */\n'+code.replace(/window\.setTimeout/g,'setTimeout').replace(/window\.setInterval/g,'setInterval').replace(/window\.requestAnimationFrame/g,'requestAnimationFrame').replace(/window\.addEventListener\(/g,'scope.windowListener(').replace(/document\.addEventListener\(/g,'scope.documentListener(');
}).join('\n');
fs.mkdirSync(path.join(root,'public/assets/js/angular'),{recursive:true});
fs.writeFileSync(path.join(root,'public/assets/js/angular/template-behaviors.js'),`window.InkersTemplateMount = function(scope) {
const $=scope.$, jQuery=$, setTimeout=scope.setTimeout, setInterval=scope.setInterval, clearTimeout=scope.clearTimeout, clearInterval=scope.clearInterval, requestAnimationFrame=scope.requestAnimationFrame, IntersectionObserver=scope.IntersectionObserver;
${behavior}
};`);
// Application pages and index.html are maintained by Angular; never republish template demo pages.
console.log('Copied template runtime assets and prepared lifecycle adapter. Demo HTML pages are not copied.');
