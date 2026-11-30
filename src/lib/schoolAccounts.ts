import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, initializeAuth, inMemoryPersistence, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, sendEmailVerification, sendPasswordResetEmail, EmailAuthProvider, reauthenticateWithCredential, updatePassword, type User } from 'firebase/auth';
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
  if(code==='auth/email-already-in-use')return 'An account already exists. Use your existing password or reset it from the sign-in page.';
  if(code==='auth/invalid-email')return 'Enter a valid email address.';
  if(code==='auth/weak-password')return 'Choose a stronger password that meets the account password policy.';
  if(code==='auth/requires-recent-login')return 'Sign in again before changing your password.';
  if(code==='auth/too-many-requests')return 'Too many attempts. Try again later.';
  if(code==='auth/invalid-credential'||code==='auth/wrong-password'||code==='auth/user-not-found')return 'Check your email and password.';
  if(code==='auth/network-request-failed')return 'Check your internet connection.';
  if(code)return 'Firebase could not complete this request. Check the account settings and try again.';
  return e instanceof Error?e.message:'Unable to complete request.';
}
export type SchoolSignupResult = { state:'verify' } | { state:'complete'; schoolId:string; active:boolean };
// Separate Auth instance prevents the main session from signing out a new user before provisioning.
export async function registerSchoolAccount(email:string,password:string,schoolName:string,mode:'start'|'continue'|'resend'):Promise<SchoolSignupResult>{
  if(!schoolName.trim()||schoolName.trim().length>120)throw new Error('Enter your school name (1–120 characters).');
  const a=registrationAuth();
  try {
    let user:User;
    if(mode==='start'){
      try{user=(await createUserWithEmailAndPassword(a,email.trim(),password)).user;}
      catch(e){if((e as {code?:string}).code!=='auth/email-already-in-use')throw e;user=(await signInWithEmailAndPassword(a,email.trim(),password)).user;}
    }else{user=(await signInWithEmailAndPassword(a,email.trim(),password)).user;}
    await user.reload();
    if(!user.emailVerified){
      if(mode!=='continue')await sendEmailVerification(user);
      return {state:'verify'};
    }
    const result=await request<{schoolId:string;active:boolean}>(user,{action:'registerSchool',schoolName:schoolName.trim()});
    return {state:'complete',...result};
  }finally{await signOut(a).catch(()=>{});}
}
export type TeacherDetails={fullName:string;email:string;employeeId:string;assignedClass:string;subject:string};
export async function createTeacher(details:TeacherDetails, initialPassword?:string){
  const user=auth.currentUser;if(!user)throw new Error('Sign in as school administrator first.');
  return request<{email:string;employeeId:string;password:string}>(user,{action:'createTeacher',...details,...(initialPassword===undefined?{}:{password:initialPassword})});
}
export async function resetAccountPassword(email:string){await sendPasswordResetEmail(auth,email.trim());}

// Verify the existing password and change only the currently signed-in account.
export async function changeOwnPassword(uid:string,currentPassword:string,newPassword:string){
  const user=auth.currentUser;
  if(!user || user.uid!==uid || !user.email)throw new Error('Sign in again to change your password.');
  if(!currentPassword || newPassword.length<12 || newPassword.length>128 || !newPassword.trim())throw new Error('Enter your current password and a new password of 12–128 characters.');
  if(currentPassword===newPassword)throw new Error('Choose a different new password.');
  await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email,currentPassword));
  if(auth.currentUser?.uid!==uid)throw new Error('Your session changed. Sign in again.');
  await updatePassword(user,newPassword);
}
