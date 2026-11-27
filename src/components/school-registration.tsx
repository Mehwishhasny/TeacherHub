import { useState } from 'react';
import { Text } from 'react-native';
import { Card, Field, Button, S, C } from './hub-ui';
import { sendSchoolVerification, submitSchool, accountError, type SchoolDetails } from '../lib/schoolAccounts';

export default function SchoolRegistration({onBack}:{onBack:()=>void}){
  const [details,setDetails]=useState<SchoolDetails>({schoolName:'',fullName:'',country:'',city:'',curriculum:'',academicYear:'2026-2027'});
  const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[confirm,setConfirm]=useState('');
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
  const [result,setResult]=useState<{schoolId:string;active:boolean}|null>(null);
  const fields:[keyof SchoolDetails,string,number][]=[['schoolName','School name',120],['fullName','Administrator full name',100],['country','Country',80],['city','City',80],['curriculum','Curriculum',100],['academicYear','Academic year (YYYY-YYYY)',9]];
  async function act(mode:'send'|'resend'|'submit'){
    if(busy)return;setError('');setMessage('');
    if(!email.trim()||password.length<12||password.length>128||password!==confirm){setError('Enter your school email and matching password of 12–128 characters.');return;}
    if(mode==='submit'&&Object.values(details).some(v=>!v.trim())){setError('Complete all school details.');return;}
    setBusy(true);try{
      if(mode==='submit'){setResult(await submitSchool(email,password,details));setPassword('');setConfirm('');}
      else{await sendSchoolVerification(email,password,mode==='resend');setMessage('Check your email (including spam) and open the verification link. Then return here and submit the verified registration.');}
    }catch(e){setError(accountError(e));}finally{setBusy(false);}
  }
  if(result)return <Card><Text style={S.eyebrow}>SCHOOL REGISTRATION</Text><Text style={S.h2}>{result.active?'School already active':'Registration received'}</Text><Text style={[S.h2,{color:C.accent}]}>{result.schoolId}</Text><Text style={S.sub}>{result.active?'Use your existing email and password to sign in.':'Your school is pending approval. Keep this school code and contact TeacherHub support. Sign in after the owner approves your school.'}</Text><Button title="Return to sign in" onPress={onBack}/></Card>;
  return <Card><Text style={S.eyebrow}>NEW SCHOOL</Text><Text style={S.h2}>Register your school</Text><Text style={S.sub}>School administrators only. Registration requires email verification and owner approval. Teachers receive access from their own administrator.</Text>
    {fields.map(([key,label,max])=><Field key={key} accessibilityLabel={label} placeholder={label} value={details[key]} onChangeText={v=>setDetails(d=>({...d,[key]:v}))} maxLength={max} editable={!busy}/>)}
    <Field accessibilityLabel="Official school email" placeholder="Official school email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" editable={!busy}/>
    <Field accessibilityLabel="Password" placeholder="Password (12+ characters)" value={password} onChangeText={setPassword} secureTextEntry maxLength={128} editable={!busy}/>
    <Field accessibilityLabel="Confirm password" placeholder="Confirm password" value={confirm} onChangeText={setConfirm} secureTextEntry maxLength={128} editable={!busy}/>
    {!!error&&<Text accessibilityRole="alert" style={{color:C.danger}}>{error}</Text>}{!!message&&<Text style={S.sub}>{message}</Text>}
    <Button title={busy?'Please wait…':'1. Create account & verify email'} disabled={busy} onPress={()=>void act('send')}/>
    <Button secondary title="Resend verification" disabled={busy} onPress={()=>void act('resend')}/>
    <Button title="2. Submit verified registration" disabled={busy} onPress={()=>void act('submit')}/>
    <Text style={S.sub}>If you already created your registration account, enter your original email and password and use step 2 after verifying. No need to create another account.</Text>
    <Button secondary title="Back to sign in" disabled={busy} onPress={onBack}/>
  </Card>;
}
