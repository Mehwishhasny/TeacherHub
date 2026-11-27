import { subjects } from '../data/catalog';
export type SubjectProfile = { role: string; position?: string; subject?: string };
export type Subject = typeof subjects[number];
const normal = (s: string | undefined) => (s || '').trim().toLowerCase().replace(/[–—_-]/g,' ').replace(/\s+/g,' ');
const allLabels = new Set(['all','all subjects','homeroom','home room','homeroom teacher','home room teacher']);
const homeroomPositions = new Set(['homeroom teacher','home room teacher','homeroom','home room']);
export function canonicalSubject(value: string): Subject | undefined {
  const n=normal(value);
  if (['math','maths','mathematics'].includes(n)) return 'Mathematics';
  if (['art and crafts','arts and crafts','arts & crafts','art & crafts'].includes(n)) return 'Art & Crafts';
  return subjects.find(s=>normal(s)===n);
}
export function allowedSubjects(profile: SubjectProfile | null | undefined): readonly Subject[] {
  if (!profile) return [];
  if (profile.role==='admin') return subjects;
  if (profile.role==='teacher' && (homeroomPositions.has(normal(profile.position)) || allLabels.has(normal(profile.subject)))) return subjects;
  const subject=canonicalSubject(profile.subject || '');
  return subject ? [subject] : [];
}
export function subjectAllowed(allowed: readonly Subject[], value: string): boolean {
  const subject=canonicalSubject(value);
  return subject !== undefined && allowed.includes(subject);
}
export const practiceSubjects = ['English','Mathematics','Science','General Knowledge'] as const;
