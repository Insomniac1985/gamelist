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
window.psnConnectionTest = (days, connected=true) => {
 psnTokenDaysLeft=days;setPsnConnectionState(connected);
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
 let disconnects=0;
 await page.route('**/*',route=>{
  const request=route.request();
  if(request.url().includes('/api/psn-account') && request.method()==='POST'){
   assert.equal(request.postDataJSON().action,'disconnect');disconnects++;
   return route.fulfill({json:{connected:false}});
  }
  return request.url().startsWith(origin)?route.continue():route.abort();
 });
 await page.goto(origin,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.psnConnectionTest);
 await page.evaluate(()=>{window.psnOpened=[];window.open=(...args)=>window.psnOpened.push(args);});
 for(const days of [-10,-1,0,1,4,5,9,10,11,null]){
  await page.evaluate(days=>window.psnConnectionTest(days),days);
  const button=page.locator('#settingsPsnDisconnect');
  const reconnect=days!==null && days<10;
  assert.equal(await button.textContent(),reconnect?'Reconnect':'Disconnect',`Days: ${days}`);
  const status=await page.locator('#settingsPsnStatus').textContent();
  assert.doesNotMatch(status,/-\d/,'Never display negative remaining days');
  if(days!==null && days<=0)assert.match(status,/refresh needed today/);
  const before=disconnects;
  if(reconnect){
   const opened=await page.evaluate(()=>window.psnOpened.length);
   await button.evaluate(b=>b.click());
   assert.equal(disconnects,before,'Reconnect preserves existing credentials');
   assert.equal(await page.evaluate(()=>window.psnOpened.length),opened+1);
   assert.equal(await page.locator('#settingsPsnTokenPage').evaluate(b=>b.hidden),false);
  } else {
   const response=page.waitForResponse(r=>r.url().includes('/api/psn-account') && r.request().method()==='POST');
   await button.evaluate(b=>b.click());await response;
   await page.waitForFunction(()=>document.querySelector('#settingsPsnDisconnect').hidden);
   assert.equal(disconnects,before+1);
  }
 }
 await page.evaluate(()=>window.psnConnectionTest(4,false));
 assert.equal(await page.locator('#settingsPsnDisconnect').evaluate(b=>b.hidden),true);
 console.log('PSN: negative/0/1/4/5/9 days reconnect without disconnecting; 10/11/unknown days retain Disconnect; disconnected action hidden; no negative countdown.');
} finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
