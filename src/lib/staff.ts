import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { collection, getDocsFromServer, onSnapshot, query, where, type QuerySnapshot, type DocumentData } from 'firebase/firestore';
import { db } from './firebase';
export type Staff = { uid: string; fullName: string; employeeId: string; email: string; position: string; role: string; assignedClass: string; subject: string; active: boolean };
const str = (v: unknown) => typeof v === 'string' ? v : '';
const schoolQuery = (schoolId: string) => query(collection(db,'profiles'),where('schoolId','==',schoolId));
function mapStaff(snap: QuerySnapshot<DocumentData>): Staff[] {
  return snap.docs.map(d => { const p=d.data(); return { uid:d.id, fullName:str(p.fullName), employeeId:str(p.employeeId), email:str(p.email), position:str(p.position), role:str(p.role), assignedClass:str(p.assignedClass), subject:str(p.subject), active:p.active===true }; }).sort((a,b)=>a.fullName.localeCompare(b.fullName));
}
export async function getSchoolStaff(schoolId: string): Promise<Staff[]> { return mapStaff(await getDocsFromServer(schoolQuery(schoolId))); }
type Scope = { uid:string; schoolId:string; role:string } | null;
export function useSchoolStaff(member: Scope) {
  const uid=member?.uid, schoolId=member?.schoolId, role=member?.role;
  const [staff,setStaff]=useState<Staff[]|null>(null);
  const [error,setError]=useState('');
  const [version,setVersion]=useState(0);
  useFocusEffect(useCallback(()=>{
    setStaff(null);setError('');
    if(role!=='admin'||!uid||!schoolId)return;
    let alive=true;
    const unsubscribe=onSnapshot(schoolQuery(schoolId),{includeMetadataChanges:true},snap=>{
      if(!alive)return;
      if(snap.metadata.fromCache){setStaff(null);setError('Waiting for a verified server connection. Check your internet connection.');return;}
      setError('');setStaff(mapStaff(snap));
    },err=>{if(alive){setStaff(null);setError(err.code==='permission-denied'?'Staff access denied. Check school-scoped Firestore rules.':'Unable to read the staff directory. Check your connection and retry.');}});
    return()=>{alive=false;unsubscribe();};
  },[uid,schoolId,role,version]));
  return {staff:role==='admin'?staff:null,error,retry:()=>setVersion(v=>v+1)};
}
