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
window.gotySettingsIconsTest = (action, language='en') => {
 if(action==='open'){openSettingsDialog();return;}
 if(action==='close'){el.settingsDialog.close();return;}
 const games=GAME_OF_YEAR_CATEGORIES.map(([key],i)=>({id:'goty-'+i,title:'Game '+i,platform:'PS5',section:'backlog',completedAt:'2026-06-01',releaseDate:'2026-01-01',genres:[],tags:key==='indie'?['Indie']:[],multiplayer:key==='multiplayer',owners:['Tester']}));
 state.games=games;state.canEdit=true;state.gotyYear='2026';state.settings.language=language;state.settings.gotyAlwaysShow=true;
 state.settings.gameOfTheYear={'2026':{picks:Object.fromEntries(GAME_OF_YEAR_CATEGORIES.map(([key],i)=>[key,games[i].id]))}};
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
 await page.goto(origin,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.gotySettingsIconsTest);
 for(const width of [390,1440]){
  await page.setViewportSize({width,height:1000});
  for(const language of ['en','es-ES']){
   await page.evaluate(language=>window.gotySettingsIconsTest('setup',language),language);
   const snapshot=()=>page.locator('#gotyEditButton, #gotySaveButton').evaluateAll(buttons=>buttons.map(b=>({html:b.innerHTML,title:b.title,label:b.getAttribute('aria-label')})));
   const before=await snapshot();
   assert.ok(before.every(b=>b.html.includes('<svg')),'Both buttons start with icons');
   for(let repeat=0;repeat<2;repeat++){
    await page.evaluate(()=>window.gotySettingsIconsTest('open'));
    await page.locator('#settingsDialog').waitFor({state:'visible'});
    assert.deepEqual(await snapshot(),before,'Opening Settings must preserve GOTY icons and translated labels');
    await page.evaluate(()=>window.gotySettingsIconsTest('close'));
    assert.deepEqual(await snapshot(),before,'Closing Settings must preserve GOTY icons');
   }
  }
 }
 console.log('GOTY Edit/Download icons and translated tooltips/accessibility labels survive repeated Settings opens and closes in English/Spanish at mobile/desktop widths.');
} finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
