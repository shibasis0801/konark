// Draws the page's wheel mark as the icons a phone shows for the game on its
// home screen. The field is square, since each system rounds its own corners,
// and the wheel is kept inside the part that every mask leaves visible.
//   node icons.mjs
import {chromium} from 'playwright-core';
import {mkdirSync} from 'node:fs';
mkdirSync('icons',{recursive:true});
const mark=size=>`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40' width='${size}' height='${size}'><rect width='40' height='40' fill='#12252b'/><g transform='translate(20 20) scale(.68) translate(-20 -20)' stroke='#f7d391' stroke-width='2' fill='none'><circle cx='20' cy='20' r='15'/><path d='M5 20h30M20 5v30M9 9l22 22M9 31 31 9'/><circle cx='20' cy='20' r='4' fill='#12252b'/></g></svg>`;
const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'})});
try{
 for(const size of [180,192,512]){
   const page=await browser.newPage({viewport:{width:size,height:size},deviceScaleFactor:1});
   await page.setContent('<style>html,body{margin:0;background:#12252b}svg{display:block}</style>'+mark(size));
   await page.screenshot({path:'icons/icon-'+size+'.png',clip:{x:0,y:0,width:size,height:size}});
   await page.close()
 }
}finally{await browser.close()}
console.log('Drew icons/icon-180.png, icon-192.png and icon-512.png');
