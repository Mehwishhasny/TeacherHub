import { getApps, initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { randomBytes } from 'node:crypto';

const SUBJECTS = ['English','Mathematics','Science','General Knowledge','Islamic Studies','Art & Crafts','Entertainment','All Subjects'];
const MAX_TEACHERS = 100; // initial demo limit per school
class ApiError extends Error { constructor(status, message){super(message);this.status=status;} }
function check(condition, message, status=400){if(!condition)throw new ApiError(status,message);}
function text(value, label, max=100){check(typeof value==='string', `${label} is required.`);const v=value.trim();check(v.length>0&&v.length<=max,`${label} must contain 1–${max} characters.`);return v;}
function email(value){const v=text(value,'Email',254).toLowerCase();check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),'Enter a valid email.');return v;}
function classId(value){const v=text(value,'Class',40);check(/^[A-Za-z0-9][A-Za-z0-9 _-]{0,39}$/.test(v)&&!Object.prototype.hasOwnProperty.call(Object.prototype,v),'Invalid class ID.');return v;}
function employeeId(value){const v=text(value,'Teacher ID',40).toUpperCase();check(/^[A-Z0-9][A-Z0-9_-]{0,39}$/.test(v),'Teacher ID must use letters, numbers, hyphens or underscores.');return v;}
function firebase(){
  const name='teacherhub-server';
  let app=getApps().find(a=>a.name===name);
  if(!app){const raw=process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT; if(!raw)throw new ApiError(503,'School account service is not configured. Contact TeacherHub support.'); const service=JSON.parse(raw); app=initializeApp({credential:cert(service),projectId:service.project_id},name);}
  return {auth:getAuth(app),db:getFirestore(app)};
}
async function registerSchool(db, auth, token, body){
  // Trust verified Firebase identity, not the email supplied by the client.
  const user=await auth.getUser(token.uid);
  check(token.email_verified===true && user.emailVerified && !user.disabled && user.email,'Verify your email first.',403);
  const name=text(body.schoolName,'School name',120), fullName=text(body.fullName,'Administrator name');
  const country=text(body.country,'Country',80), city=text(body.city,'City',80), curriculum=text(body.curriculum,'Curriculum',100), academicYear=text(body.academicYear,'Academic year',9);
  check(/^\d{4}-\d{4}$/.test(academicYear)&&Number(academicYear.slice(5))===Number(academicYear.slice(0,4))+1,'Use an academic year such as 2026-2027.');
  const profileRef=db.collection('profiles').doc(token.uid);
  // Random school ID avoids a shared counter and collisions with existing school IDs.
  const schoolId='SCH-'+randomBytes(8).toString('hex').toUpperCase();
  return db.runTransaction(async tx=>{
    const existing=await tx.get(profileRef);
    if(existing.exists){const p=existing.data();check(p.role==='admin' && p.schoolId && p.active===true,'This account already belongs to a school. Sign in normally.',409);const old=await tx.get(db.collection('schools').doc(p.schoolId));check(old.exists,'Existing school record needs support.',409);return {schoolId:p.schoolId,active:old.data().active===true};}
    const schoolRef=db.collection('schools').doc(schoolId);
    tx.create(schoolRef,{name,code:schoolId,country,city,curriculum,academicYear,active:false,registrationStatus:'pending',registeredBy:token.uid,contactEmail:user.email,createdAt:FieldValue.serverTimestamp()});
    tx.create(profileRef,{fullName,email:user.email,schoolId,employeeId:'ADM001',role:'admin',position:'School Administrator',active:true,assignedClass:'',subject:'All Subjects'});
    return {schoolId,active:false};
  });
}
async function createTeacher(db, auth, token, body){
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
  const password='Th!'+randomBytes(18).toString('base64url')+'9a';
  let teacher;
  try { teacher=await auth.createUser({email:address,password,displayName:name,emailVerified:false}); }
  catch(e){if(e.code==='auth/email-already-exists')throw new ApiError(409,'This email already has an account. Use a different email or contact support.');if(e.code==='auth/invalid-email')throw new ApiError(400,'Enter a valid teacher email.');throw e;}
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
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json');
  res.setHeader('X-Content-Type-Options','nosniff');
  // Same-origin web requests and native clients only. No wildcard CORS.
  if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'POST required.'});}
  try {
    const header=req.headers.authorization||'';
    check(typeof header==='string'&&header.startsWith('Bearer ')&&header.length<10000,'Sign in first.',401);
    let body=req.body;if(typeof body==='string'){check(body.length<=8192,'Request too large.',413);try{body=JSON.parse(body);}catch{throw new ApiError(400,'Invalid request.');}}
    check(body&&typeof body==='object'&&!Array.isArray(body)&&JSON.stringify(body).length<=8192,'Invalid request.');
    const {auth,db}=firebase();
    let token;try{token=await auth.verifyIdToken(header.slice(7),true);}catch{throw new ApiError(401,'Your session has expired. Sign in again.');}
    let result;
    if(body.action==='registerSchool') result=await registerSchool(db,auth,token,body);
    else if(body.action==='createTeacher') result=await createTeacher(db,auth,token,body);
    else throw new ApiError(400,'Unsupported action.');
    return res.status(200).json(result);
  }catch(e){
    // Never log request bodies, tokens, service credentials or passwords.
    if(e instanceof ApiError)return res.status(e.status).json({error:e.message});
    console.error('TeacherHub account operation failed',typeof e?.code==='string'?e.code:'internal');
    return res.status(500).json({error:'Account operation could not be completed. Check the staff directory or contact support before retrying.'});
  }
}
