import { useSession } from "../lib/session";
import AdminHome from "../components/admin-home";
import TeacherHome from "../components/teacher-home";

export default function Home() {
  const { member } = useSession();
  if (!member) return null;
  return member.role === "admin" ? (
    <AdminHome key={member.uid} />
  ) : (
    <TeacherHome key={member.uid} />
  );
}
