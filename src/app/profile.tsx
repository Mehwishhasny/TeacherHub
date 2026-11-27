import { useState } from 'react';
import { Alert, Text } from 'react-native';
import { Page, Card, Button, S } from '../components/hub-ui';
import { useSession } from '../lib/session';
export default function ProfileScreen(){
  const { member, logout } = useSession();
  const [busy,setBusy] = useState(false);
  if(!member) return null;
  return <Page title="Staff profile" subtitle="Your school-authorised identity." back>
    <Card><Text style={S.h2}>{member.fullName}</Text><Text style={S.sub}>{member.position || member.role}</Text>
      {[['School',member.schoolName],['School code',member.schoolId],['Staff ID',member.employeeId],['Email',member.email],['Role',member.role],['Assigned class',member.assignedClass || 'Not assigned'],['Subject',member.subject || 'Not assigned']].map(([label,value])=><Text key={label} style={S.sub}>{label}: {value}</Text>)}
      <Button secondary disabled={busy} title={busy?'Signing out…':'Sign out'} onPress={async()=>{setBusy(true);try{await logout()}catch{Alert.alert('Unable to sign out')}finally{setBusy(false)}}}/>
    </Card><Text style={S.sub}>School identity and permissions are managed by authorised staff. Your new teaching materials are stored locally for your account.</Text>
  </Page>;
}
