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
window.gotyFontTest = (count=7, mode='dark') => {
 state.settings.language='en';
 const games=GAME_OF_YEAR_CATEGORIES.map(([key],i)=>({id:'font-'+i,title:'Game '+i,platform:'PS5',genres:[],tags:[],completedAt:'2026-06-01',releaseDate:'2026-01-01'}));state.games=games;
 const theme={...normalizeThemeSettings(state.settings),accentFont:'mata',mode};
 return gameOfTheYearExportMarkup({owner:'insomniac1986',year:'2026',rows:GAME_OF_YEAR_CATEGORIES.slice(0,count).map(([key,label],i)=>({game:games[i],label:tt(label),key})),statsGames:games,theme,logo:'',background:''});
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
 const page=await browser.newPage({viewport:{width:1920,height:1080},serviceWorkers:'block'});
 await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 await page.goto(origin,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.gotyFontTest && !document.documentElement.classList.contains('theme-booting'));
 for(const mode of ['dark','light']){
  for(const count of [5,6,7]){
   const markup=await page.evaluate(({count,mode})=>window.gotyFontTest(count,mode),{count,mode});
   await page.evaluate(markup=>{document.body.innerHTML=markup;},markup);
   await page.evaluate(()=>document.fonts.ready);
   assert.ok(await page.evaluate(()=>document.fonts.check('30px "Mata Regular"')),'Actual Spider-Man font loaded');
   const titles=await page.locator('.goty-export-head h1 span, .goty-export-category').evaluateAll(nodes=>nodes.map(n=>({text:n.textContent,width:n.clientWidth,scroll:n.scrollWidth})));
   assert.equal(titles[0].text,"insomniac1986's Games of");
   for(const title of titles)assert.ok(title.scroll<=title.width,`Full title fits: ${title.text}`);
   if(count===5 && mode==='dark' && process.env.GOTY_FONT_SCREENSHOT)await page.locator('.goty-export-poster').screenshot({path:process.env.GOTY_FONT_SCREENSHOT});
  }
 }
 console.log('Spider-Man GOTY font: insomniac1986 heading and category titles fit without truncation for 5/6/7 picks in dark/light themes using the actual font.');
} finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
