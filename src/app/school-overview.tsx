import { Text,View } from 'react-native';
import { router } from 'expo-router';
import { Page,Card,Button,S,C } from '../components/hub-ui';
import { useSession } from '../lib/session';
import { useSchoolStaff } from '../lib/staff';
export default function SchoolOverview(){
  const {member}=useSession();
  const {staff,error,retry}=useSchoolStaff(member);
  if(member?.role!=='admin')return <Page title="Access restricted" back><Text style={S.sub}>School administration access is required.</Text></Page>;
  const teachers=staff?.filter(s=>s.active&&s.role==='teacher')||[];
  const groups=Array.from(new Set(teachers.map(t=>t.assignedClass.trim()).filter(Boolean))).sort();
  return <Page title="School overview" subtitle={member.schoolName}>
    <Card><Text style={S.eyebrow}>SCHOOL DETAILS</Text><Text style={S.h2}>{member.schoolName}</Text><Text style={S.sub}>School code: {member.schoolId}</Text><Text style={S.sub}>Academic year: {member.academicYear||'Not configured'}</Text><Text style={S.sub}>Country: {member.country||'Not configured'}</Text></Card>
    <Text style={S.h2}>Class assignments</Text><Text style={S.sub}>Based on active teacher profiles in your school, not a separate class register.</Text>
    {error?<Card><Text style={{color:C.danger}}>{error}</Text><Button secondary title="Retry" onPress={retry}/></Card>:!staff?<Text style={S.sub}>Loading assignments…</Text>:<>{!groups.length&&<Card><Text style={S.sub}>No class assignments have been entered yet.</Text></Card>}{groups.map(g=><Card key={g}><Text style={S.h3}>{g}</Text>{teachers.filter(t=>t.assignedClass.trim()===g).map(t=><View key={t.uid} style={{gap:3}}><Text style={S.label}>{t.fullName||'Unnamed teacher'}</Text><Text style={S.sub}>{t.employeeId} · {t.subject||'No subject assigned'}</Text></View>)}</Card>)}<Card><Text style={S.h3}>Unassigned teachers</Text><Text style={S.sub}>{teachers.filter(t=>!t.assignedClass.trim()).length} active teachers</Text></Card></>}
    <Button title="Open staff directory" onPress={()=>router.push('/staff' as never)}/><Text style={S.sub}>For now, change assignments in the teacher's Firestore profile. No staff or student information is fabricated.</Text>
  </Page>;
}
