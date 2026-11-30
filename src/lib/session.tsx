import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDocFromServer } from 'firebase/firestore';
import { auth, db } from './firebase';
import { setVerifiedUid } from './accountScope';

type Member = { uid: string; fullName: string; email: string; schoolId: string; schoolName: string; employeeId: string; role: string; position: string; assignedClass: string; subject: string; academicYear: string; country: string };
type Session = { member: Member | null; loading: boolean; error: string; login: (email: string, password: string) => Promise<void>; logout: () => Promise<void> };
const Context = createContext<Session | null>(null);
const str = (value: unknown) => typeof value === 'string' ? value : '';
export function SessionProvider({ children }: { children: ReactNode }) {
  const [member, setMember] = useState<Member | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const revision = useRef(0);
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async user => {
      const run = ++revision.current;
      setVerifiedUid(null);
      setMember(null);
      if (!user) { setLoading(false); return; }
      setLoading(true);
      try {
        const snap = await getDocFromServer(doc(db, 'profiles', user.uid));
        const p = snap.data();
        if (!p || p.active !== true || !str(p.schoolId) || !['admin','principal','coordinator','teacher','super_admin'].includes(str(p.role))) throw new Error('Invalid profile');
        const school = (await getDocFromServer(doc(db, 'schools', p.schoolId))).data();
        if (!school || school.active !== true) throw new Error(school?.registrationStatus === 'pending' ? 'School registration is pending approval. Contact TeacherHub support.' : 'Inactive school');
        if (run !== revision.current) return;
        setVerifiedUid(user.uid, {role: str(p.role), position: str(p.position), subject: str(p.subject)});
        setMember({ uid: user.uid, fullName: str(p.fullName), email: user.email || '', schoolId: p.schoolId, schoolName: str(school.name), employeeId: str(p.employeeId), role: str(p.role), position: str(p.position), assignedClass: str(p.assignedClass), subject: str(p.subject), academicYear: str(school.academicYear), country: str(school.country) });
      } catch (e) {
        if (run !== revision.current) return;
        setError(e instanceof Error && e.message === 'School registration is pending approval. Contact TeacherHub support.' ? e.message : 'School access could not be verified. Check your profile, school and internet connection.');
        await signOut(auth).catch(() => {});
      } finally { if (run === revision.current) setLoading(false); }
    });
    return () => { ++revision.current; setVerifiedUid(null); unsub(); };
  }, []);
  async function login(email: string, password: string) {
    setError('');
    try { await signInWithEmailAndPassword(auth, email.trim(), password); }
    catch { setError('Unable to sign in. Check your email, password and internet connection.'); }
  }
  async function logout() {
    setError('');
    await signOut(auth);
    // Invalidate any pending membership read and discard the account scope.
    // The protected navigator then redirects to sign-in, including on web.
    if (!auth.currentUser) {
      ++revision.current;
      setVerifiedUid(null);
      setMember(null);
      setLoading(false);
    }
  }
  return <Context.Provider value={{ member, loading, error, login, logout }}>{children}</Context.Provider>;
}
export function useSession() { const value = useContext(Context); if (!value) throw new Error('SessionProvider missing'); return value; }
