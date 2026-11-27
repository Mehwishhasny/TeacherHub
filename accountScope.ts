import { auth } from './firebase';
import { allowedSubjects, subjectAllowed, type Subject, type SubjectProfile } from './subjectAccess';
let verifiedUid: string | null = null;
let permitted: readonly Subject[] = [];
export function setVerifiedUid(uid: string | null, profile?: SubjectProfile) {
  verifiedUid = uid;
  permitted = uid ? allowedSubjects(profile) : [];
}
export function accountKey(base: string): string {
  const uid = auth.currentUser?.uid;
  if (!uid || uid !== verifiedUid) throw new Error('Verified school login required');
  return `${base}/${uid}`;
}
export function isCurrentKey(base: string, key: string): boolean {
  try { return accountKey(base) === key; } catch { return false; }
}
export function canAccessSubject(subject: string): boolean {
  return !!verifiedUid && auth.currentUser?.uid === verifiedUid && subjectAllowed(permitted,subject);
}
