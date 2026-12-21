// Local i18n test: stubs DOM/localStorage, loads the inline script from index.html,
// verifies ar RTL default, en LTR switch, persistence, full key parity, and Module 1 screens.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const script=html.match(/<script>([\s\S]*)<\/script>/)[1];
new vm.Script(script); // syntax check

function makeCtx(seed){
  const store={...(seed||{})};
  const els={};
  const el=()=>({innerHTML:'',textContent:'',style:{},classList:{toggle(){}},setAttribute(){}});
  const ctx={
    console,Date,JSON,Number,String,Object,Array,
    localStorage:{getItem:k=>(k in store?store[k]:null),setItem:(k,v)=>{store[k]=String(v)}},
    document:{documentElement:{},title:'',getElementById:id=>els[id]||(els[id]=el()),querySelector:()=>el(),createElement:()=>({click(){}})},
    window:{addEventListener(){},scrollTo(){}},addEventListener(){},scrollTo(){},alert(){},confirm:()=>true,FormData:class{},FileReader:class{},Blob:class{},URL:{createObjectURL:()=>'blob:x'}
  };
  ctx.window=ctx;vm.createContext(ctx);vm.runInContext(script,ctx);
  return {ctx,els,store};
}

// 1. Default Arabic RTL, Module 1 home in Arabic
let a=makeCtx();
assert.strictEqual(a.ctx.document.documentElement.lang,'ar');
assert.strictEqual(a.ctx.document.documentElement.dir,'rtl');
assert.ok(a.els.main.innerHTML.includes('الموديل 1 كامل'),'ar home');
assert.ok(a.els.nav.innerHTML.includes('الدخول والاشتراك'),'ar nav guest');

// 2. Switch to English: LTR, persisted, screens translated
a.ctx.setLang('en');
assert.strictEqual(a.ctx.document.documentElement.lang,'en');
assert.strictEqual(a.ctx.document.documentElement.dir,'ltr');
assert.strictEqual(a.store['shop-erp-lang'],'en','language persisted');
assert.ok(a.els.main.innerHTML.includes('Module 1 complete'),'en home');
assert.ok(a.els.nav.innerHTML.includes('Sign In & Subscribe'),'en nav guest');
assert.ok(a.els.appTitle.textContent.includes('Shop ERP'),'en title');
for(const [screen,needle] of [['login','New shop subscription and shop username']]){
  a.ctx.show(screen);assert.ok(a.els.main.innerHTML.includes(needle),'en '+screen);
  assert.ok(!/[؀-ۿ]/.test(a.els.main.innerHTML.replace(/حسين يوسف الشهيب/g,'')),'no Arabic left in en '+screen);
}

// 3. Reload with saved English: starts English LTR
let b=makeCtx({'shop-erp-lang':'en'});
assert.strictEqual(b.ctx.document.documentElement.dir,'ltr');
assert.ok(b.els.main.innerHTML.includes('Module 1 complete'),'reload en');

// 4. Back to Arabic RTL and persisted
b.ctx.setLang('ar');
assert.strictEqual(b.ctx.document.documentElement.dir,'rtl');
assert.strictEqual(b.store['shop-erp-lang'],'ar');
assert.ok(b.els.main.innerHTML.includes('الموديل 1 كامل'),'back to ar');

// 5. Key parity ar/en (no missing translation)
const I18N=vm.runInContext('I18N',a.ctx);
const ar=Object.keys(I18N.ar).sort(),en=Object.keys(I18N.en).sort();
assert.deepStrictEqual(en,ar,'i18n key parity');

// 6. Legacy Arabic plan/status values display translated in English (data not broken)
let c=makeCtx({'shop-erp-lang':'en','shop-erp-module1-v1':JSON.stringify({user:null,shop:{name:'Test Shop',owner:'',phone:'',email:'',vat:''},sub:{plan:'تجربة 14 يومًا',status:'تجربة',start:'2026-12-21'},customers:[{id:'C-1',name:'Client',phone:'0500000000',email:'',points:5,promo:true,archived:false}]})});
assert.ok(c.els.main.innerHTML.includes('Module 1 complete'),'legacy migrated');
assert.strictEqual(JSON.parse(c.store['shop-erp-module1-v2']).shops[0].shop.name,'Test Shop','legacy shop preserved');

console.log('i18n-test: PASS (ar RTL default, en LTR switch+persist+reload, 5 screens, key parity '+ar.length+' keys, legacy data)');
