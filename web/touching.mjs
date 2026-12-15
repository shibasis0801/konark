// Fingers for the checks that play as a phone or a tablet. There the page
// holds the game in a frame, and turns that frame on its side when the
// device is upright, so a point of the game's picture has first to be found
// on the glass. Touches are sent to the browser as the screen would send them.
export async function hands(page,framed=true){
 let view=page;
 if(framed){
   await page.waitForSelector('#stage',{state:'attached',timeout:20000});
   view=page.frames().find(f=>f!==page.mainFrame())
 }
 const session=await page.context().newCDPSession(page);
 const place=async()=>{
   if(!framed)return p=>p;
   const {w,h,turn}=await page.evaluate(()=>({w:innerWidth,h:innerHeight,turn:konarkShell.angle()}));
   return ({x,y})=>turn===90?{x:w-y,y:x}:turn===270?{x:y,y:h-x}:{x,y}
 };
 const held=new Map();
 const send=async type=>{
   const at=await place();
   await session.send('Input.dispatchTouchEvent',{type,touchPoints:[...held].map(([id,p])=>({id,...at(p),radiusX:9,radiusY:9,force:1}))})
 };
 // Each finger has a number, and is placed by where it is in the game's own picture.
 const finger={
   async down(id,x,y){held.set(id,{x,y});await send('touchStart')},
   async move(id,x,y,steps=4){
     const from=held.get(id);
     for(let i=1;i<=steps;i++){held.set(id,{x:from.x+(x-from.x)*i/steps,y:from.y+(y-from.y)*i/steps});await send('touchMove');await page.waitForTimeout(16)}
   },
   async up(id){held.delete(id);await send(held.size?'touchMove':'touchEnd')},
   async tap(x,y,id=9){await finger.down(id,x,y);await page.waitForTimeout(40);await finger.up(id)}
 };
 const found=what=>typeof what==='string'?view.locator(what):what;
 const box=what=>found(what).evaluate(el=>{const b=el.getBoundingClientRect();return {x:b.left,y:b.top,w:b.width,h:b.height,cx:b.left+b.width/2,cy:b.top+b.height/2}});
 const touch=async what=>{
   const it=found(what);
   await it.waitFor({state:'visible'});await it.scrollIntoViewIfNeeded();
   const b=await box(it);await finger.tap(b.cx,b.cy)
 };
 // Where a point of the game's picture is on the glass, for a mouse.
 const point=async p=>(await place())(p);
 return {view,session,finger,box,touch,point}
}
