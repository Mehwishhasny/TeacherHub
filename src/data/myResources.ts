import AsyncStorage from '@react-native-async-storage/async-storage';
import { accountKey, isCurrentKey, canAccessSubject } from '../lib/accountScope';
export type MyResourceType = 'Flashcards' | 'Worksheets' | 'E-books' | 'Videos' | 'Links' | 'Games' | 'Quizzes' | 'Lesson Plans';
export type MyResource = { id: string; title: string; subject: string; type: MyResourceType; content: string; createdAt: string; level?: string; image?: string };
const BASE = '@teacherhub/myResources';
async function read(key: string): Promise<MyResource[]> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return [];
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value)) throw new Error('Invalid resource library');
  return value.filter((v): v is MyResource => !!v && ['id','title','subject','type','content','createdAt'].every(k => typeof v[k] === 'string'));
}
export async function getMyResources(): Promise<MyResource[]> {
  try { const key = accountKey(BASE); const items = await read(key); return isCurrentKey(BASE,key) ? items.filter(v=>canAccessSubject(v.subject)) : []; }
  catch (e) { console.warn('Unable to read private library', e); return []; }
}
let pending: Promise<void> = Promise.resolve();
function mutate(fn: (items: MyResource[]) => MyResource[]): Promise<void> {
  const key = accountKey(BASE);
  const work = pending.then(async () => {
    if (!isCurrentKey(BASE,key)) throw new Error('Account changed');
    const items = await read(key);
    if (!isCurrentKey(BASE,key)) throw new Error('Account changed');
    await AsyncStorage.setItem(key, JSON.stringify(fn(items)));
  });
  pending = work.catch(() => {});
  return work;
}
export async function saveMyResource(resource: MyResource): Promise<void> {
  await mutate(items => {
    if (!canAccessSubject(resource.subject) || items.some(v=>v.id===resource.id&&!canAccessSubject(v.subject))) throw new Error('Subject access denied');
    return [resource, ...items.filter(v => v.id !== resource.id)];
  });
}
export async function deleteMyResource(id: string): Promise<void> {
  await mutate(items => items.filter(v => v.id !== id || !canAccessSubject(v.subject)));
}
