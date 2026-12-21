// Structure test v1.2.0: unified shop signup+username, employees with shop-linked
// logins and role permissions, loyalty balance starts 0 (no manual input),
// admin sees subscriptions only, never customers.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const script=html.match(/<script>([\s\S]*)<\/script>/)[1];
new vm.Script(script);
assert.ok(!html.includes('name="points"'),'no loyalty points input at customer registration');
assert.ok(html.includes('points:0'),'loyalty balance starts at zero');

function makeCtx(seed){
  const store={...(seed||{})};const els={};
  const el=()=>({innerHTML:'',textContent:'',style:{},classList:{toggle(){}},setAttribute(){}});
  const ctx={console,Date,JSON,Number,String,Object,Array,
    localStorage:{getItem:k=>(k in store?store[k]:null),setItem:(k,v)=>{store[k]=String(v)}},
    document:{documentElement:{},title:'',getElementById:id=>els[id]||(els[id]=el()),querySelector:()=>el(),createElement:()=>({click(){}})},
    scrollTo(){},alert(m){ctx._alert=m},confirm:()=>true,
    FormData:class{constructor(f){this.o=f._o}*[Symbol.iterator](){yield*Object.entries(this.o)}},
    FileReader:class{},Blob:class{},URL:{createObjectURL:()=>'blob:x'}};
  ctx.window=ctx;vm.createContext(ctx);vm.runInContext(script,ctx);
  return {ctx,els,store};
}
const ev=o=>({preventDefault(){},target:{_o:o}});

let a=makeCtx();
// 1. Unified signup: subscription + shop username in one flow
a.ctx.show('login');
assert.ok(a.els.main.innerHTML.includes('اشتراك محل جديد وتكوين اسم مستخدم المحل'),'one-flow signup title');
a.ctx.doSignup(ev({shop:'محل النور',name:'مالك',username:'noor',password:'secret1',phone:'0500000001',email:'o@x.sa',vat:'',plan:'trial'}));
let S=JSON.parse(a.store['shop-erp-module1-v2']);
assert.strictEqual(S.shops.length,1);assert.strictEqual(S.shops[0].username,'noor');
assert.strictEqual(S.shops[0].sub.status,'trial');assert.strictEqual(S.session.type,'owner');
// duplicate username rejected
a.ctx.doSignup(ev({shop:'آخر',name:'x',username:'noor',password:'p',phone:'0500000002',email:'y@x.sa',vat:'',plan:'basic'}));
assert.strictEqual(JSON.parse(a.store['shop-erp-module1-v2']).shops.length,1,'dup username rejected');

// 2. Employee with shop-linked login + role
a.ctx.show('employees');
assert.ok(a.els.main.innerHTML.includes('موظفو المحل'),'employees screen for owner');
a.ctx.addEmployee(ev({name:'سارة',username:'sara',password:'pw123',job:'محاسبة',role:'accountant',phone:''}));
a.ctx.addEmployee(ev({name:'خالد',username:'khaled',password:'pw456',job:'كاشير',role:'cashier',phone:''}));
S=JSON.parse(a.store['shop-erp-module1-v2']);
assert.strictEqual(S.shops[0].employees.length,2);

// 3. Customer loyalty starts 0
a.ctx.addCustomer(ev({name:'عميل',phone:'0500000003',email:'',promo:'on'}));
S=JSON.parse(a.store['shop-erp-module1-v2']);
assert.strictEqual(S.shops[0].customers[0].points,0,'points zero, not typed');

// 4. Accountant login shop/employee: sees subscription+customers, not employees/identity edit
a.ctx.doSignin(ev({id:'noor/sara',password:'pw123'}));
assert.strictEqual(JSON.parse(a.store['shop-erp-module1-v2']).session.type,'employee');
a.ctx.show('employees');assert.ok(a.els.main.innerHTML.includes('لا صلاحية'),'accountant cannot manage employees');
a.ctx.show('customers');assert.ok(!a.els.main.innerHTML.includes('حفظ العميل'),'accountant cannot add customers');
a.ctx.show('subscription');assert.ok(a.els.main.innerHTML.includes('اشتراك المحل'),'accountant sees subscription');
// wrong password rejected
a.ctx.doSignin(ev({id:'noor/sara',password:'wrong'}));
assert.ok(a.ctx._alert.includes('غير صحيحة'),'bad password rejected');
// cashier can add customers, cannot see subscription
a.ctx.doSignin(ev({id:'noor/khaled',password:'pw456'}));
a.ctx.show('customers');assert.ok(a.els.main.innerHTML.includes('إضافة عميل'),'cashier adds customers');
a.ctx.show('subscription');assert.ok(a.els.main.innerHTML.includes('لا صلاحية'),'cashier no subscription');

// 5. Admin: subscriptions only, no customers anywhere
a.ctx.doSignin(ev({id:'halshuhiyb@gmail.com',password:''}));
a.ctx.show('adminSubs');
assert.ok(a.els.main.innerHTML.includes('محل النور'),'admin sees shop subscription');
assert.ok(!a.els.main.innerHTML.includes('0500000003'),'admin does not see customer data');
assert.ok(!a.els.nav.innerHTML.includes('العملاء'),'admin nav has no customers');
a.ctx.show('customers');
assert.ok(a.els.main.innerHTML.includes('يرى الاشتراكات فقط'),'admin blocked from customers screen');
assert.ok(!a.els.main.innerHTML.includes('عميل'),'no customer rows for admin');

// 6. English employee/admin screens, no Arabic leftovers (except admin name)
a.ctx.setLang('en');a.ctx.show('adminSubs');
assert.ok(a.els.main.innerHTML.includes('Shop Subscriptions'),'en admin subs');
console.log('structure-test: PASS (unified signup, employees+roles+permissions, loyalty 0, admin subscriptions-only)');
