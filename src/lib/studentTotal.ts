import { useCallback,useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { getStudentTotal,type Scope } from './academics';
export function useStudentTotal(member:Scope|null){
 const [total,setTotal]=useState<number|null>(null);
 const uid=member?.uid,schoolId=member?.schoolId,role=member?.role,assignedClass=member?.assignedClass;
 useFocusEffect(useCallback(()=>{let alive=true;setTotal(null);if(!uid||!schoolId||!role||!['admin','teacher'].includes(role))return;getStudentTotal({uid,schoolId,role,assignedClass:assignedClass||''}).then(n=>{if(alive)setTotal(n);}).catch(()=>{if(alive)setTotal(null);});return()=>{alive=false};},[uid,schoolId,role,assignedClass]));
 return total;
}
