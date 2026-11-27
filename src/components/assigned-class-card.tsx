import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Card, Button, S, C } from './hub-ui';
import { getClasses, getStudents, type Scope, type Student } from '../lib/academics';
type Teacher = Scope & {fullName:string; employeeId:string; subject:string; position:string};
export default function AssignedClassCard({member}:{member:Teacher}) {
 const [students,setStudents]=useState<Student[]|null>(null);
 const [registered,setRegistered]=useState(false);
 const [error,setError]=useState('');
 const [version,setVersion]=useState(0);
 const {uid,schoolId,role,assignedClass}=member;
 useFocusEffect(useCallback(()=>{
   let alive=true;setStudents(null);setRegistered(false);setError('');
   const scope={uid,schoolId,role,assignedClass};
   async function load(){
     if(!assignedClass){if(alive)setError('No class assigned. Ask your administrator to update your profile.');return;}
     const classes=await getClasses(scope);
     if(!alive)return;
     if(!classes.length){setError(`Class ${assignedClass} is not registered. Check the exact class ID in your profile.`);return;}
     setRegistered(true);
     const rows=await getStudents(scope,classes[0].id);
     if(alive)setStudents(rows.filter(s=>s.active));
   }
   load().catch(e=>{if(alive)setError(e?.code==='permission-denied'?'Class access denied. Check the assignedClass field and published academic Firestore rules.':'Unable to load class records. Check your connection and retry.');});
   return()=>{alive=false};
 },[uid,schoolId,role,assignedClass,version]));
 return <Card style={{borderTopWidth:4,borderTopColor:C.gold}}>
  <Text style={S.eyebrow}>MY ASSIGNED CLASS</Text>
  <Text style={S.h2}>{member.fullName.trim()||'Teacher name missing in profile'}</Text>
  <Text style={S.sub}>{member.employeeId} · {member.subject||'No subject assigned'}</Text>
  <Text style={S.title}>{assignedClass||'Not assigned'}</Text>
  {!!error?<Text style={{color:C.danger}}>{error}</Text>:students===null?<Text style={S.sub}>Loading class register…</Text>:<>
   <Text style={S.h2}>{students.length} active students</Text>
   {!students.length&&<Text style={S.sub}>No students registered in this class yet.</Text>}
   {students.map(s=><Text key={s.id} style={S.sub}>{s.id} · {s.name}</Text>)}
  </>}
  {registered&&<><Button title="Mark student attendance" onPress={()=>router.push('/attendance' as never)}/><Button title="View class timetable" secondary onPress={()=>router.push('/timetable' as never)}/></>}
  <Button title="Refresh class register" secondary onPress={()=>setVersion(v=>v+1)}/>
 </Card>;
}
