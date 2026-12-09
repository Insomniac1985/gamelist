// Run with PLAYWRIGHT_MODULE pointing to an installed playwright module if needed.
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { onRequestGet as getShelf, onRequestPut as putShelf } from '../functions/api/shelf.js';
import { onRequestGet as getList, onRequestPut as putList } from '../functions/api/sync.js';
const playwright = process.env.PLAYWRIGHT_MODULE ? await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href) : await import('playwright');
const root = fileURLToPath(new URL('../', import.meta.url));
const values = new Map();
const env = { EDIT_PASSWORD:'test', GAMELIST:{ async get(key) { return values.has(key) ? JSON.parse(values.get(key)) : null; }, async put(key, value) { values.set(key, value); } } };
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.ttf':'font/ttf'};
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let response;
    if (url.pathname === '/version.json') {
      res.writeHead(200, {'Content-Type':'application/json'});
      res.end(JSON.stringify({version:'test', notificationVersion:0}));
      return;
    }
    if (url.pathname.startsWith('/api/')) {
      let body = '';
      for await (const chunk of req) body += chunk;
      const request = new Request(url, {method:req.method, headers:{...req.headers, 'x-edit-password':'test'}, ...(body?{body}:{})});
      if (url.pathname === '/api/shelf') response = await (req.method === 'PUT' ? putShelf : getShelf)({request, env});
      else if (url.pathname === '/api/sync') response = await (req.method === 'PUT' ? putList : getList)({request, env});
      else if (url.pathname === '/api/auth') response = Response.json({ok:true});
      else response = Response.json({games:[],achievements:[],trophies:[],needsSetup:true});
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
      return;
    }
    const file = path.resolve(root, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
    if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
    let body = await readFile(file);
    if (path.basename(file) === 'app.js') body = Buffer.from(body.toString() + `
window.gotyLayoutTest = count => {
 const games=GAME_OF_YEAR_CATEGORIES.map(([key],i)=>({id:'goty-'+i,title:'Game '+i,platform:'PS5',section:key==='anticipated'?'upcoming':'backlog',completedAt:key==='anticipated'?'':'2026-06-01',releaseDate:'2026-01-01',genres:[],tags:key==='indie'?['Indie']:[],multiplayer:key==='multiplayer',owners:['Tester']}));
 state.games=games;state.gotyYear='2026';state.settings.gotyAlwaysShow=true;
 state.settings.gameOfTheYear={'2026':{picks:Object.fromEntries(GAME_OF_YEAR_CATEGORIES.slice(0,count).map(([key],i)=>[key,games[i].id]))}};
 gameOfTheYearYears=()=>['2026'];renderGameOfTheYear();
};`);
    res.writeHead(200, {'Content-Type':mime[path.extname(file).toLowerCase()] || 'application/octet-stream'});
    res.end(body);
  } catch (error) { res.writeHead(404); res.end(error.message); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await playwright.chromium.launch({headless:true, ...(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:'chrome'})});
try {
 values.set('gamelist-data',JSON.stringify({games:[],settings:{defaultOwner:'Tester',language:'en',disableLoginAnimation:true}}));
 values.set('shelf-data',JSON.stringify({games:[],sourceGames:[],overrides:{},favoriteGameIds:[]}));
 const page=await browser.newPage({serviceWorkers:'block'});
 await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 await page.goto(origin,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.gotyLayoutTest && !document.documentElement.classList.contains("theme-booting"));
 for(const width of [390,690,800,1120,1121,1440,1920]){
  await page.setViewportSize({width,height:1000});
  for(let count=0;count<=7;count++){
   await page.evaluate(count=>window.gotyLayoutTest(count),count);
   const grid=page.locator('#gotyGrid');
   assert.equal(await grid.locator('.goty-card').count(),count);
   if(!count){assert.equal(await grid.isVisible(),false);continue;}
   await page.evaluate(()=>document.fonts.ready);
   const layout=await grid.evaluate(g=>({width:g.clientWidth,scroll:g.scrollWidth,cards:[...g.children].map(c=>{const r=c.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width};})}));
   const rows=[];
   for(const c of layout.cards){let row=rows.find(r=>Math.abs(r[0].y-c.y)<1);if(!row){row=[];rows.push(row);}row.push(c);}
   const columns=width>1120?count:width<690?Math.min(2,count):count>2?Math.min(3,Math.ceil(count/2)):count;
   const expected=Array.from({length:Math.ceil(count/columns)},(_,i)=>Math.min(columns,count-i*columns));
   assert.deepEqual(rows.map(r=>r.length),expected,`${width}px, ${count} picks`);
   if(rows.length>1 && rows.at(-1).length<rows[0].length){
    const center=row=>(row[0].x+row.at(-1).x+row.at(-1).w)/2;
    assert.ok(Math.abs(center(rows[0])-center(rows.at(-1)))<1,'Short final row centered');
   }
   assert.ok(layout.scroll<=layout.width,'No horizontal overflow');
   const panels=await grid.locator('.goty-card').evaluateAll(cards=>cards.map(card=>{
    const cover=card.getBoundingClientRect(), panel=card.querySelector('.goty-hover-info').getBoundingClientRect();
    return {cardWidth:cover.width,panelWidth:panel.width,left:panel.left-cover.left,right:cover.right-panel.right};
   }));
   for(const panel of panels){
    assert.ok(Math.abs(panel.cardWidth-panel.panelWidth)<1,`Info panel fills its card at ${width}px with ${count} picks: ${JSON.stringify(panel)}`);
    assert.ok(Math.abs(panel.left)<1 && Math.abs(panel.right)<1,'Info panel aligns with both card edges');
   }
  }
 }
 console.log('GOTY grid: 0-7 picks across mobile, narrow desktop and wide desktop; wide single row retained, balanced wrapping and centered final rows verified.');
} finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
