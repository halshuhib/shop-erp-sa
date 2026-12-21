// Unified single sign-in test v2.2.0: username = national ID for shop owner
// and every employee; system resolves role + shop + landing panel from ID.
// All IDs below are dummy examples (1000000000-style), not real people.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const html = fs.readFileSync(__dirname + '/../index.html', 'utf8');
const js = html.match(/<script>([\s\S]*)<\/script>/)[1];
new vm.Script(js);
assert(html.includes('v2.2.0'), 'version v2.2.0');

function run(storage) {
  const els = {};
  const mk = id => els[id] || (els[id] = { id, value: '', textContent: '', innerHTML: '', checked: false, style: {}, classList: { toggle() {} }, setAttribute() {} });
  ['appTitle', 'appSub', 'who', 'loginBtn', 'langAr', 'langEn', 'nav', 'main'].forEach(mk);
  const ctx = { console, localStorage: { getItem: k => storage[k] ?? null, setItem: (k, v) => storage[k] = String(v), removeItem: k => delete storage[k] },
    document: { documentElement: {}, title: '', getElementById: mk, createElement: () => ({ click() {} }) },
    window: { addEventListener() {}, scrollTo() {} }, location: { reload() {} },
    alert: m => { ctx._alert = m; }, confirm: () => true,
    URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} }, Blob: class {}, FileReader: class {} };
  vm.createContext(ctx);
  vm.runInContext(js + ';globalThis.__x={show,signup,signin,addEmployee,saveAdminId,adminId,setLang,myShop,myEmp,isAdmin,landing,validId,get S(){return S},get cur(){return cur}}', ctx);
  Object.assign(ctx, ctx.__x);Object.defineProperty(ctx,"cur",{get:()=>ctx.__x.cur});Object.defineProperty(ctx,"S",{get:()=>ctx.__x.S});
  const set = (id, v) => { mk(id).value = v; };
  return { ctx, els, set };
}
const storage = {};
let { ctx: c, els: e, set } = run(storage);

// ID format: 10 digits starting 1 or 2
assert.strictEqual(c.validId('1000000000'), true);
assert.strictEqual(c.validId('2000000000'), true);
assert.strictEqual(c.validId('3000000000'), false, 'starts with 3 rejected');
assert.strictEqual(c.validId('100000000'), false, '9 digits rejected');
assert.strictEqual(c.validId('shopuser'), false, 'letters rejected');

// One login screen, Arabic RTL, ID label
c.show('login');
assert(e.main.innerHTML.includes('شاشة دخول واحدة للجميع'), 'single login screen text');
assert(e.main.innerHTML.includes('رقم الهوية (اسم المستخدم)'), 'ID is username label');
assert.strictEqual((e.main.innerHTML.match(/id="li_id"/g) || []).length, 1, 'exactly one login identifier field');

// Owner signup with invalid ID rejected, dummy valid ID accepted
set('su_shop', 'محل أ'); set('su_owner', 'مالك أ'); set('su_mobile', '0500000001');
set('su_email', 'owner-a@example.sa'); set('su_user', '3000000000'); set('su_pass', 'pw-a');
set('su_vat', ''); set('su_plan', 'pro'); c.signup();
assert.strictEqual(c.S.shops.length, 0, 'invalid owner ID rejected');
set('su_user', '1000000000'); c.signup();
assert.strictEqual(c.S.shops.length, 1, 'owner created with dummy ID');
assert.strictEqual(c.S.session.type, 'owner');
assert.strictEqual(c.cur, 'home', 'owner lands on shop home');

// Employees: invalid ID, duplicate ID, then cashier + accountant
c.show('employees');
set('e_name', 'كاشير'); set('e_user', '123'); set('e_pass', 'pw-c'); set('e_job', 'كاشير');
set('e_role', 'cashier'); set('e_salary', '3000'); set('e_email', ''); set('e_mobile', '');
c.addEmployee(); assert.strictEqual(c.myShop().employees.length, 0, 'invalid employee ID rejected');
set('e_user', '1000000000'); c.addEmployee();
assert.strictEqual(c.myShop().employees.length, 0, 'employee ID duplicating owner rejected');
set('e_user', '2000000000'); set('e_email', 'cashier@example.sa'); set('e_mobile', '0500000002');
c.addEmployee(); assert.strictEqual(c.myShop().employees.length, 1, 'cashier added');
set('e_name', 'محاسب'); set('e_user', '2000000001'); set('e_pass', 'pw-acc'); set('e_job', 'محاسب');
set('e_role', 'accountant'); set('e_salary', '5000'); set('e_email', ''); set('e_mobile', '');
c.addEmployee(); assert.strictEqual(c.myShop().employees.length, 2, 'accountant added');

// Second shop: owner ID duplicate rejected; employee ID duplicate across shops rejected
c.show('login'); // sign out
set('su_shop', 'محل ب'); set('su_owner', 'مالك ب'); set('su_mobile', '0500000003');
set('su_email', 'owner-b@example.sa'); set('su_user', '1000000000'); set('su_pass', 'pw-b');
set('su_vat', ''); set('su_plan', 'basic'); c.signup();
assert.strictEqual(c.S.shops.length, 1, 'duplicate owner ID across system rejected');
set('su_user', '1000000001'); c.signup();
assert.strictEqual(c.S.shops.length, 2, 'second shop created');
c.show('employees');
set('e_name', 'موظف ب'); set('e_user', '2000000000'); set('e_pass', 'pw-x'); set('e_job', '');
set('e_role', 'sales'); set('e_salary', '0'); set('e_email', ''); set('e_mobile', '');
c.addEmployee();
assert.strictEqual(c.myShop().employees.length, 0, 'employee ID duplicate in another shop rejected');

// Unified login by ID alone: cashier -> POS of shop A, accountant -> accounting
c.show('login');
set('li_id', '2000000000'); set('li_pass', 'pw-c'); c.signin();
assert.strictEqual(c.S.session.type, 'employee');
assert.strictEqual(c.myShop().shop.name, 'محل أ', 'system knows cashier shop from ID');
assert.strictEqual(c.myEmp().role, 'cashier');
assert.strictEqual(c.cur, 'pos', 'cashier lands on POS');
assert(e.who.textContent.includes('كاشير') && e.who.textContent.includes('محل أ'), 'badge shows role + shop');

c.show('login');
set('li_id', '2000000001'); set('li_pass', 'pw-acc'); c.signin();
assert.strictEqual(c.cur, 'accounting', 'accountant lands on accounting');

// Employee also by email / mobile; owner by ID / email / mobile
c.show('login'); set('li_id', 'cashier@example.sa'); set('li_pass', 'pw-c'); c.signin();
assert.strictEqual(c.myEmp().username, '2000000000', 'employee by email');
c.show('login'); set('li_id', '+966500000002'); set('li_pass', 'pw-c'); c.signin();
assert.strictEqual(c.myEmp().username, '2000000000', 'employee by +966 mobile');
c.show('login'); set('li_id', '1000000001'); set('li_pass', 'pw-b'); c.signin();
assert.strictEqual(c.S.session.type, 'owner'); assert.strictEqual(c.myShop().shop.name, 'محل ب', 'owner B by ID');
assert.strictEqual(c.cur, 'home');
c.show('login'); set('li_id', 'owner-a@example.sa'); set('li_pass', 'pw-a'); c.signin();
assert.strictEqual(c.myShop().shop.name, 'محل أ', 'owner A by email');

// Wrong password / unknown ID rejected, stays signed out
c.show('login'); set('li_id', '1000000000'); set('li_pass', 'wrong'); c.signin();
assert.strictEqual(c.S.session, null, 'wrong password rejected');
assert(c._alert.includes('غير صحيحة'), 'Arabic error message');

// Admin same screen -> subscriptions only
set('li_id', 'halshuhiyb@gmail.com'); set('li_pass', ''); c.signin();
assert(c.isAdmin()); assert.strictEqual(c.cur, 'adminSubs', 'admin lands on subscriptions');
c.show('customers'); assert(e.main.innerHTML.includes('لا صلاحية'), 'admin blocked from shop data');

// Admin ID: set locally only (dummy example), never in code or shop data
assert.strictEqual(c.adminId(), '', 'no admin ID before first setup');
c.show('adminSubs');
assert(e.main.innerHTML.includes('لم يُضبط بعد'), 'first-setup prompt shown');
set('adm_id', '3000000000'); c.saveAdminId();
assert.strictEqual(c.adminId(), '', 'invalid admin ID rejected');
set('adm_id', '1000000000'); c.saveAdminId();
assert.strictEqual(c.adminId(), '', 'admin ID clashing with shop owner rejected');
set('adm_id', '1000000009'); set('adm_pass', ''); set('adm_pass2', ''); c.saveAdminId();
assert.strictEqual(c.adminId(), '', 'admin ID without private password not saved');
set('adm_pass', 'admin-secret'); set('adm_pass2', 'different'); c.saveAdminId();
assert.strictEqual(c.adminId(), '', 'mismatched password confirmation rejected');
set('adm_pass2', 'admin-secret'); c.saveAdminId(); // dummy example ID + dummy password
assert.strictEqual(c.adminId(), '1000000009', 'admin ID set locally');
assert(storage['shop-erp-admin-pass'] && !storage['shop-erp-admin-pass'].includes('admin-secret'), 'admin password stored hashed only, separate local key');
assert(!storage['shop-erp-v2'].includes('admin-secret'), 'admin password not in shop data/export');
assert.strictEqual(storage['shop-erp-admin-id'], '1000000009', 'separate local key');
assert(!storage['shop-erp-v2'].includes('1000000009'), 'admin ID not in shop data/export');
assert(!html.includes('1000000009'), 'admin ID not in published code');
c.show('adminSubs');
assert(e.main.innerHTML.includes('ينتهي بـ 0009') && !e.main.innerHTML.includes('1000000009'), 'admin ID shown masked only');
// sign in by admin ID from the single screen; signup cannot reuse it
c.show('login'); set('li_id', '1000000009'); set('li_pass', 'wrong'); c.signin();
assert.strictEqual(c.S.session, null, 'admin ID with wrong private password rejected');
set('li_id', 'halshuhiyb@gmail.com'); set('li_pass', ''); c.signin();
assert.strictEqual(c.S.session, null, 'admin email alone rejected after password setup');
set('li_id', '1000000009'); set('li_pass', 'admin-secret'); c.signin();
assert(c.isAdmin() && c.cur === 'adminSubs', 'admin signs in by national ID + private password');
c.show('login');
set('su_shop', 'محل ج'); set('su_owner', 'مالك ج'); set('su_mobile', '0500000004');
set('su_email', 'owner-c@example.sa'); set('su_user', '1000000009'); set('su_pass', 'pw-c2');
set('su_vat', ''); set('su_plan', 'basic'); c.signup();
assert.strictEqual(c.S.shops.length, 2, 'shop cannot register admin ID');

// Session restore lands on own panel (cashier -> POS) after reload
c.show('login'); set('li_id', '2000000000'); set('li_pass', 'pw-c'); c.signin();
const again = run(storage);
assert.strictEqual(again.ctx.cur, 'pos', 'reload restores cashier to POS');
assert.strictEqual(again.ctx.myShop().shop.name, 'محل أ');

// English login screen
again.ctx.show('login'); again.ctx.setLang('en'); again.ctx.show('login');
assert(again.els.main.innerHTML.includes('One sign-in screen for everyone'), 'english single login');
assert(again.els.main.innerHTML.includes('National ID (username)'), 'english ID label');
assert.strictEqual(again.ctx.document.documentElement.dir, 'ltr');

console.log('LOGIN TEST PASS: single screen, ID username owner+employees, format/uniqueness, role+shop landing, bilingual');
