// Set PLAYWRIGHT_MODULE to an installed Playwright package when needed.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const { readFile } = require('node:fs/promises');
const root = path.resolve(__dirname, '..');
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const server = http.createServer(async (req, res) => {
 try {
  const url = new URL(req.url, 'http://localhost');
  const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)));
  if (!file.startsWith(root + path.sep)) {res.writeHead(403);res.end();return;}
  const body = await readFile(file);
  res.writeHead(200, {'Content-Type':mime[path.extname(file)] || 'application/octet-stream'});res.end(body);
 } catch {res.writeHead(404);res.end();}
});
(async () => {
 await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
 const origin = `http://127.0.0.1:${server.address().port}`;
 const browser = await chromium.launch({channel:'chrome',headless:true});
 try {
  for (const width of [320,390,689,1024]) {
   console.log('Checking',width);
   const page = await browser.newPage({viewport:{width,height:844},isMobile:width<690,hasTouch:true,serviceWorkers:'block'});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(10000);
   await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
   await page.route('**/version.json',r=>r.fulfill({json:{version:'test',notificationVersion:0}}));
   await page.route('**/api/**',r=>{
    const url=new URL(r.request().url());
    const data=url.pathname==='/api/sync'?{games:Array.from({length:35},(_,i)=>({id:'m'+i,title:'Mobile game '+i,platform:'Switch',section:'upcoming'})),settings:{disableLoginAnimation:true,language:'en'}}:url.pathname==='/api/auth'?{ok:true}:{games:[],results:[]};
    return r.fulfill({json:data});
   });
   await page.goto(origin+'/?list=upcoming',{waitUntil:'domcontentloaded'});
   await page.waitForTimeout(600);
   if(await page.locator('#updatesDialog[open]').count()) await page.locator('#updatesCloseButton').click();
   await page.locator('#upcoming [data-id]').first().waitFor({state:'attached'});
   await page.locator('button[data-mobile-section="upcoming"]').click();
   if(width<690) {
    await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
    const start=(await page.locator('.mobile-section-tabs').boundingBox()).y;
    for (const top of [start+400,start+900,start+300,start+100]) {
     await page.evaluate(top=>scrollTo({top,behavior:'instant'}),top);
     await page.waitForTimeout(100);
     const bounds=await page.locator('.mobile-section-tabs').boundingBox();
     assert.ok(Math.abs(bounds.y-10)<1,`Tabs stay pinned scrolling both ways at ${width}: ${bounds.y}`);
     assert.equal(await page.locator('.mobile-section-tabs').evaluate(e=>e.inert),false);
    }
   }
   await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
   await page.locator('#upcoming [data-id]').first().click();
   await page.locator('#detailEditButton').click();
   const check=page.locator('#gamePreorderCheck');
   const input=page.locator('#preorderStoreInput');
   await check.check();
   assert.equal(await input.evaluate(e=>document.activeElement===e),true,'Enabling Preorder focuses the store');
   await page.keyboard.type('Xtralife');
   assert.equal(await input.inputValue(),'Xtralife');
   assert.equal(await input.evaluate(e=>document.activeElement===e),true,'Typing keeps keyboard focus');
   await check.uncheck();
   assert.equal(await input.isVisible(),false);
   assert.equal(await input.inputValue(),'');
   await check.check();
   await input.scrollIntoViewIfNeeded();
   await input.tap();
   await page.keyboard.type('Amazon');
   assert.equal(await input.inputValue(),'Amazon','Store accepts typing after toggling again');
   assert.deepEqual(errors,[]);
   await page.close();
  }
  console.log('Navigation stays pinned in both scroll directions; preorder store focus, typing and toggling pass at 320, 390, 689 and 1024px.');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{server.closeAllConnections();server.close();});
