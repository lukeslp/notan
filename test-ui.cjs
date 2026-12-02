const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT||'/home/coolhand/projects/spectre/node_modules/playwright-core');
const out=process.env.EVIDENCE||path.join(require('os').tmpdir(),'notan-verification'),root=process.env.CANDIDATE||__dirname;fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const f=path.join(root,new URL(req.url,'http://local').pathname.replace(/\/$/,'/index.html'));if(!f.startsWith(root)||!fs.existsSync(f)){res.writeHead(404);res.end();return}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2'})[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));});
let checks=0;const results={geometry:[],errors:[],checks:0};const ok=(v,msg)=>{assert.ok(v,msg);checks++};const eq=(a,b,msg)=>{assert.deepEqual(a,b,msg);checks++};
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=process.env.BASE||'http://127.0.0.1:'+server.address().port+'/';const b=await chromium.launch({executablePath:process.env.CHROME||'/home/coolhand/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell',args:['--no-sandbox']});
async function open({width=390,height=844,zoom=100,theme='dark',save,clock=false,query='?endless=5&seed=81051',primary}={}){const c=await b.newContext({viewport:{width,height},colorScheme:theme,hasTouch:true,reducedMotion:'reduce'});await c.route('https://stats.dr.eamer.dev/**',r=>r.fulfill({body:''}));const p=await c.newPage();p.on('pageerror',e=>results.errors.push(e.message));await p.addInitScript(({zoom,theme,save,primary})=>{if(!sessionStorage.getItem('fixture')){if(primary)localStorage.setItem('ink.v1',JSON.stringify(primary));else localStorage.setItem('ink.v1',JSON.stringify({zoom,theme,...save}));sessionStorage.setItem('fixture','yes')}},{zoom,theme,save,primary});if(clock)await p.clock.install();await p.goto(base+query);await p.waitForFunction(()=>window.__notan);await p.evaluate(()=>document.fonts.ready);return{p,c};}
const cells=p=>p.evaluate(()=>Array.from(__notan.S.cells));
async function reset(p){await p.locator('#settings-btn').click();await p.locator('#reset-level').click();}
async function drag(p,selector,ids){const pts=await p.locator(selector).evaluateAll((ns,ids)=>ids.map(i=>{const r=ns[i].getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}}),ids);await p.mouse.move(pts[0].x,pts[0].y);await p.mouse.down();for(const pt of pts.slice(1))await p.mouse.move(pt.x,pt.y,{steps:5});await p.mouse.up();}
async function touch(p,selector,ids,cancel=false,hold=0){const session=await p.context().newCDPSession(p),pts=await p.locator(selector).evaluateAll((ns,ids)=>ids.map(i=>{const r=ns[i].getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}}),ids);await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pts[0]]});if(hold)await p.waitForTimeout(hold);for(const pt of pts.slice(1))await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[pt]});await session.send('Input.dispatchTouchEvent',{type:cancel?'touchCancel':'touchEnd',touchPoints:[]});await session.detach();}
try{
{
const {p,c}=await open();
await p.locator('#settings-btn').click();
await p.waitForSelector('#settings h3.access-group');
eq(await p.locator('#settings h3').allTextContents(),['This board','New Game+','Display','Access'],'Settings heading order');
eq(await p.locator('#settings .sheet-body').evaluate(n=>Array.from(n.querySelectorAll('h3,.setting-row > span:first-child,#reset-all')).map(e=>e.textContent)),['This board','Levels','Current board','Erase progress…','New Game+','New puzzle','Display','Text size','Theme','Access','Access','Speed','Scan','Press time','Release time','Long press','Rest after','Highlight','Brake','Look with','Hold','Up and down','Calibration'],'Settings row order, including conditional Access rows');
eq(await p.locator('#settings-levels').textContent(),'Choose a level…');
eq(await p.locator('#reset-level').textContent(),'Restart');
eq(await p.locator('#settings-sizes button').allTextContents(),['5','8','10','12','15']);
eq(await p.locator('#zoom-sizes button').allTextContents(),['100','115','130','150']);
eq(await p.locator('#settings h3').evaluateAll(ns=>ns.map(n=>{const s=getComputedStyle(n);return [s.font,s.color,s.display,s.marginBottom]})),await p.locator('#settings h3').evaluateAll(ns=>ns.map(()=>{const s=getComputedStyle(document.querySelector('#levels-quick-title'));return [s.font,s.color,s.display,s.marginBottom]})),'Access keeps the game’s heading style');
await p.locator('#settings-levels').click();
eq(await p.locator('#levels[open]').count(),1,'Levels remains a separate sheet');
eq((await p.locator('#levels h3').allTextContents()).map(t=>t.replace(/ · .*$/,'')),['New Game+','New puzzle']);
eq(await p.locator('#sizes button').allTextContents(),['5','8','10','12','15']);
await p.keyboard.press('Escape');
for(const id of ['settings','help']){
 await p.locator('#'+id+'-btn').click();
 eq((await p.locator('#'+id+' .sheet-foot').textContent()).trim(),'All games · lukesteuber.com');
 eq(await p.locator('#'+id+' .sheet-foot a').evaluateAll(ns=>ns.map(n=>[n.textContent,n.getAttribute('href'),n.className])),[['All games','https://lukesteuber.com/minimal/','foot-btn'],['lukesteuber.com','https://lukesteuber.com','foot-btn']]);
 await p.keyboard.press('Escape');
}
await c.close();
}
// Real inputs, isolated practice state, path painting and recovery.
{
const {p,c}=await open();eq(await p.locator('dialog[open]').count(),0,'straight to play');eq(await p.evaluate(()=>[__notan.RAMP.length,__notan.PLUS.length]),[53,20]);
await drag(p,'#grid .cell',[0,2,12]);eq((await cells(p)).flatMap((v,i)=>v?[i]:[]),[0,1,2,7,12],'actual path not rectangle');await p.locator('#undo-btn').click();ok((await cells(p)).every(v=>v===0),'one Undo restores drag');
await touch(p,'#grid .cell',[0,2,12],true);ok((await cells(p)).every(v=>v===0),'cancelled touch rolls back');
const cell=await p.locator('#grid .cell').first().boundingBox();await p.touchscreen.tap(cell.x+cell.width/2,cell.y+cell.height/2);await p.touchscreen.tap(cell.x+cell.width/2,cell.y+cell.height/2);eq((await cells(p))[0],2,'double tap marks');await reset(p);
await p.locator('#grid .cell').first().focus();await p.keyboard.press('Space');await p.keyboard.press('l');ok(await p.evaluate(()=>__notan.S.locks.row[0]),'keyboard lock');await reset(p);await p.locator('#undo-btn').click();ok(await p.evaluate(()=>__notan.S.locks.row[0]&&__notan.S.cells[0]===1),'reset Undo restores lock and fill');await reset(p);
const before=await cells(p);await p.locator('#help-btn').click();await p.locator('.practice-cell').nth(2).click();await p.keyboard.press('ArrowRight');await p.keyboard.press('Space');eq(await p.locator('#help[open]').count(),1,'pointer then keyboard stays in Help');eq(await p.locator('.practice-cell.ink').count(),2,'pointer then keyboard edits next cell');await p.evaluate(()=>document.querySelector('#practice-reset').click());await drag(p,'.practice-cell',[0,4]);eq(await p.locator('.practice-cell.ink').count(),5,'lesson drag fills run');ok((await p.locator('#practice-feedback').textContent()).includes('one run of five'),'completion feedback');eq(await cells(p),before,'practice never alters puzzle');await p.locator('#practice-undo').click();eq(await p.locator('.practice-cell.ink').count(),0,'practice single undo');await touch(p,'.practice-cell',[0,4],true);eq(await p.locator('.practice-cell.ink').count(),0,'practice cancellation');
await p.locator('#lesson-next').click();await touch(p,'.practice-cell',[0,2]);await p.locator('.practice-cell').nth(4).click();await p.locator('#practice-mode').click();await p.locator('.practice-cell').nth(3).click();eq(await p.locator('.practice-cell.mark').count(),1,'explicit gap dot');ok((await p.locator('#practice-feedback').textContent()).startsWith('Three,'),'gap lesson solved');
await p.locator('#lesson-next').click();eq(await p.locator('.possibility').count(),2,'two overlap placements');await drag(p,'.practice-cell',[1,3]);eq(await p.locator('.practice-cell.ink').count(),3);ok((await p.locator('#practice-feedback').textContent()).includes('Only the middle three'),'deduction not completed line');eq(await p.locator('.practice-cell.mark').count(),0,'ends unknown');
await p.evaluate(()=>document.querySelector('#practice-reset').click());await touch(p,'.practice-cell',[0],false,450);eq(await p.locator('.practice-cell.mark').count(),1,'hold marks');await p.evaluate(()=>document.querySelector('#practice-reset').click());await p.locator('.practice-cell').nth(1).focus();await p.keyboard.press('Space');await p.keyboard.press('Shift+ArrowRight');await p.keyboard.press('Shift+ArrowRight');eq(await p.locator('.practice-cell.ink').count(),3,'keyboard painting');await p.keyboard.press('z');eq(await p.locator('.practice-cell.ink').count(),2,'keyboard undo');await p.evaluate(()=>document.querySelector('#practice-reset').click());await p.locator('.practice-cell').nth(0).click({button:'right'});eq(await p.locator('.practice-cell.mark').count(),1,'right click');
await p.keyboard.press('Escape');eq(await cells(p),before,'practice history isolated');await p.locator('#hint-btn').click();ok(await p.evaluate(()=>!!__notan.S.hint),'explicit hint');
await reset(p);const sol=await p.evaluate(()=>Array.from(__notan.S.puz.sol));for(let i=0;i<sol.length;i++)if(sol[i])await p.locator('#grid .cell').nth(i).click();await p.waitForFunction(()=>__notan.S.solved);ok(await p.locator('#share-btn').isVisible(),'share blank retained');await p.locator('#next-btn').click();ok(!(await p.evaluate(()=>__notan.S.solved)),'next fresh puzzle');await c.close();
}
// Isolated import once; never change production's byte string.
{
const primary={at:'cup',solved:{square:10},hinted:{square:true},boards:{cup:{c:'100000000',t:7,locks:{row:[true,false,false],col:[]},h:true}},zoom:100,theme:'dark',gentleCue:false,rampOrder:2};const {p,c}=await open({primary,query:'?level=2'});ok(await p.evaluate(()=>__notan.S.locks.row[0]),'an existing ink.v1 save keeps its locks');ok(await p.evaluate(()=>JSON.parse(localStorage.getItem('ink.v1')).solved.square===10),'an existing ink.v1 save keeps its solves');await reset(p);await p.reload();ok(!(await p.evaluate(()=>__notan.S.locks.row[0])),'reset puzzle persists after reload');await c.close();
}
// Nothing is hinted unasked; the bulb on the bar is the one way to a hint.
{
const {p,c}=await open({clock:true,save:{gentleCue:true}});await p.clock.fastForward(60000);eq(await p.evaluate(()=>[__notan.S.hinted,!!__notan.S.hint,document.querySelectorAll('.nudge').length]),[false,false,0],'a minute of waiting hints nothing');const bulb=await p.locator('#hint-btn').evaluate(n=>{const r=n.getBoundingClientRect();return{bar:!!n.closest('.bar'),w:r.width,h:r.height}});ok(bulb.bar&&bulb.w>=44&&bulb.h>=44,'the hint bulb sits on the bar at touch size');eq(await p.locator('dialog #hint-btn, #cue-btn').count(),0,'Settings holds no hint or cue control');await p.locator('#hint-btn').click();ok(await p.evaluate(()=>!!__notan.S.hint&&__notan.S.hinted&&document.querySelector('.hint').classList.contains('on')),'the bulb rings a square');ok(await p.evaluate(()=>!('gentleCue' in JSON.parse(localStorage.getItem('ink.v1')))),'the old cue preference is dropped from the save');await c.close();
}
// A mouse that loses capture just before its release (a buttonless move lands first) keeps its stroke.
{
const {p,c}=await open();const cdp=await c.newCDPSession(p);const box=await p.locator('#grid .cell').first().boundingBox();const at=n=>({x:box.x+box.width*(n+.5),y:box.y+box.height/2});const mouse=(type,n,held,extra={})=>cdp.send('Input.dispatchMouseEvent',{type,...at(n),button:held?'left':'none',buttons:held?1:0,...extra});await mouse('mousePressed',0,true,{clickCount:1});await mouse('mouseMoved',1,true);await mouse('mouseMoved',2,true);await mouse('mouseMoved',2,false);await mouse('mouseReleased',2,false,{button:'left',clickCount:1});eq(await p.evaluate(()=>[Array.from(__notan.S.cells.slice(0,3)),__notan.S.undo.length,!!__notan.S.drag]),[[1,1,1],1,false],'a stroke survives capture lost just before release');await c.close();
}
// Sheet geometry, close reachability and accessible DOM at narrow/landscape/desktop.
for(const [width,height] of [[320,700],[390,844],[844,390],[1280,900]])for(const zoom of [100,150])for(const theme of ['light','dark']){
const {p,c}=await open({width,height,zoom,theme});
for(const id of ['settings','help','levels']){
 await p.locator({'settings':'#settings-btn','help':'#help-btn','levels':'#lvl-btn'}[id]).click();
 if(id==='help'){await p.locator('#lesson-next').click();await p.locator('#lesson-next').click();}
 const m=await p.locator('#'+id).evaluate(d=>{const r=d.getBoundingClientRect(),body=d.querySelector('.sheet-body'),close=d.querySelector('.sheet-x');return {width:r.width,height:r.height,bodyOverflow:body.scrollWidth-body.clientWidth,closeY:close.getBoundingClientRect().y,closeH:close.getBoundingClientRect().height,bodyH:body.clientHeight,contentH:body.scrollHeight}});
 ok(m.width<=width&&m.height<=height,'sheet fits');ok(m.bodyOverflow<=1,'no horizontal overflow');ok(m.closeH>=44,'44px Close');
 await p.locator('#'+id+' .sheet-body').evaluate(n=>n.scrollTop=n.scrollHeight);eq(Math.round((await p.locator('#'+id+' .sheet-x').boundingBox()).y),Math.round(m.closeY),'close stays fixed');
 if(id==='help'){
  await p.locator('#help .sheet-body').evaluate(n=>n.scrollTop=n.scrollHeight);const box=await p.locator('#help .sheet-x').boundingBox();ok(box.y>=0&&box.y+box.height<=height,'scrolled help retains Close');ok(await p.locator('#practice-controls dt').count()===3,'three control lines');
 }
 await p.locator('#'+id+' .sheet-body').evaluate(n=>n.scrollTop=0);
 if((width===390||width===1280)&&zoom===100)await p.screenshot({path:path.join(out,id+'-'+width+'-'+theme+'.png')});
 results.geometry.push({width,height,zoom,theme,id,...m});
 if(zoom===100&&width===390){await p.addScriptTag({path:process.env.AXE||'/home/coolhand/projects/inclusion-economics/node_modules/.pnpm/axe-core@4.13.0/node_modules/axe-core/axe.min.js'});const axe=await p.evaluate(async()=>{const r=await axe.run(document.querySelector('dialog[open]'));return r.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)}))});eq(axe,[],'axe '+id);}
 await p.locator('#'+id+' .sheet-x').click();eq(await p.locator('dialog[open]').count(),0,'Close dismisses');
}
await c.close();}
// Hints say fill or empty, and following them without ever marking a square reaches the end.
{
const {p,c}=await open({query:'?level=30'});let last=-1,repeats=0,steps=0;
for(;steps<200&&!(await p.evaluate(()=>__notan.isSolved()));steps++){await p.locator('#hint-btn').click();const h=await p.evaluate(()=>({i:__notan.S.hint.i,fill:__notan.S.hint.fill,ring:document.querySelector('.hint').className}));if(h.i===last)repeats++;last=h.i;if(steps===0){ok(h.fill===true&&/\bfill\b/.test(h.ring),'the ring shows that the square is to be filled');ok(await p.locator('.hint').evaluate(n=>getComputedStyle(n,'::after').content!=='none'),'answer drawn inside the ring');}await p.locator('#grid .cell').nth(h.i).click();}
await p.waitForFunction(()=>__notan.S.solved);ok(await p.evaluate(()=>!Array.from(__notan.S.cells).includes(2)),'hints alone finish level 30 with no square marked');eq(repeats,0,'no square is hinted twice running');await c.close();
}
// A second press on the bulb makes the ringed move as a tap would: one Undo step, saved, spoken the same way.
{
const {p,c}=await open({query:'?level=20'});
const st=()=>p.evaluate(()=>{const S=__notan.S,b=JSON.parse(localStorage.getItem('ink.v1')).boards[S.puz.id];return{cells:Array.from(S.cells).join(''),hint:S.hint&&{i:S.hint.i,wrong:!!S.hint.wrong},undo:S.undo.length,ring:document.querySelector('.hint').classList.contains('on'),saved:b&&b.c}});
const said=async()=>{await p.waitForTimeout(120);return p.locator('#live').textContent();};
const bulb=()=>p.locator('#hint-btn').click(),tap=async(i,o)=>{await p.locator('#grid .cell').nth(i).click(o);await p.waitForTimeout(350);};
const changed=(x,y)=>[...y].flatMap((v,i)=>v!==x[i]?[i]:[]);
await bulb();const a=await st();ok(a.hint&&!a.hint.wrong&&a.ring&&a.undo===0,'one press rings a square and changes nothing');ok((await said()).endsWith('should be filled. Press Hint again to fill it.'),'the hint says a second press fills it');
await bulb();const b=await st();eq(changed(a.cells,b.cells),[a.hint.i],'a second press changes the ringed square only');eq(b.cells[a.hint.i],'1','and fills it');ok(!b.hint&&!b.ring&&b.undo===1,'the ring goes and the move is one Undo step');eq(b.saved,b.cells,'the hinted move is saved');eq(await said(),'filled','the move is spoken as a tap is');
await p.locator('#undo-btn').click();eq((await st()).cells,a.cells,'Undo takes the hinted move back');
// Mistakes: a wrong fill is cleared (empties never have to be marked); a wrong mark is filled.
const sol=await p.evaluate(()=>Array.from(__notan.S.puz.sol)),w=await p.evaluate(()=>__notan.S.puz.w),row=i=>Math.floor(i/w),gap=sol.indexOf(0),full=sol.indexOf(1);
await tap(gap);await bulb();eq((await st()).hint,{i:gap,wrong:true},'a wrong fill is ringed');ok((await said()).endsWith('is wrong. Press Hint again to clear it.'),'the hint says a second press clears it');await bulb();eq((await st()).cells[gap],'0','a second press clears the wrong fill');
await tap(full,{button:'right'});await bulb();eq((await st()).hint,{i:full,wrong:true},'a wrong mark is ringed');await bulb();eq((await st()).cells[full],'1','a second press fills the wrongly marked square');
// A tap between the presses takes the ring down, so the next press shows a hint again.
await bulb();const s1=await st(),other=sol.findIndex((v,i)=>v&&i!==s1.hint.i&&s1.cells[i]==='0');await tap(other);const s2=await st();ok(!s2.hint,'a tap takes the ring down');await bulb();const s3=await st();ok(s3.hint&&s3.cells===s2.cells,'so the next press shows a hint, not a move');
// A locked line: an unlocked square comes first; a locked one keeps its refusal until the line is unlocked.
await reset(p);const gap2=sol.findIndex((v,i)=>!v&&row(i)!==row(gap));await tap(gap2);await tap(gap);await p.locator('#grid .cell').nth(gap).focus();await p.keyboard.press('l');ok(await p.evaluate(r=>__notan.S.locks.row[r],row(gap)),'the row with the newest mistake is locked');
await bulb();eq((await st()).hint,{i:gap2,wrong:true},'an unlocked wrong square is ringed before a locked one');await bulb();eq((await st()).cells[gap2],'0','and a second press clears it');
await bulb();eq((await st()).hint,{i:gap,wrong:true},'then the locked one');ok((await said()).endsWith('is wrong. Its line is locked.'),'with its lock named, as before');const held=(await st()).cells;await bulb();eq((await st()).cells,held,'a second press leaves a locked line alone');
await p.keyboard.press('l');await bulb();eq((await st()).cells[gap],'0','unlocked, the next press clears it');
eq(await p.evaluate(()=>__notan.S.hinted),true,'the board remembers that it was hinted');await c.close();
}
// The bulb alone, two presses a square, finishes a generated board and a level with no square marked; a hinted best time is still remembered.
for(const query of ['?endless=5&seed=81051','?level=12']){
const {p,c}=await open({query});const ink=await p.evaluate(()=>Array.from(__notan.S.puz.sol).filter(Boolean).length);let presses=0;
for(;presses<300&&!(await p.evaluate(()=>__notan.S.solved));presses++)await p.locator('#hint-btn').click();
eq(presses,2*ink,'two presses per filled square finish '+query);ok(await p.evaluate(()=>!Array.from(__notan.S.cells).includes(2)),'no square marked on '+query);
if(query==='?level=12')ok(await p.evaluate(()=>{const v=JSON.parse(localStorage.getItem('ink.v1'));return typeof v.solved.house==='number'&&v.hinted.house===true}),'the solve is kept and marked as hinted');await c.close();
}
// Finished numbers are unchanged from production; numerals scale with the board; a locked line's numbers are red.
{
const {p,c}=await open({query:'?level=1'});eq(await p.locator('.clue').first().evaluate(n=>parseFloat(getComputedStyle(n).fontSize)),20,'large numerals on a small board');
await p.locator('#grid .cell').nth(0).click();await p.locator('#grid .cell').nth(1).click();
eq(await p.locator('.clue span.n-done').first().evaluate(n=>[getComputedStyle(n).textDecorationLine,getComputedStyle(n).transform]),['line-through','none'],'done numbers look as they do in production');eq(await p.locator('.clue span.n-done').first().evaluate(n=>[n.classList.contains('pop'),getComputedStyle(n).animationName]),[false,'none'],'a finished number does not bounce');
await p.locator('#grid .cell').nth(2).focus();await p.keyboard.press('l');
eq(await p.locator('.rc.locked span').first().evaluate(n=>[getComputedStyle(n).color,getComputedStyle(n.parentNode,'::before').content]),['rgb(217, 48, 54)','none'],'locked clue numbers are red, with no bar beside them');
await p.keyboard.press('l');eq(await p.locator('.clue.locked').count(),0,'unlocking clears the red');await c.close();
const big=await open({query:'?endless=15&seed=81051',width:390,height:844});ok(await big.p.locator('.clue').first().evaluate(n=>parseFloat(getComputedStyle(n).fontSize))>=11,'dense boards keep readable numerals');eq(await big.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'dense board still fits the phone');await big.c.close();
}
// The clock stops while a sheet is open.
{
const {p,c}=await open({clock:true,query:'?level=12'});await p.locator('#grid .cell').nth(0).click();await p.clock.runFor(3000);const before=await p.evaluate(()=>__notan.S.time);ok(before>=2,'clock runs in play');
await p.locator('#settings-btn').click();await p.clock.runFor(8000);eq(await p.evaluate(()=>__notan.S.time),before,'clock holds while Settings is open');await c.close();
}
// A save carried from another address folds in: it adds, keeps the better time, and never moves a player back.
{
const enc=v=>encodeURIComponent(Buffer.from(JSON.stringify(v)).toString('base64'));
const carried={at:'flag',solved:{square:9,cup:30,plus:12},hinted:{plus:true},boards:{stairs:{c:'100110111',t:5}},plusUnlocked:false,rampOrder:2};
const fresh=await open({query:'?x=1#carry='+enc(carried)});eq(await fresh.p.evaluate(()=>{const v=JSON.parse(localStorage.getItem('ink.v1'));return[__notan.S.puz.id,Object.keys(v.solved).sort(),location.hash];}),['flag',['cup','plus','square'],''],'an empty save adopts the carried place and progress');await fresh.c.close();
const mine={at:'tree',solved:{square:4,cup:50,stairs:8},hinted:{},boards:{},zoom:100,theme:'dark',gentleCue:false,rampOrder:2};
const kept=await open({primary:mine,query:'?x=1#carry='+enc(carried)});eq(await kept.p.evaluate(()=>{const v=JSON.parse(localStorage.getItem('ink.v1'));return[__notan.S.puz.id,v.solved,v.hinted,Object.keys(v.boards)];}),['tree',{square:4,cup:30,stairs:8,plus:12},{plus:true},[]],'an existing save keeps its place, takes better times and new solves, and ignores a board it already solved');await kept.c.close();
const bad=await open({primary:mine,query:'?x=1#carry=%%%'});eq(await bad.p.evaluate(()=>JSON.parse(localStorage.getItem('ink.v1')).solved),{square:4,cup:50,stairs:8},'a damaged carry changes nothing');await bad.c.close();
const plus=await open({query:'?plus=3'});eq(await plus.p.evaluate(()=>[__notan.S.puz.plus,__notan.S.puz.index]),[true,2],'a New Game+ address reopens its board after the save is lost');await plus.c.close();
}
// Wins after the campaign (ink.plus.v1): New Game+ levels and Quick play boards solved once level 53 is, each counted once.
{
// Fills every square of the answer but one, then taps that one: a real move solves the board.
const solveNow=async p=>{const i=await p.evaluate(()=>{const S=__notan.S,sol=S.puz.sol;let last=-1;for(let k=0;k<sol.length;k++){if(sol[k]&&last<0){last=k;S.cells[k]=0}else S.cells[k]=sol[k]?1:0}return last});await p.locator('#grid .cell').nth(i).click();await p.waitForFunction(()=>__notan.S.solved);};
const hudText=p=>p.locator('#lvl-text').textContent(),meta=async p=>{await p.locator('#lvl-btn').click();const v=await p.evaluate(()=>[document.querySelector('#lv-meta').className,document.querySelector('#lv-meta').textContent]);await p.keyboard.press('Escape');return v},key=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('ink.plus.v1')));
const probe=await open({query:'?level=1'});const [RIDS,PIDS]=await probe.p.evaluate(()=>[__notan.RAMP.map(q=>q.id),__notan.PLUS.map(q=>q.id)]);await probe.c.close();
const all=Object.fromEntries(RIDS.map(id=>[id,60])),done={solved:all,plusUnlocked:true,rampOrder:2,at:RIDS[RIDS.length-1]};
// Before level 53 is solved, a New Game+ address and Quick play count nothing.
{const {p,c}=await open({query:'?plus=3'});await solveNow(p);eq([await hudText(p),await key(p)],['+3',null],'a locked New Game+ level reached by its address counts nothing');
await p.evaluate(()=>{history.replaceState(null,'','?endless=5&seed=81051');});await p.reload();await p.waitForFunction(()=>window.__notan);await solveNow(p);eq([await hudText(p),await key(p)],['∞ 5',null],'Quick play before the campaign is finished counts nothing');await c.close();}
// After it: +k / 20 and the levels with the wins since; once per board.
{const {p,c}=await open({save:done,query:'?plus=1'});eq([await hudText(p),await meta(p)],['+0 / 20',['','53 ✓53 levels solved']],'a New Game+ level reads how many of the twenty are solved since; the Levels sheet shows the 53');
await solveNow(p);eq([await hudText(p),await key(p)],['+1 / 20',{version:1,wins:1,held:PIDS[0],set:[PIDS[0]]}],'a fresh solve counts once');
eq(await p.locator('#lvl-btn').getAttribute('aria-label'),'New Game+ level 1 of 20, 1 of 20 solved. Choose a level','the level button says the count in words');
await p.evaluate(()=>__notan.open(__notan.PLUS[0]));await solveNow(p);eq((await key(p)).wins,1,'solving the same level again counts nothing');
await p.reload();await p.waitForFunction(()=>window.__notan);eq(await meta(p),['','53 + 1 ✓53 levels and 1 more board solved'],'the count survives a reload, in the Levels sheet, said in words');
eq(await p.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('ink.v1')).solved).length),RIDS.length+1,'the campaign save keeps its levels');
await p.evaluate(()=>{history.replaceState(null,'','?endless=5&seed=81051');});await p.reload();await p.waitForFunction(()=>window.__notan);await solveNow(p);
eq([await hudText(p),(await key(p)).wins,(await key(p)).held,(await meta(p))[1].slice(0,8)],['∞ 5',2,'endless:5:81051','53 + 2 ✓'],'a Quick play board counts after the campaign');
await p.evaluate(()=>{history.replaceState(null,'','?endless=5&seed=81051');});await p.reload();await p.waitForFunction(()=>window.__notan);await solveNow(p);eq((await key(p)).wins,2,'the same Quick play board again counts nothing');
await c.close();}
// Deals prefer levels not solved since; the one that completes the twenty, with every level solved, ends the game.
for(const ramp of [true,false]){
const left=[PIDS[4],PIDS[15]],set=PIDS.filter(id=>!left.includes(id)),solved=ramp?all:Object.fromEntries(RIDS.slice(1).map(id=>[id,60]));
const {p,c}=await open({save:{...done,solved},query:'?plus=8'});await p.evaluate(v=>localStorage.setItem('ink.plus.v1',v),JSON.stringify({version:1,wins:40,held:'',set}));await p.reload();await p.waitForFunction(()=>window.__notan);
eq(await hudText(p),'+18 / 20','+18 / 20 on a level solved before');
await solveNow(p);await p.locator('#next-btn').click();eq(await p.evaluate(()=>__notan.S.puz.index),15,'Next skips to the next level not solved since');
await solveNow(p);await p.locator('#next-btn').click();eq(await p.evaluate(()=>__notan.S.puz.index),4,'then round to the first one left');
await solveNow(p);eq(await p.evaluate(()=>[document.querySelector('#lvl-text').textContent,document.querySelector('#end-line').hidden,document.querySelector('#end-line').textContent]),['+20 / 20',!ramp,'All 73 boards solved.'],ramp?'the last of the twenty, with every level solved, shows All 73 boards solved.':'with a level still unsolved, completing the twenty does not end the game');
await p.locator('#next-btn').click();eq([await p.evaluate(()=>__notan.S.puz.index),await hudText(p)],[5,'+6'],'with all twenty solved, Next goes on in order and the level reads +n');
await p.locator('#lvl-btn').click();eq(await p.evaluate(()=>[document.querySelector('#plus-title').textContent,document.querySelectorAll('#plus-grid .lv.done').length,document.querySelector('#lv-meta [aria-hidden]').textContent]),['New Game+ · 20 / 20',20,'53 + 43 ✓'],'the Levels sheet counts New Game+ in its heading and marks the twenty');
await c.close();}
// Old New Game+ solves in ink.v1 do not count toward the fresh twenty.
{const {p,c}=await open({save:{...done,solved:{...all,...Object.fromEntries(PIDS.map(id=>[id,30]))}},query:'?level=1'});await p.locator('#lvl-btn').click();
eq(await p.evaluate(()=>[document.querySelector('#plus-title').textContent,document.querySelectorAll('#plus-grid .lv.done').length,document.querySelectorAll('#plus-grid .lv').length]),['New Game+ · 0 / 20',0,20],'New Game+ starts fresh, its grid of twenty kept');await c.close();}
// +k / 20 fits the HUD on a 320 px phone, clear of the restart button, up to zoom 130.
for(const zoom of [100,130]){const {p,c}=await open({save:done,query:'?plus=12',width:320,height:640,zoom});await p.evaluate(v=>localStorage.setItem('ink.plus.v1',v),JSON.stringify({version:1,wins:888,held:'',set:PIDS.slice(0,17)}));await p.reload();await p.waitForFunction(()=>window.__notan);
const r=await p.locator('.hud').boundingBox(),q=await p.locator('#control-restart').boundingBox();eq(await hudText(p),'+17 / 20','the level reads +17 / 20');ok(r.x>=q.x+q.width-1&&r.x+r.width<=320,'the HUD fits 320 px at zoom '+zoom+' ('+Math.round(r.x)+'–'+Math.round(r.x+r.width)+')');await p.screenshot({path:path.join(out,'hud-320-'+zoom+'.png')});await c.close();}
// Play counts for the web page's counter: one event per fresh solve and per restart that clears a board, named by
// level id, New Game+ id or Quick play size (never a seed). The counter is a stub here and its host answers empty.
{
const counted=async(query,save={})=>{const c=await b.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});await c.route('https://stats.dr.eamer.dev/**',r=>r.fulfill({body:''}));const p=await c.newPage();p.on('pageerror',e=>results.errors.push(e.message));await p.addInitScript(save=>{window.__tallies=[];window.goatcounter={count:o=>window.__tallies.push(o)};if(!sessionStorage.getItem('fixture')){localStorage.setItem('ink.v1',JSON.stringify({zoom:100,theme:'dark',...save}));sessionStorage.setItem('fixture','yes')}},save);await p.goto(base+query);await p.waitForFunction(()=>window.__notan);return{p,c}};
const sent=p=>p.evaluate(()=>window.__tallies.map(o=>o.path));
{const {p,c}=await counted('?level=2');eq(await sent(p),[],'opening a level counts nothing');
await reset(p);eq(await sent(p),[],'restarting a blank board counts nothing');
await p.locator('#grid .cell').first().click();await reset(p);eq(await sent(p),['notan/restart/cup'],'restarting a begun board counts once, by level id');
await solveNow(p);await p.waitForTimeout(400);eq(await p.evaluate(()=>window.__tallies.slice(1)),[{path:'notan/solve/cup',title:'Notan solve/cup',event:true}],'a fresh solve counts once, as an event');
const sol=await p.evaluate(()=>Array.from(__notan.S.puz.sol).join(''));
await reset(p);eq(await sent(p),['notan/restart/cup','notan/solve/cup','notan/restart/cup'],'playing a solved level again counts as a restart');await c.close();
// A board saved solved (the page closed inside the double-tap wait) reopens solved and counts nothing.
const again=await counted('?level=2',{boards:{cup:{c:sol,t:5}},at:'cup'});await again.p.waitForFunction(()=>__notan.S.solved);eq(await sent(again.p),[],'reopening a solved board counts nothing');await again.c.close();}
{const {p,c}=await counted('?plus=1',done);await solveNow(p);eq(await sent(p),['notan/solve/plus-submarine'],'a New Game+ solve counts by its level id');await c.close();}
{const {p,c}=await counted('?endless=5&seed=81051');await solveNow(p);await p.locator('#next-btn').click();ok(await p.evaluate(()=>__notan.S.puz.seed!==81051),'Next deals a new Quick play board');
await solveNow(p);await reset(p);eq(await sent(p),['notan/solve/endless/5','notan/solve/endless/5','notan/restart/endless/5'],'Quick play counts by size, never by seed');await c.close();}
}
}
eq(results.errors,[],'no page errors');results.checks=checks;fs.writeFileSync(path.join(out,'verification.json'),JSON.stringify(results,null,2));console.log('PASS',checks,'checks;',results.geometry.length,'sheet states');
}catch(e){fs.writeFileSync(path.join(out,'failure.json'),JSON.stringify({checks,error:e.stack,...results},null,2));throw e}finally{await b.close();server.close()}})().catch(e=>{console.error(e);process.exit(1)});
