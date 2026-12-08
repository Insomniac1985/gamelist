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
window.gotyYearThemeTest = async (action, forced=false) => {
 if(action==='settings'){state.canEdit=true;state.settings.gotyForceDefaultTheme=forced;openSettingsDialog();return;}
 if(action==='save'){await saveSettingsFromForm({preventDefault(){}},{close:false});return state.settings.gotyForceDefaultTheme;}
 if(action==='close'){el.settingsDialog.close();return;}
 if(action==='year'){return currentGameOfTheYear(new Date(forced));}
 const theme=gotyThemeForYear({...state.settings,customTheme:{mainColor:'#005cff',mainColorReset:false,accentFont:'antique'},gotyForceDefaultTheme:forced},action);
 const logo=await gameOfTheYearExportLogoDataUrl(theme);
 const background=await exportImageDataUrl(theme.backgroundImage || '', 'assets/backgrounds/backdrop.png');
 state.games=[];
 const markup=gameOfTheYearExportMarkup({owner:'Tester',year:action,rows:[],statsGames:[],theme,logo,background});
 return {theme,logo,markup};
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
 await page.goto(origin,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.gotyYearThemeTest);
 for (const [date, year] of [['2027-01-14T12:00:00','2026'],['2027-01-15T12:00:00','2027']]) assert.equal(await page.evaluate(date=>window.gotyYearThemeTest('year',date),date),year);
 const annual=await page.evaluate(()=>window.gotyYearThemeTest('2026'));
 assert.equal(annual.theme.mainColor,'#f2a366');
 assert.equal(annual.theme.accentColor,'#f2a366');
 assert.match(annual.theme.backgroundImage,/goty-2026.png$/);
 await page.evaluate(markup=>{const host=document.createElement('div');host.id='year-poster';host.innerHTML=markup;document.body.append(host);},annual.markup);
 const styles=await page.locator('#year-poster').evaluate(host=>({heading:getComputedStyle(host.querySelector('h1')).backgroundImage,background:getComputedStyle(host.querySelector('.goty-export-poster')).backgroundImage}));
 assert.match(styles.heading,/242, 163, 102/);
 assert.match(styles.background,/data:image/);
 const pixels=await page.evaluate(async src=>{const image=new Image();image.src=src;await image.decode();const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;for(let i=0;i<data.length;i+=4)if(data[i+3]===255)return [...data.slice(i,i+3)];return [];},annual.logo);
 assert.deepEqual(pixels,[242,163,102],'Yearly logo is tinted to the year accent');
 const fallback=await page.evaluate(()=>window.gotyYearThemeTest('2027'));
 assert.equal(fallback.theme.mainColor,'#005cff');assert.equal(fallback.theme.gotyYearTheme,undefined);
 const forced=await page.evaluate(()=>window.gotyYearThemeTest('2026',true));
 assert.equal(forced.theme.mainColor,'#005cff');assert.equal(forced.theme.gotyYearTheme,undefined);
 await page.locator('#year-poster').evaluate(el=>el.remove());
 for (const forced of [false,true]) {
  await page.evaluate(forced=>window.gotyYearThemeTest('settings',forced),forced);
  await page.locator("[data-settings-panel='dev']").click();
  const checkbox=page.locator('#settingsGotyForceDefaultTheme');
  assert.equal(await checkbox.isChecked(),forced);
  assert.equal(await checkbox.locator('xpath=../preceding-sibling::label[1]/input').getAttribute('id'),'settingsGotyAlwaysShow');
  await checkbox.setChecked(!forced);
  assert.equal(await page.evaluate(()=>window.gotyYearThemeTest('save')),!forced);
  await page.evaluate(()=>window.gotyYearThemeTest('close'));
 }
 console.log('Normal GOTY: yearly background, heading palette and logo tint, 2027 fallback, January rollover and adjacent force-default setting persistence passed.');
} finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
