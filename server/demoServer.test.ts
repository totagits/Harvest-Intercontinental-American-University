import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createDemoServer } from './demoServer';
import { DEMO_HOST } from './demo';

test('isolated HIAU visitors, role handoffs, expiry and reset', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(),'hiau-demo-test-'));
  const origin = 'https://' + DEMO_HOST;
  const env = { ...process.env };
  t.after(() => {
    process.env = env;
    fs.rmSync(directory,{recursive:true,force:true});
  });
  Object.assign(process.env, {NODE_ENV:'production', APP_URL:origin, HIAU_DEMO_MODE:'isolated', DATA_DIR:directory});
  const marker = path.join(directory,'operations.sqlite');
  fs.writeFileSync(marker,'existing');
  assert.throws(() => createDemoServer(), /empty demo directory/);
  assert.equal(fs.readFileSync(marker,'utf8'),'existing');
  fs.unlinkSync(marker);
  process.env.SMTP_HOST = 'example.invalid';
  assert.throws(() => createDemoServer(), /credentials/);
  delete process.env.SMTP_HOST;
  let time = Date.now();
  const demo = createDemoServer(() => time, 2);
  const server = demo.app.listen(0,'127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  t.after(() => { server.close(); demo.close(); });
  type Session = {cookie:string, csrf:string};
  const visitor = ():Session => ({cookie:'',csrf:''});
  const a = visitor(), b = visitor();
  function call(s:Session, route:string, body?:object, expected=200, host=DEMO_HOST as string, source=origin):Promise<any> {
    return new Promise((resolve,reject) => {
      const req = http.request({hostname:'127.0.0.1',port:(server.address() as any).port,
        path:'/api/'+route, method:body?'POST':'GET',
        headers:{Host:host,Origin:source,Cookie:s.cookie,'X-CSRF-Token':s.csrf,'Content-Type':'application/json'}}, res => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try {
            assert.equal(res.statusCode,expected,route+' '+data.slice(0,180));
            const result = data.startsWith('{') ? JSON.parse(data) : {};
            if(route==='demo/enter' && expected===200){
              const cookie = res.headers['set-cookie']![0];
              assert.match(cookie,/^__Host-gu_session=.+HttpOnly; Secure; SameSite=Strict/);
              s.cookie=cookie.split(';')[0];
              s.csrf=result.csrf;
            }
            resolve(result);
          } catch(e) { reject(e); }
        });
      });
      req.on('error', reject);
      req.end(body ? JSON.stringify(body) : undefined);
    });
  }
  const enter = async (s:Session,role:string) => assert.equal((await call(s,'demo/enter',{role})).user.role,role);
  const state = (s:Session) => call(s,'workspaces/state');
  const act = async (action:string,data:object,expected=200) =>
    (await call(a,'workspaces/action',{action,data},expected)).result;
  assert.equal((await call(a,'demo/status')).sharedPilot,false);
  await call(a,'demo/status',undefined,404,'hiau-staging.totag.network');
  await call(a,'demo/enter',{role:'student'},403,DEMO_HOST,'https://other.invalid');
  await call(a,'demo/enter',{role:'unknown'},400);
  await call(a,'workspaces/state',undefined,401);
  await Promise.all([enter(a,'admissions_officer'),enter(b,'admissions_officer')]);
  await call(visitor(),'demo/enter',{role:'student'},503);
  const pending = (s:any) => s.applications.find((v:any)=>v.number==='DEMO-APP-002');
  const id=pending(await state(a)).id;
  assert.notEqual(id,pending(await state(b)).id);
  await call({...a,csrf:'wrong'},'workspaces/action',{action:'reviewApplication'},403);
  await act('reviewApplication',{id,status:'approved',note:'Demo review'});
  assert.equal(pending(await state(b)).status,'submitted');
  const old = {...a};
  await enter(a,'registrar');
  await call(old,'auth/me',undefined,401);
  const records = await state(a);
  assert.equal(pending(records).status,'approved');
  const jordan = await act('admit',{applicationId:id,studentNumber:'DEMO-STU-0002',termId:records.terms[0].id});
  await act('register',{studentId:jordan.id,sectionId:records.sections[0].id});
  await enter(a,'bursar');
  const invoice = await act('invoice',{studentId:jordan.id,termId:records.terms[0].id,dueDate:'2027-02-10'});
  assert.equal(invoice.amount_cents,22500);
  await act('invoice',{studentId:jordan.id,termId:records.terms[0].id,dueDate:'2027-02-10'},409);
  const payment=await act('payment',{invoiceId:records.invoices[0].id,amount:'50',method:'cash',receivedDate:'2027-01-20'});
  const review={id:payment.id,status:'reconciled',note:'Fictional receipt'};
  await act('reconcilePayment',review,403);
  await enter(a,'super_admin');
  await act('reconcilePayment',review);
  for(const route of ['applications','platform/test-email','platform/backups/restore','identity/invite','auth/login','auth/recover','localization/draft'])
    await call(a,route,{},403);
  await enter(a,'dean');
  assert.equal((await state(a)).permissions.faculty,true);
  await enter(a,'lecturer');
  const registration=records.registrations.find((r:any)=>r.course_code==='DEMO-110');
  const grade=await act('grade',{registrationId:registration.id,score:93,submit:true});
  await enter(a,'student');
  const student=await state(a);
  assert.equal(student.students.length,1);
  assert.equal(student.grades.length,1);
  assert.equal(student.ownStudent.balance_cents,25000);
  await call(a,'workspaces/transcript/'+jordan.id,undefined,403);
  await act('publishGrade',{id:grade.id},403);
  await enter(a,'registrar');
  await act('publishGrade',{id:grade.id});
  await enter(a,'student');
  assert.equal((await state(a)).grades.length,2);
  const add = await call(a,'student/add-drop',{
    termId:records.terms[0].id, addSectionIds:[student.sections.find((s:any)=>s.course_code==='DEMO-120').id],
    dropRegistrationIds:[],reason:'Fictional course addition for review'
  },201);
  await enter(a,'registrar');
  await call(a,'student/add-drop/'+add.id+'/review',{decision:'approved',note:'Fictional review'});
  const change=await call(a,'student/add-drop/'+add.id+'/commit',{confirmation:'CONFIRM_ADD_DROP'});
  assert.equal(change.addedUnbilledCents,22500);
  await enter(a,'dean');
  assert.equal((await state(a)).registrations.length,1);
  await call(a,'auth/logout',{});
  await call(a,'workspaces/state',undefined,401);
  await enter(a,'registrar');
  assert.equal(pending(await state(a)).status,'submitted');
  assert.equal((await state(a)).invoices[0].balance_cents,30000);
  time+=20*60000;
  await enter(a,'student');
  time+=11*60000;
  await call(b,'auth/me',undefined,401);
  await state(a);
  time+=15*60000;
  await call(a,'auth/me',undefined,401);
  assert.deepEqual(fs.readdirSync(directory),[]);
});
