import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, initializeAuth, inMemoryPersistence, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, sendEmailVerification, sendPasswordResetEmail, type User } from 'firebase/auth';
import { Platform } from 'react-native';
import { auth } from './firebase';

// Browser deployment is same-origin. Native builds contact the live Vercel API.
const endpoint = Platform.OS === 'web' ? '/api/school-accounts' : 'https://teacherhub-lovat.vercel.app/api/school-accounts';
const secondaryName = 'teacherhub-registration';
function registrationAuth(){
  const app = getApps().find(a=>a.name===secondaryName) ?? initializeApp(getApp().options, secondaryName);
  try{return initializeAuth(app,{persistence:inMemoryPersistence});}
  catch(e){if((e as {code?:string}).code==='auth/already-initialized')return getAuth(app);throw e;}
}
async function request<T>(user:User,body:Record<string,string>):Promise<T>{
  const token=await user.getIdToken(true);
  const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify(body)});
  let data;try{data=await response.json();}catch{throw new Error('School account service is unavailable. Use the deployed TeacherHub website.');}
  if(!response.ok)throw new Error(typeof data?.error==='string'?data.error:'Unable to complete account request.');
  return data as T;
}
export function accountError(e:unknown){
  const code=(e as {code?:string})?.code;
  if(code==='auth/email-already-in-use')return 'An account already exists. Use Submit verified registration, or Resend verification.';
  if(code==='auth/invalid-email')return 'Enter a valid email address.';
  if(code==='auth/too-many-requests')return 'Too many attempts. Try again later.';
  if(code==='auth/invalid-credential'||code==='auth/wrong-password'||code==='auth/user-not-found')return 'Check your email and password.';
  if(code==='auth/network-request-failed')return 'Check your internet connection.';
  if(code)return 'Firebase could not complete this request. Check the account settings and try again.';
  return e instanceof Error?e.message:'Unable to complete request.';
}
export async function sendSchoolVerification(email:string,password:string,resend=false){
  const a=registrationAuth();
  try { const credential=resend?await signInWithEmailAndPassword(a,email.trim(),password):await createUserWithEmailAndPassword(a,email.trim(),password);
    if(!credential.user.emailVerified)await sendEmailVerification(credential.user);
  }finally{await signOut(a).catch(()=>{});}
}
export type SchoolDetails={schoolName:string;fullName:string;country:string;city:string;curriculum:string;academicYear:string};
export async function submitSchool(email:string,password:string,details:SchoolDetails){
  const a=registrationAuth();try{
    const {user}=await signInWithEmailAndPassword(a,email.trim(),password);
    await user.reload();if(!user.emailVerified)throw new Error('Open the verification email and confirm your address first.');
    return await request<{schoolId:string;active:boolean}>(user,{action:'registerSchool',...details});
  }finally{await signOut(a).catch(()=>{});}
}
export type TeacherDetails={fullName:string;email:string;employeeId:string;assignedClass:string;subject:string};
export async function createTeacher(details:TeacherDetails){
  const user=auth.currentUser;if(!user)throw new Error('Sign in as school administrator first.');
  return request<{email:string;employeeId:string;password:string}>(user,{action:'createTeacher',...details});
}
export async function resetAccountPassword(email:string){await sendPasswordResetEmail(auth,email.trim());}
