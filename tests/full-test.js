const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const js=html.match(/<script>([\s\S]*)<\/script>/)[1];
function run(storage){
 const els={};
 const mk=id=>els[id]||(els[id]={id,value:'',textContent:'',innerHTML:'',checked:false,style:{},classList:{toggle(){}},setAttribute(){}});
 ['appTitle','appSub','who','loginBtn','langAr','langEn','nav','main'].forEach(mk);
 const ctx={console,localStorage:{getItem:k=>storage[k]??null,setItem:(k,v)=>storage[k]=String(v),removeItem:k=>delete storage[k]},
  document:{documentElement:{},title:'',getElementById:mk,createElement:()=>({click(){}})},
  window:{addEventListener(){},scrollTo(){},open:()=>null},location:{reload(){}},alert:m=>{ctx._alert=m},confirm:()=>true,prompt:()=>'تصفير',
  URL:{createObjectURL:()=>'blob:x',revokeObjectURL(){}},Blob:class{},FileReader:class{}};
 ctx.window.document=ctx.document;vm.createContext(ctx);vm.runInContext(js+';globalThis.__x={show,signup,signin,addCustomer,addSupplier,addProduct,doPurchase,addOffer,doSale,addEmployee,doPayroll,addMaintenance,closeMaintenance,addService,addExpense,addBudget,setLang,myShop,isAdmin,get S(){return S}}',ctx);Object.assign(ctx,ctx.__x);return {ctx,els};
}
// blank-screen regression: corrupt/legacy storage
let r=run({'shop-erp-module1-v2':JSON.stringify({shops:[{username:'old',shop:{name:'محل قديم'}}],session:{type:'owner',shopId:'missing'}})});
assert(r.els.main.innerHTML.length>50,'legacy renders non-blank');
r=run({'shop-erp-v2':'{corrupt'});
assert(r.els.main.innerHTML.includes('ERP'),'corrupt storage renders');
// full flow (dummy example national IDs 1000000000/2000000000, not real people)
const storage={};r=run(storage);const c=r.ctx,e=r.els;
const set=(id,v)=>{e[id]=e[id]||{id,value:'',checked:false,classList:{toggle(){}},setAttribute(){}};e[id].value=v};
c.show('login');
set('su_shop','محل الاختبار');set('su_owner','مالك');set('su_mobile','0500000000');set('su_email','a@b.sa');
set('su_user','1000000000');set('su_pass','secret');set('su_vat','300000000000003');set('su_plan','pro');
c.signup();assert(c.myShop(),'shop created');
c.show('customers');set('c_name','عميل');set('c_mobile','0512345678');set('c_email','');e.c_promo={checked:true};c.addCustomer();
assert.strictEqual(c.myShop().customers[0].points,0,'loyalty starts zero');
c.show('suppliers');set('s_name','مورد');set('s_mobile','');set('s_email','');set('s_vat','');c.addSupplier();
c.show('products');set('p_name','منتج');set('p_barcode','123');set('p_cost','50');set('p_price','115');set('p_stock','10');set('p_min','2');set('p_wh',c.myShop().warehouses[0].id);c.addProduct();
const sh=c.myShop();
c.show('purchases');set('pu_sup',sh.suppliers[0].id);set('pu_prod',sh.products[0].id);set('pu_qty','10');set('pu_cost','50');set('pu_paid','200');c.doPurchase();
assert.strictEqual(sh.products[0].stock,20,'purchase receives stock');
assert.strictEqual(sh.purchases[0].due,300,'supplier payable');
c.show('offers');set('o_name','عرض');set('o_percent','10');set('o_from','2020-01-01');set('o_to','2099-01-01');c.addOffer();
c.show('pos');set('pos_cust',sh.customers[0].id);set('pos_prod',sh.products[0].id);set('pos_qty','2');set('pos_offer',sh.offers[0].id);set('pos_redeem','0');
set('pay_cash','100');set('pay_mada','50');set('pay_visa','57');set('pay_master','0');c.doSale();
assert.strictEqual(sh.sales[0].total,207,'offer discount total');
assert.strictEqual(sh.sales[0].vat,27,'VAT extracted 15/115');
assert.strictEqual(sh.customers[0].points,20,'loyalty earned');
assert.strictEqual(sh.products[0].stock,18,'stock decremented');
c.show('employees');set('e_name','محاسب');set('e_user','2000000000');set('e_pass','pw');set('e_job','محاسب');set('e_role','accountant');set('e_salary','5000');c.addEmployee();
set('pr_emp',sh.employees[0].id);set('pr_month','2026-12');set('pr_inc','500');set('pr_ded','200');c.doPayroll();
assert.strictEqual(sh.payroll[0].net,5300,'payroll net');
c.show('maintenance');set('m_cust',sh.customers[0].id);set('m_device','جوال');set('m_issue','شاشة');set('m_cost','150');c.addMaintenance();
c.closeMaintenance(sh.maintenance[0].id);assert.strictEqual(sh.maintenance[0].status,'done');
c.show('services');set('sv_name','تركيب');set('sv_price','100');set('sv_note','');c.addService();
c.show('accounting');set('ex_cat','إيجار');set('ex_amt','1000');set('ex_note','');c.addExpense();
set('bd_cat','إيجار');set('bd_month','2026-12');set('bd_amt','1200');c.addBudget();
const d=sh.journal.reduce((a,j)=>a+j.debit,0),cr=sh.journal.reduce((a,j)=>a+j.credit,0);
assert(Math.abs(d-cr)<0.01,'journal balanced '+d+'/'+cr);
['home','pos','customers','products','warehouses','purchases','suppliers','offers','maintenance','services','employees','accounting','reports','data','identity','subscription'].forEach(v=>{c.show(v);assert(e.main.innerHTML.length>100,v+' renders')});
c.setLang('en');assert.strictEqual(c.document.documentElement.dir,'ltr','english LTR');
c.show('home');assert(e.main.innerHTML.includes('Total sales'),'english home');
c.setLang('ar');assert.strictEqual(c.document.documentElement.dir,'rtl','arabic RTL');
// admin isolation
c.show('login'); // logout
set('li_id','halshuhiyb@gmail.com');set('li_pass','x');c.signin();
assert(c.isAdmin(),'admin signed in');c.show('customers');
assert(e.main.innerHTML.includes('لا صلاحية'),'admin blocked from customers');
console.log('FULL TEST PASS: all modules, journal balanced, bilingual, admin isolation, blank-screen regression');
