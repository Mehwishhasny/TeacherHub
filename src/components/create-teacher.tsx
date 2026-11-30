import { useState,useEffect } from 'react';
import { Text } from 'react-native';
import { Card, Field, Chips, Button, S, C } from './hub-ui';
import { getClasses,type Scope } from '../lib/academics';
import { subjects } from '../data/catalog';
import { createTeacher, accountError, type TeacherDetails } from '../lib/schoolAccounts';

export default function CreateTeacher({scope,onCreated,onClose}:{scope:Scope;onCreated:()=>void;onClose:()=>void}){
  const [details,setDetails]=useState<TeacherDetails>({fullName:'',email:'',employeeId:'',assignedClass:'',subject:'English'});
  const [classes,setClasses]=useState<string[]|null>(null),[loadError,setLoadError]=useState(''),[retry,setRetry]=useState(0);
  const [passwordMode,setPasswordMode]=useState('Choose password');
  const [password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[visible,setVisible]=useState(false);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const [result,setResult]=useState<{email:string;employeeId:string;password:string}|null>(null);
  const {uid,schoolId,role,assignedClass}=scope;
  useEffect(()=>{let alive=true;setClasses(null);setLoadError('');getClasses({uid,schoolId,role,assignedClass}).then(rows=>{if(alive){setClasses(rows.map(r=>r.id));setDetails(d=>({...d,assignedClass:rows.some(r=>r.id===d.assignedClass)?d.assignedClass:rows[0]?.id||''}));}}).catch(()=>{if(alive)setLoadError('Could not load classes. Check your connection.');});return()=>{alive=false;};},[uid,schoolId,role,assignedClass,retry]);
  async function submit(){if(busy)return;setError('');if(!details.fullName.trim()||!details.email.trim()||!details.employeeId.trim()||!classes?.includes(details.assignedClass)){setError('Complete teacher details and select a registered class.');return;}
    if(passwordMode==='Choose password'&&(password.length<12||password.length>128||!password.trim()||password!==confirm)){setError('Enter matching passwords of 12–128 characters.');return;}
    setBusy(true);try{const r=await createTeacher(details,passwordMode==='Choose password'?password:undefined);setPassword('');setConfirm('');setVisible(false);setResult(r);onCreated();}catch(e){setError(accountError(e));}finally{setBusy(false);}}
  if(result)return <Card><Text style={S.eyebrow}>ACCOUNT CREATED</Text><Text style={S.h2}>Teacher login is ready</Text><Text selectable style={S.label}>Email: {result.email}</Text><Text selectable style={S.label}>Teacher ID: {result.employeeId}</Text><Text style={S.label}>Initial password (shown here once)</Text><Text selectable style={[S.h2,{color:C.accent}]}>{result.password}</Text><Text style={S.sub}>Share these details privately with the teacher. They can change their password in Staff profile after signing in, or use Forgot password with their real email. Passwords are not stored in Firestore. Keep this screen private.</Text><Button title="Done — hide password" onPress={()=>{setResult(null);onClose();}}/></Card>;
  return <Card><Text style={S.eyebrow}>SCHOOL ADMINISTRATOR</Text><Text style={S.h2}>Create teacher account</Text><Text style={S.sub}>An individual login and school profile will be created together. Choose an initial password or generate a strong one automatically.</Text>
    <Field placeholder="Teacher full name" value={details.fullName} onChangeText={v=>setDetails(d=>({...d,fullName:v}))} maxLength={100} editable={!busy}/>
    <Field placeholder="Teacher email" value={details.email} onChangeText={v=>setDetails(d=>({...d,email:v}))} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} maxLength={254} editable={!busy}/>
    <Field placeholder="Teacher ID e.g. TCH003" value={details.employeeId} onChangeText={v=>setDetails(d=>({...d,employeeId:v}))} autoCapitalize="characters" maxLength={40} editable={!busy}/>
    <Text style={S.label}>Assigned class</Text>
    {loadError?<><Text style={{color:C.danger}}>{loadError}</Text><Button secondary title="Retry classes" disabled={busy} onPress={()=>setRetry(v=>v+1)}/></>:!classes?<Text style={S.sub}>Loading registered classes…</Text>:classes.length===0?<Text style={S.sub}>Register a class in Classes & students first.</Text>:<Chips items={classes} value={details.assignedClass} onChange={v=>{if(!busy)setDetails(d=>({...d,assignedClass:v}));}}/>}
    <Text style={S.label}>Teaching subject</Text><Chips items={[...subjects,'All Subjects']} value={details.subject} onChange={v=>{if(!busy)setDetails(d=>({...d,subject:v}));}}/>
    <Text style={S.sub}>{details.subject==='All Subjects'?'Homeroom Teacher · all subjects':`${details.subject} Teacher · assigned subject only`}</Text>
    <Text style={S.label}>Initial password</Text>
    <Chips items={['Choose password','Generate automatically']} value={passwordMode} onChange={v=>{if(!busy){setPasswordMode(v);setPassword('');setConfirm('');setVisible(false);setError('');}}}/>
    {passwordMode==='Choose password'?<>
      <Field accessibilityLabel="Teacher initial password" placeholder="Create password (12–128 characters)" value={password} onChangeText={setPassword} secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} maxLength={128} editable={!busy}/>
      <Field accessibilityLabel="Confirm teacher password" placeholder="Confirm password" value={confirm} onChangeText={setConfirm} secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} maxLength={128} editable={!busy}/>
      <Button secondary title={visible?'Hide passwords':'Show passwords'} disabled={busy} onPress={()=>setVisible(v=>!v)}/>
      <Text style={S.sub}>Share the initial password privately. The teacher can choose a new password after signing in.</Text>
    </>:<Text style={S.sub}>A strong random password will be shown once after account creation.</Text>}
    {!!error&&<Text accessibilityRole="alert" style={{color:C.danger}}>{error}</Text>}
    <Button title={busy?'Creating account…':'Create teacher account'} disabled={busy||!classes?.length} onPress={()=>void submit()}/><Button secondary title="Cancel" disabled={busy} onPress={onClose}/>
  </Card>;
}
