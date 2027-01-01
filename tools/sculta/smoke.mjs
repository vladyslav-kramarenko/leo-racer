/* global process, console, window, document */
/** Run with a DEV server: node tools/sculta/smoke.mjs http://127.0.0.1:5299 <output-dir>
 * optional CHROMIUM_PATH, uses Playwright's Chromium otherwise.
 * Real WebGL/SwiftShader only: the FPS figures are not phone benchmarks.
 */
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
const [base, output] = process.argv.slice(2);
if (!base || !output) throw new Error('Pass local DEV server URL and output directory');
await mkdir(output,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const rows=[];
const worlds=process.env.SCULTA_WORLDS?.split(',') ?? ['construction','sea-to-sky','nature','winter','farm','city'];
const [width,height]=(process.env.SCULTA_VIEWPORT ?? '640x360').split('x').map(Number);
if(!Number.isInteger(width)||!Number.isInteger(height)||width<240||height<240)throw new Error('Invalid SCULTA_VIEWPORT');
try {
 for (const world of worlds) {
  for (const asset of ['sculta','legacy']) {
   const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1});
   await context.addInitScript(({world})=>{
    window.localStorage.setItem('leo.settings',JSON.stringify({worldId:world,worldCatalogVersion:2, soundOn:false, trafficDensity:'busy',playTimeMinutes:15}));
    let n=12345;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
   },{world});
   const page=await context.newPage(), errors=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error' && /THREE|WebGL|shader/i.test(m.text())) errors.push(m.text());});
   await page.goto(base+'/?assets='+asset+'&graphics=low',{waitUntil:'domcontentloaded',timeout:60000});
   await page.getByTestId('start-button').click({timeout:60000});
   await page.waitForFunction(()=>window.__leo?.state().progress>1,{},{timeout:60000});
   // Same initial capture distance per run; exact NPC count and renderer load are not identical.
   await page.waitForFunction(()=>window.__leo.state().progress>8,{},{timeout:60000});
   const r=await page.evaluate(()=>({world:window.__leo.state().world,...window.__leo.live(),progress:window.__leo.state().progress,graphics:document.querySelector('canvas').dataset.graphicsMode,assetMode:document.querySelector('canvas').dataset.assets,shaderErrors:document.querySelector('canvas').dataset.shaderErrors||''}));
   await page.screenshot({path:join(output,world+'-'+asset+'.png')});
   const row={world,asset,progress:r.progress,fps:r.fps,drawCalls:r.drawCalls,triangles:r.triangles,traffic:r.traffic,graphics:r.graphics,assetMode:r.assetMode,shaderErrors:r.shaderErrors,errors};
   rows.push(row);console.log(JSON.stringify(row));
   if(r.world!==world||r.graphics!=='low'||r.assetMode!==asset||r.shaderErrors||errors.length)throw new Error('WebGL regression '+JSON.stringify(row));
   await context.close();
  }
 }
} finally {await browser.close();await writeFile(join(output,'ab.json'),JSON.stringify(rows,null,2));}
