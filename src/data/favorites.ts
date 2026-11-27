import AsyncStorage from '@react-native-async-storage/async-storage';
import { accountKey, isCurrentKey, canAccessSubject } from '../lib/accountScope';
import { resources } from './resources';
const BASE = '@teacherhub/favoriteResourceIds';
const byId = new Map(resources.map(r=>[r.id,r.subject]));
const permitted = (id:string) => {const subject=byId.get(id);return !!subject&&canAccessSubject(subject);};
async function read(key:string):Promise<string[]> {
  const parsed:unknown=JSON.parse(await AsyncStorage.getItem(key)||'[]');
  if(!Array.isArray(parsed)) throw new Error('Invalid favourites');
  return parsed.filter((id):id is string=>typeof id==='string');
}
export async function getFavoriteIds(): Promise<string[]> {
  try {const key=accountKey(BASE);const ids=await read(key);return isCurrentKey(BASE,key)?ids.filter(permitted):[];}catch{return [];}
}
let pending:Promise<void>=Promise.resolve();
export async function saveFavoriteIds(ids: string[]): Promise<void> {
  const key=accountKey(BASE);
  const work=pending.then(async()=>{
    if(!isCurrentKey(BASE,key))throw new Error('Account changed');
    const previous=await read(key);
    if(!isCurrentKey(BASE,key))throw new Error('Account changed');
    // Keep hidden bookmarks intact when the teacher's assignment changes.
    await AsyncStorage.setItem(key,JSON.stringify([...new Set([...previous.filter(id=>!permitted(id)),...ids.filter(permitted)])]));
  });
  pending=work.catch(()=>{});return work;
}
