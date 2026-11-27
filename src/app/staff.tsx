import { useState } from 'react';
import { Text, View } from 'react-native';
import { Page, Card, Field, Button, Chips, S, C } from '../components/hub-ui';
import { useSession } from '../lib/session';
import { useSchoolStaff } from '../lib/staff';
import CreateTeacher from '../components/create-teacher';
export default function StaffScreen(){
  const {member}=useSession();
  const {staff,error,retry}=useSchoolStaff(member);
  const [adding,setAdding]=useState(false);
  const [search,setSearch]=useState('');
  const [filter,setFilter]=useState('All staff');
  if(member?.role!=='admin')return <Page title="Access restricted" back><Card><Text style={S.sub}>Only school administrators can view this directory.</Text></Card></Page>;
  const teachers=staff?.filter(s=>s.role==='teacher')??[];
  const list=(staff??[]).filter(s=>(filter==='All staff'||(filter==='Teachers'&&s.role==='teacher')||(filter==='Active'&&s.active)||(filter==='Inactive'&&!s.active))&&`${s.fullName} ${s.employeeId} ${s.role} ${s.assignedClass} ${s.email}`.toLowerCase().includes(search.trim().toLowerCase()));
  return <Page title="Staff management" subtitle={member.schoolName}>
    <View style={S.grid}>{[['Staff profiles',staff?.length],['Teachers',staff?teachers.length:undefined],['Active teachers',staff?teachers.filter(t=>t.active).length:undefined]].map(([label,count])=><Card key={label} style={{flex:1,minWidth:87,padding:12,borderTopWidth:3,borderTopColor:C.gold}}><Text style={{color:C.accent,fontSize:24,fontWeight:'800'}}>{count??'—'}</Text><Text style={S.sub}>{label}</Text></Card>)}</View>
    <Card><Text style={S.h2}>School staff directory</Text><Text style={S.sub}>School code: {member.schoolId}. Profiles update automatically when saved in Firestore.</Text><Button secondary title="Refresh and clear filters" onPress={()=>{setSearch('');setFilter('All staff');retry();}}/></Card>
    {adding?<CreateTeacher key={member.uid} scope={member} onCreated={retry} onClose={()=>setAdding(false)}/>:<Button title="+ Create teacher account" onPress={()=>setAdding(true)}/>}
    <Field value={search} onChangeText={setSearch} placeholder="Search name, ID, email or class"/>
    <Chips items={['All staff','Teachers','Active','Inactive']} value={filter} onChange={setFilter}/>
    {error?<Card><Text style={{color:C.danger}}>{error}</Text><Button secondary title="Retry" onPress={retry}/></Card>:!staff?<Text style={S.sub}>Loading staff from Firestore…</Text>:<>
      <Text style={S.h2}>Showing {list.length} of {staff.length} profiles</Text>
      {!list.length&&<Card><Text style={S.sub}>No matching profiles.</Text></Card>}
      {list.map(s=><Card key={s.uid}><View style={[S.row,{justifyContent:'space-between'}]}><Text style={S.h3}>{s.fullName||'Unnamed staff'}</Text><Text style={{color:s.active?C.accent:C.danger,fontWeight:'700'}}>{s.active?'Active':'Inactive'}</Text></View><Text style={S.sub}>{s.employeeId||'No employee ID'} · {s.position||s.role||'No role'}</Text><Text style={S.sub}>{s.assignedClass||'No assigned class'} · {s.subject||'No assigned subject'}</Text><Text style={S.sub}>{s.email}</Text></Card>)}
    </>}
    <Card style={{backgroundColor:C.soft}}><Text style={S.h3}>Teacher access</Text><Text style={S.sub}>Create teacher accounts here. Teachers sign in with their email and password; their employee ID identifies them in the school. Register a class before assigning teachers.</Text></Card>
  </Page>;
}
