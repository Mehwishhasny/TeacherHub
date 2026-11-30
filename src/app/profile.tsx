import { useState } from 'react';
import { Text } from 'react-native';
import { Page, Card, Button, Field, S, C } from '../components/hub-ui';
import LogoutButton from '../components/logout-button';
import { useSession } from '../lib/session';
import { changeOwnPassword, accountError } from '../lib/schoolAccounts';

export default function ProfileScreen(){
  const {member}=useSession();
  const [editing,setEditing]=useState(false);
  const [current,setCurrent]=useState(''),[password,setPassword]=useState(''),[confirm,setConfirm]=useState('');
  const [visible,setVisible]=useState(false),[busy,setBusy]=useState(false);
  const [error,setError]=useState(''),[message,setMessage]=useState('');
  function clear(){setCurrent('');setPassword('');setConfirm('');setVisible(false);setError('');}
  async function save(){
    if(busy||!member)return;
    setError('');setMessage('');
    if(!current||password.length<12||password.length>128||!password.trim()||password!==confirm){setError('Enter your current password and matching new passwords of 12–128 characters.');return;}
    setBusy(true);
    try{await changeOwnPassword(member.uid,current,password);clear();setEditing(false);setMessage('Password updated. Use your new password the next time you sign in.');}
    catch(e){setError(accountError(e));}finally{setBusy(false);}
  }
  if(!member)return null;
  return <Page title="Staff profile" subtitle="Your school-authorised identity." back>
    <Card><Text style={S.h2}>{member.fullName}</Text><Text style={S.sub}>{member.position||member.role}</Text>
      {[['School',member.schoolName],['School code',member.schoolId],['Staff ID',member.employeeId],['Email',member.email],['Role',member.role],['Assigned class',member.assignedClass||'Not assigned'],['Subject',member.subject||'Not assigned']].map(([label,value])=><Text key={label} style={S.sub}>{label}: {value}</Text>)}
      <LogoutButton/>
    </Card>
    <Card><Text style={S.h2}>Account security</Text><Text style={S.sub}>Choose your own private password. Your school profile and saved materials will remain unchanged.</Text>
      {!!message&&<Text accessibilityRole="alert" style={{color:C.accent}}>{message}</Text>}
      {editing?<>
        <Field accessibilityLabel="Current password" placeholder="Current password" value={current} onChangeText={setCurrent} secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} editable={!busy}/>
        <Field accessibilityLabel="New password" placeholder="New password (12–128 characters)" value={password} onChangeText={setPassword} secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} maxLength={128} editable={!busy}/>
        <Field accessibilityLabel="Confirm new password" placeholder="Confirm new password" value={confirm} onChangeText={setConfirm} secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} maxLength={128} editable={!busy}/>
        <Button secondary title={visible?'Hide passwords':'Show passwords'} disabled={busy} onPress={()=>setVisible(v=>!v)}/>
        {!!error&&<Text accessibilityRole="alert" style={{color:C.danger}}>{error}</Text>}
        <Button title={busy?'Updating…':'Save new password'} disabled={busy} onPress={()=>void save()}/>
        <Button secondary title="Cancel" disabled={busy} onPress={()=>{clear();setEditing(false);}}/>
      </>:<Button title="Change password" onPress={()=>{clear();setMessage('');setEditing(true);}}/>}
    </Card>
    <Text style={S.sub}>School identity and permissions are managed by authorised staff. Your new teaching materials are stored locally for your account.</Text>
  </Page>;
}
