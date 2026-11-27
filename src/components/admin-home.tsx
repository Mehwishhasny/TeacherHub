import { Text,View } from 'react-native';
import { router } from 'expo-router';
import { Page,Card,Button,Tile,PhotoHero,S,C } from './hub-ui';
import { useSession } from '../lib/session';
import LogoutButton from './logout-button';
import { useSchoolStaff } from '../lib/staff';
import { useStudentTotal } from '../lib/studentTotal';
export default function AdminHome(){
  const {member}=useSession();
  const {staff,error}=useSchoolStaff(member);
  const studentTotal=useStudentTotal(member);
  if(member?.role!=='admin')return null;
  const active=staff?.filter(s=>s.active), classes=staff?new Set(staff.filter(s=>s.active&&s.role==='teacher'&&s.assignedClass.trim()).map(s=>s.assignedClass.trim())).size:undefined;
  const stats=[['Staff accounts',staff?.length],['Active teachers',active?.filter(s=>s.role==='teacher').length],['Active staff',active?.length],['Assigned classes',classes],['Total students',studentTotal]] as const;
  return <Page title="School administration" subtitle={member.schoolName} headerAction={<LogoutButton/>}>
    <PhotoHero art="staff" variant="admin"><Text style={{color:C.gold,fontSize:11,fontWeight:'800',letterSpacing:2}}>SCHOOL ADMINISTRATOR</Text><Text style={{color:'#fff',fontSize:27,fontWeight:'800'}}>Welcome, {member.fullName.trim().split(/\s+/)[0]||'Administrator'}</Text><Text style={{color:'#F3F7FC',lineHeight:22}}>Oversee staff, teaching assignments and your school workspace.</Text><Button secondary title="Open staff directory" onPress={()=>router.push('/staff' as never)}/></PhotoHero>
    <Text style={S.h2}>School at a glance</Text><View style={S.grid}>{stats.map(([label,count])=><Card key={label} style={{flexBasis:'47%',flexGrow:1,borderTopWidth:3,borderTopColor:C.accent}}><Text style={{color:C.ink,fontSize:30,fontWeight:'800'}}>{count??'—'}</Text><Text style={S.sub}>{label}</Text></Card>)}</View>
    {error&&<Card><Text style={{color:C.danger}}>Staff counts unavailable. Check Firestore access in Staff.</Text></Card>}
    <Text style={S.h2}>Administration</Text><View style={S.grid}>
      <Tile mark="123" title="Classes & students" detail="Register classes and manage student rosters" onPress={()=>router.push('/students' as never)}/>
      <Tile mark="▦" title="School timetable" detail="Create weekly lesson schedules" onPress={()=>router.push('/timetable' as never)}/>
      <Tile mark="✓" title="Student attendance" detail="View daily class registers" onPress={()=>router.push('/attendance' as never)}/>
      <Tile mark="♧" title="Staff directory" detail="Teacher IDs, roles and account status" onPress={()=>router.push('/staff' as never)}/>
      <Tile mark="▣" title="Class assignments" detail="Review teachers assigned to each class" onPress={()=>router.push('/school-overview' as never)}/>
      <Tile mark="◎" title="School overview" detail="School identity and academic information" onPress={()=>router.push('/school-overview' as never)}/>
      <Tile mark="ID" title="Admin profile" detail="Your account and school permissions" onPress={()=>router.push('/profile' as never)}/>
    </View>
    <Text style={S.h2}>My teaching workspace</Text><View style={S.grid}><Tile mark="Aa" title="Teacher Studio" detail="Create your own materials" onPress={()=>router.push('/studio' as never)}/><Tile mark="▤" title="My library" detail="Your private creations" onPress={()=>router.push('/my-resources' as never)}/><Tile mark="⌕" title="Resource library" detail="Browse public learning links" onPress={()=>router.push('/explore')}/><Tile mark="▣" title="Classroom tools" detail="Open teaching utilities" onPress={()=>router.push('/classroom' as never)}/></View>
    <Text style={S.sub}>Staff provisioning remains in Firebase Console. Student totals and attendance are available in the class registers.</Text>
  </Page>;
}
