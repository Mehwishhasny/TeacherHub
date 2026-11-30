import { randomBytes } from 'node:crypto';

const SUBJECTS = ['English','Mathematics','Science','General Knowledge','Islamic Studies','Art & Crafts','Entertainment','All Subjects'];
const MAX_TEACHERS = 100; // initial demo limit per school
class ApiError extends Error { constructor(status, message){super(message);this.status=status;} }
function check(condition, message, status=400){if(!condition)throw new ApiError(status,message);}
function text(value, label, max=100){check(typeof value==='string', `${label} is required.`);const v=value.trim();check(v.length>0&&v.length<=max,`${label} must contain 1–${max} characters.`);return v;}
function email(value){const v=text(value,'Email',254).toLowerCase();check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),'Enter a valid email.');return v;}
function classId(value){const v=text(value,'Class',40);check(/^[A-Za-z0-9][A-Za-z0-9 _-]{0,39}$/.test(v)&&!Object.prototype.hasOwnProperty.call(Object.prototype,v),'Invalid class ID.');return v;}
function employeeId(value){const v=text(value,'Teacher ID',40).toUpperCase();check(/^[A-Z0-9][A-Z0-9_-]{0,39}$/.test(v),'Teacher ID must use letters, numbers, hyphens or underscores.');return v;}
async function firebase(){
  const raw=process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT;
  if(!raw)throw new ApiError(503,'School account service is not configured. Contact TeacherHub support.');
  let service;
  try { service=JSON.parse(raw); } catch { console.error('TeacherHub configuration: invalid service account JSON'); throw new ApiError(503,'School account service configuration is invalid.'); }
  check(service && typeof service.project_id==='string' && typeof service.client_email==='string' && typeof service.private_key==='string','School account service configuration is invalid.',503);
  let appSdk, authSdk, storeSdk;
  try {
    [appSdk,authSdk,storeSdk]=await Promise.all([import('firebase-admin/app'),import('firebase-admin/auth'),import('firebase-admin/firestore')]);
  } catch(e) { console.error('TeacherHub SDK loading failed',e?.code||e?.name||'unknown'); throw new ApiError(503,'School account server dependency failed to load. Contact TeacherHub support.'); }
  const name='teacherhub-server';
  let app=appSdk.getApps().find(a=>a.name===name);
  try { if(!app) app=appSdk.initializeApp({credential:appSdk.cert(service),projectId:service.project_id},name); }
  catch(e){console.error('TeacherHub Firebase initialization failed',e?.code||e?.name||'unknown');throw new ApiError(503,'School account service configuration is invalid.');}
  return {auth:authSdk.getAuth(app),db:storeSdk.getFirestore(app),FieldValue:storeSdk.FieldValue};
}
async function registerSchool(db, auth, token, body, FieldValue){
  // Trust verified Firebase identity, not the email supplied by the client.
  const user=await auth.getUser(token.uid);
  check(token.email_verified===true && user.emailVerified && !user.disabled && user.email,'Verify your email first.',403);
  // School name is required. Other school details are optional.
  const optional=(v,label,max,fallback)=>v===undefined||v===''?fallback:text(v,label,max);
  const name=text(body.schoolName,'School name',120);
  const fullName=optional(body.fullName,'Administrator name',100,'School Administrator');
  const country=optional(body.country,'Country',80,''), city=optional(body.city,'City',80,''), curriculum=optional(body.curriculum,'Curriculum',100,'');
  const now=new Date(); const year=now.getUTCFullYear()-(now.getUTCMonth()<7?1:0);
  const academicYear=optional(body.academicYear,'Academic year',9,`${year}-${year+1}`);
  check(/^\d{4}-\d{4}$/.test(academicYear)&&Number(academicYear.slice(5))===Number(academicYear.slice(0,4))+1,'Use an academic year such as 2026-2027.');
  const profileRef=db.collection('profiles').doc(token.uid);
  // Random school ID avoids a shared counter and collisions with existing school IDs.
  const schoolId='SCH-'+randomBytes(8).toString('hex').toUpperCase();
  return db.runTransaction(async tx=>{
    const existing=await tx.get(profileRef);
    if(existing.exists){const p=existing.data();check(p.role==='admin' && p.schoolId && p.active===true,'This account already belongs to a school. Sign in normally.',409);const old=await tx.get(db.collection('schools').doc(p.schoolId));check(old.exists,'Existing school record needs support.',409);return {schoolId:p.schoolId,active:old.data().active===true};}
    const schoolRef=db.collection('schools').doc(schoolId);
    tx.create(schoolRef,{name,code:schoolId,country,city,curriculum,academicYear,active:true,registrationStatus:'approved',registeredBy:token.uid,contactEmail:user.email,createdAt:FieldValue.serverTimestamp()});
    tx.create(profileRef,{fullName,email:user.email,schoolId,employeeId:'ADM001',role:'admin',position:'School Administrator',active:true,assignedClass:'',subject:'All Subjects'});
    return {schoolId,active:true};
  });
}
async function createTeacher(db, auth, token, body, FieldValue){
  const name=text(body.fullName,'Teacher name'), address=email(body.email), id=employeeId(body.employeeId), assignedClass=classId(body.assignedClass), subject=text(body.subject,'Subject',40);
  check(SUBJECTS.includes(subject),'Choose a supported subject.');
  const adminRef=db.collection('profiles').doc(token.uid);
  const caller=await adminRef.get();const admin=caller.data();
  check(admin?.active===true&&admin.role==='admin'&&typeof admin.schoolId==='string','Only an active school administrator can create teachers.',403);
  const schoolId=admin.schoolId; // NEVER accept schoolId or role from the request body.
  const schoolRef=db.collection('schools').doc(schoolId);
  check((await schoolRef.get()).data()?.active===true,'This school is not active.',403);
  const classRef=schoolRef.collection('classes').doc(assignedClass);
  check((await classRef.get()).exists,'Register this class first.');
  const staffQuery=db.collection('profiles').where('schoolId','==',schoolId);
  const idRef=schoolRef.collection('staffIds').doc(id);
  const initial=await staffQuery.get();
  check(initial.docs.filter(d=>d.data().role==='teacher').length<MAX_TEACHERS,'Teacher limit reached.',409);
  check(!initial.docs.some(d=>String(d.data().employeeId||'').toUpperCase()===id),'This teacher ID already exists.',409);
  const password=body.password===undefined?'Th!'+randomBytes(18).toString('base64url')+'9a':body.password;
  check(typeof password==='string' && password.length>=12 && password.length<=128 && password.trim().length>0,'Choose a password of 12–128 characters.');
  let teacher;
  try { teacher=await auth.createUser({email:address,password,displayName:name,emailVerified:false}); }
  catch(e){if(e.code==='auth/email-already-exists')throw new ApiError(409,'This email already has an account. Use a different email or contact support.');if(e.code==='auth/invalid-email')throw new ApiError(400,'Enter a valid teacher email.');if(e.code==='auth/invalid-password'||e.code==='auth/weak-password'||e.code==='auth/password-does-not-meet-requirements')throw new ApiError(400,'Choose a stronger initial password.');throw e;}
  const teacherRef=db.collection('profiles').doc(teacher.uid);
  try {
    await db.runTransaction(async tx=>{
      // Recheck authorization and uniqueness inside the transaction. The school
      // document is also written to serialize concurrent account provisioning.
      const [callerNow,school,cls,reservation,staff]=await Promise.all([tx.get(adminRef),tx.get(schoolRef),tx.get(classRef),tx.get(idRef),tx.get(staffQuery)]);
      const p=callerNow.data();check(p?.active===true&&p.role==='admin'&&p.schoolId===schoolId&&school.data()?.active===true,'School admin access was revoked.',403);
      check(cls.exists,'Class no longer exists.');check(!reservation.exists&&!staff.docs.some(d=>String(d.data().employeeId||'').toUpperCase()===id),'This teacher ID already exists.',409);
      check(staff.docs.filter(d=>d.data().role==='teacher').length<MAX_TEACHERS,'Teacher limit reached.',409);
      tx.create(teacherRef,{fullName:name,email:address,schoolId,employeeId:id,role:'teacher',position:subject==='All Subjects'?'Homeroom Teacher':`${subject} Teacher`,assignedClass,subject,active:true});
      tx.create(idRef,{uid:teacher.uid});
      tx.update(schoolRef,{staffProvisionedAt:FieldValue.serverTimestamp()});
    });
  } catch(e){
    // A failed transaction must not leave an untracked login. If outcome is
    // uncertain, preserve it and let the owner reconcile rather than delete blindly.
    try { if(!(await teacherRef.get()).exists)await auth.deleteUser(teacher.uid); } catch { /* owner can reconcile an orphan in Firebase */ }
    throw e;
  }
  return {email:address,employeeId:id,password};
}
function reply(status, data, extra={}) {
  return Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra}});
}
export default {
  async fetch(req) {
    if(req.method!=='POST')return reply(405,{error:'POST required.'},{Allow:'POST'});
    try {
      const header=req.headers.get('authorization')||'';
      check(header.startsWith('Bearer ')&&header.length>7&&header.length<10000,'Sign in first.',401);
      const reader=req.body?.getReader();
      check(reader,'Invalid request.');
      const chunks=[]; let size=0;
      while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>8192){await reader.cancel().catch(()=>{});throw new ApiError(413,'Request too large.');}chunks.push(Buffer.from(value));}
      let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new ApiError(400,'Invalid request.');}
      check(body&&typeof body==='object'&&!Array.isArray(body),'Invalid request.');
      check(['registerSchool','createTeacher'].includes(body.action),'Unsupported action.');
      const {auth,db,FieldValue}=await firebase();
      let token;try{token=await auth.verifyIdToken(header.slice(7),true);}catch{throw new ApiError(401,'Your session has expired. Sign in again.');}
      const result=body.action==='registerSchool'?await registerSchool(db,auth,token,body,FieldValue):await createTeacher(db,auth,token,body,FieldValue);
      return reply(200,result);
    }catch(e){
      if(e instanceof ApiError)return reply(e.status,{error:e.message});
      console.error('TeacherHub account operation failed',typeof e?.code==='string'?e.code:'internal');
      return reply(500,{error:'Account operation could not be completed. Check the staff directory or contact support before retrying.'});
    }
  }
};
