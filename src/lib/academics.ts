import { collection, doc, getDocFromServer, getDocsFromServer, getCountFromServer, query, where, setDoc, deleteDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
export type Scope = {uid:string;schoolId:string;role:string;assignedClass:string};
export type SchoolClass = {id:string;name:string};
export type Student = {id:string;name:string;active:boolean};
export type Period = {id:string;day:string;start:string;end:string;subject:string;teacher:string;room:string};
export type Status = 'present'|'absent';
export const days = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'] as const;
const cls=(s:Scope,c:string)=>doc(db,'schools',s.schoolId,'classes',c);
const nested=(s:Scope,c:string,n:string)=>collection(cls(s,c),n);
const records=(s:Scope,c:string,date:string)=>collection(cls(s,c),'attendance',date,'records');
export const safeId=(s:string)=>/^[A-Za-z0-9][A-Za-z0-9 _-]{0,39}$/.test(s)&&s===s.trim()&&!Object.prototype.hasOwnProperty.call(Object.prototype,s);
export function localDate(d=new Date()){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
export function validDate(s:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T12:00:00');return !Number.isNaN(d.getTime())&&localDate(d)===s;}
export const validTime=(s:string)=>/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(s);
export async function getClasses(s:Scope):Promise<SchoolClass[]>{
 if(s.role==='admin')return (await getDocsFromServer(collection(db,'schools',s.schoolId,'classes'))).docs.map(d=>({id:d.id,name:String(d.data().name||d.id)})).sort((a,b)=>a.id.localeCompare(b.id));
 if(s.role!=='teacher'||!safeId(s.assignedClass))return [];
 const d=await getDocFromServer(cls(s,s.assignedClass));return d.exists()?[{id:d.id,name:String(d.data().name||d.id)}]:[];
}
export async function createClass(s:Scope,id:string){await setDoc(cls(s,id),{name:id});}
export async function getStudents(s:Scope,c:string):Promise<Student[]>{return (await getDocsFromServer(nested(s,c,'students'))).docs.map(d=>({id:d.id,name:String(d.data().name||d.id),active:d.data().active===true})).sort((a,b)=>a.name.localeCompare(b.name));}
export async function saveStudent(s:Scope,c:string,id:string,name:string,active:boolean){await setDoc(doc(nested(s,c,'students'),id),{name,active});}
export async function getPeriods(s:Scope,c:string):Promise<Period[]>{return (await getDocsFromServer(nested(s,c,'timetable'))).docs.map(d=>({id:d.id,...d.data()} as Period)).sort((a,b)=>a.start.localeCompare(b.start));}
export async function savePeriod(s:Scope,c:string,p:Omit<Period,'id'>,id?:string){await setDoc(id?doc(nested(s,c,'timetable'),id):doc(nested(s,c,'timetable')),p);}
export async function removePeriod(s:Scope,c:string,id:string){await deleteDoc(doc(nested(s,c,'timetable'),id));}
export async function getAttendance(s:Scope,c:string,date:string):Promise<Record<string,Status>>{const out:Record<string,Status>=Object.create(null);for(const d of (await getDocsFromServer(records(s,c,date))).docs){const status=d.data().status;if(status==='present'||status==='absent')out[d.id]=status;}return out;}
export async function saveAttendance(s:Scope,c:string,date:string,changes:Record<string,Status>){
 const entries=Object.entries(changes);
 // Small atomic batches stay below security-rule document access limits.
 for(let i=0;i<entries.length;i+=4){const batch=writeBatch(db);for(const [id,status] of entries.slice(i,i+4))batch.set(doc(records(s,c,date),id),{status,markedBy:s.uid,updatedAt:serverTimestamp()});await batch.commit();}
}

export async function getStudentTotal(s:Scope):Promise<number>{
 const classes=await getClasses(s);
 const counts=await Promise.all(classes.map(async c=>(await getCountFromServer(query(nested(s,c.id,'students'),where('active','==',true)))).data().count));
 return counts.reduce((a,b)=>a+b,0);
}
