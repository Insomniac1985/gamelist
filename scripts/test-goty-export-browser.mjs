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
window.gotyExportTest = (rows, games, mode, color) => {
  state.games = games;
  const theme = {...normalizeThemeSettings(state.settings), mode, ...(color?{mainColor:color,mainColorReset:false}:{})};
  return gameOfTheYearExportMarkup({owner:'Tester', year:'2026', rows, statsGames:games, theme, logo:'', background:''});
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
 const context = await browser.newContext({viewport:{width:1920,height:1080},serviceWorkers:'block'});
 const page = await context.newPage();
 await page.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
 await page.goto(origin, {waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.gotyExportTest);
 const platforms = ['PS1','PS3','Switch 2','DS','GameCube','PS4','PS5','Xbox','Xbox 360','Dreamcast'];
 const games = platforms.map((platform,index)=>({id:'goty-'+index,title:'Game '+index,platform,section:'backlog',completedAt:'2026-06-01',releaseDate:'2000-01-01',finishHours:12,platinum:index===4,stream:true,genres:'Adventure',owners:['Tester']}));
 for (const mode of ['dark','light']) {
  for (let count=1;count<=7;count++) {
   const markup = await page.evaluate(({count,games,mode})=>window.gotyExportTest(games.slice(0,count).map((game,index)=>({game,label:'Pick '+index,index})),games,mode),{count,games,mode});
   await page.evaluate(markup=>{
    document.querySelector('#goty-test')?.remove();
    const host=document.createElement('div');host.id='goty-test';host.style.cssText='position:absolute;top:0;left:0;z-index:99999';host.innerHTML=markup;document.body.append(host);
   },markup);
   await page.locator('#goty-test .goty-export-poster').waitFor();
   const geometry=await page.locator('#goty-test').evaluate(host=>{
    const box=node=>{const r=node.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};};
    const grid=host.querySelector('.goty-export-grid');
    const table=host.querySelector('.goty-export-platform-item');
    return {grid:box(grid),table:box(table),tableContent:box(table.firstElementChild),cards:[...grid.children].filter(n=>n!==table).map(box),lastIsTable:grid.lastElementChild===table,
     pills:[...host.querySelectorAll('.platform-badge')].map(b=>{const l=b.querySelector('.platform-label');return {text:l.textContent,width:l.clientWidth,scroll:l.scrollWidth,ellipsis:getComputedStyle(l).textOverflow,box:box(b),parent:box(b.parentElement)};})};
   });
   assert.equal(geometry.cards.length,count);
   assert.ok(geometry.lastIsTable,'Platform table follows every pick');
   for(const pill of geometry.pills){
    assert.notEqual(pill.ellipsis,'ellipsis',pill.text);
    assert.ok(pill.width>=pill.scroll,`Full label visible: ${pill.text}`);
    assert.ok(pill.box.x+pill.box.width<=pill.parent.x+pill.parent.width+1,`Pill fits: ${pill.text}`);
   }
   if(count===7){
    assert.equal(geometry.cards[4].x,geometry.cards[0].x,'Seven picks: final row starts at left');
    assert.ok(geometry.table.x>geometry.cards[6].x,'Seven picks: platform table is last');
   } else if(count===6){
    assert.ok(geometry.table.x>geometry.cards[2].x,'Six picks: table in right column');
    assert.ok(Math.abs(geometry.tableContent.y+geometry.tableContent.height/2-(geometry.grid.y+geometry.grid.height/2))<1,'Six picks: vertically centered');
   } else {
    assert.ok(geometry.table.y>=geometry.cards.at(-1).y,'Fewer picks: table follows picks');
    if(count>3)assert.ok(geometry.table.x>geometry.cards.at(-1).x,'Fewer picks: table last in row');
   }
   if(count>=5 && mode==='dark' && process.env.GOTY_SCREENSHOT_DIR) await page.locator('#goty-test .goty-export-poster').screenshot({path:path.join(process.env.GOTY_SCREENSHOT_DIR,`goty-${count}.png`)});
  }
 }
 for(const mode of ['dark','light']){
  for(const color of ['#ff0039','#00a5b5']){
   const markup=await page.evaluate(({games,mode,color})=>window.gotyExportTest([],games,mode,color),{games,mode,color});
   await page.evaluate(markup=>{document.querySelector('#goty-color-test')?.remove();const host=document.createElement('div');host.id='goty-color-test';host.innerHTML=markup;document.body.append(host);},markup);
   assert.equal(await page.locator('#goty-color-test .goty-export-total-kpi strong').evaluate(el=>getComputedStyle(el).color),mode==='light'?'rgb(21, 25, 37)':'rgb(246, 247, 251)','Games played retains neutral text with any custom color');
  }
 }
 console.log('GOTY export: 1-7 picks in both themes; complete platform labels, table ordering, seven-pick left alignment, six-pick vertical centering and neutral Games played colors passed.');
} finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
