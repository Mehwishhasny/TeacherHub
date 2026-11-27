import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { subjects } from "../data/catalog";
import {
    createClass,
    days,
    getAttendance,
    getClasses,
    getPeriods,
    getStudents,
    localDate,
    removePeriod,
    safeId,
    saveAttendance,
    savePeriod,
    saveStudent,
    validDate,
    validTime,
    type Period,
    type SchoolClass,
    type Scope,
    type Status,
    type Student,
} from "../lib/academics";
import { useSession } from "../lib/session";
import { useSchoolStaff } from "../lib/staff";
import { Button, C, Card, Chips, Field, Page, S } from "./hub-ui";
type Mode = "students" | "timetable" | "attendance";
const todayDay = () => days[(new Date().getDay() + 6) % 7];
const markOf = (m: Record<string, Status>, id: string): Status | undefined =>
  Object.prototype.hasOwnProperty.call(m, id) ? m[id] : undefined;
const errText = (e: unknown) =>
  String((e as { code?: string })?.code || "").includes("permission-denied")
    ? "Access denied. Check the new Firestore rules and class assignment."
    : "Unable to complete the request. Check your internet connection and retry.";
export default function AcademicWorkspace({ mode }: { mode: Mode }) {
  const { member } = useSession();
  const [classes, setClasses] = useState<SchoolClass[] | null>(null),
    [selected, setSelected] = useState(""),
    [error, setError] = useState(""),
    [version, setVersion] = useState(0),
    [className, setClassName] = useState(""),
    [busy, setBusy] = useState(false);
  const admin = member?.role === "admin";
  const uid = member?.uid,
    schoolId = member?.schoolId,
    role = member?.role,
    assignedClass = member?.assignedClass;
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      setClasses(null);
      setError("");
      if (
        !uid ||
        !schoolId ||
        !role ||
        !["admin", "teacher"].includes(role) ||
        (mode === "students" && role !== "admin")
      )
        return;
      getClasses({ uid, schoolId, role, assignedClass: assignedClass || "" })
        .then((rows) => {
          if (alive) {
            setClasses(rows);
            setSelected((v) =>
              rows.some((r) => r.id === v) ? v : rows[0]?.id || "",
            );
          }
        })
        .catch((e) => {
          if (alive) setError(errText(e));
        });
      return () => {
        alive = false;
      };
    }, [uid, schoolId, role, assignedClass, version, mode]),
  );
  if (
    !member ||
    (!admin && member.role !== "teacher") ||
    (mode === "students" && !admin)
  )
    return (
      <Page title="Access restricted" back>
        <Text style={S.sub}>
          Your account does not have access to this screen.
        </Text>
      </Page>
    );
  const scope = member;
  async function addClass() {
    const id = className.trim();
    if (!safeId(id)) {
      Alert.alert(
        "Enter a valid class ID",
        "Use letters, numbers, spaces or hyphens, e.g. KG1-A.",
      );
      return;
    }
    if (classes?.some((c) => c.id === id)) {
      Alert.alert("Class already exists");
      return;
    }
    setBusy(true);
    try {
      await createClass(scope, id);
      setClassName("");
      setSelected(id);
      setVersion((v) => v + 1);
    } catch (e) {
      Alert.alert("Unable to add class", errText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Page
      title={
        mode === "students"
          ? "Classes & students"
          : mode === "timetable"
            ? "Weekly timetable"
            : "Student attendance"
      }
      subtitle={member.schoolName}
      back
    >
      <Card>
        <Text style={S.eyebrow}>
          {admin ? "SELECT CLASS" : "YOUR ASSIGNED CLASS"}
        </Text>
        {error ? (
          <>
            <Text style={{ color: C.danger }}>{error}</Text>
            <Button
              title="Retry"
              secondary
              onPress={() => setVersion((v) => v + 1)}
            />
          </>
        ) : !classes ? (
          <Text style={S.sub}>Loading classes…</Text>
        ) : classes.length ? (
          <Chips
            items={classes.map((c) => c.id)}
            value={selected}
            onChange={setSelected}
          />
        ) : (
          <Text style={S.sub}>
            {admin
              ? "Create a class in Classes & students first."
              : `Assigned class: ${assignedClass || "Not assigned"}. Ask your administrator to match your profile's assignedClass to an existing class ID.`}
          </Text>
        )}
      </Card>
      {admin && mode === "students" && (
        <Card>
          <Text style={S.h3}>Register a class</Text>
          <Text style={S.sub}>
            Use the exact class ID from the teacher’s profile, e.g. KG1-A.
          </Text>
          <Field
            value={className}
            onChangeText={setClassName}
            placeholder="Class ID"
            autoCapitalize="characters"
            maxLength={40}
          />
          <Button
            title={busy ? "Adding…" : "Add class"}
            disabled={busy || !classes}
            onPress={addClass}
          />
        </Card>
      )}
      {classes?.some((c) => c.id === selected) && (
        <ClassContent
          key={`${uid}/${selected}/${mode}`}
          scope={scope}
          classId={selected}
          mode={mode}
        />
      )}
    </Page>
  );
}
function ClassContent({
  scope,
  classId,
  mode,
}: {
  scope: Scope;
  classId: string;
  mode: Mode;
}) {
  const admin = scope.role === "admin";
  const {
    staff,
    error: staffError,
    retry: retryStaff,
  } = useSchoolStaff(admin && mode === "timetable" ? scope : null);
  const classTeachers = (staff ?? []).filter(
    (t) => t.active && t.role === "teacher" && t.assignedClass === classId,
  );
  const [students, setStudents] = useState<Student[]>([]),
    [periods, setPeriods] = useState<Period[]>([]),
    [marks, setMarks] = useState<Record<string, Status>>({}),
    [original, setOriginal] = useState<Record<string, Status>>({});
  const [date, setDate] = useState(localDate()),
    [dateInput, setDateInput] = useState(localDate()),
    [day, setDay] = useState<string>(todayDay());
  const [ready, setReady] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [version, setVersion] = useState(0);
  const [studentId, setStudentId] = useState(""),
    [studentName, setStudentName] = useState(""),
    [editing, setEditing] = useState<Student | null>(null);
  const [periodId, setPeriodId] = useState(""),
    [start, setStart] = useState("08:00"),
    [end, setEnd] = useState("08:40"),
    [subject, setSubject] = useState<string>("English"),
    [teacher, setTeacher] = useState(""),
    [room, setRoom] = useState("");
  const { uid, schoolId, role, assignedClass } = scope;
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      setReady(false);
      setError("");
      const s = { uid, schoolId, role, assignedClass };
      const load = async () => {
        if (mode === "timetable") {
          const p = await getPeriods(s, classId);
          if (alive) setPeriods(p);
        } else {
          const st = await getStudents(s, classId);
          const m =
            mode === "attendance" ? await getAttendance(s, classId, date) : {};
          if (alive) {
            setStudents(st);
            setMarks(m);
            setOriginal(m);
          }
        }
        if (alive) setReady(true);
      };
      load().catch((e) => {
        if (alive) setError(errText(e));
      });
      return () => {
        alive = false;
      };
    }, [uid, schoolId, role, assignedClass, classId, date, mode, version]),
  );
  const active = students.filter((s) => s.active);
  const present = active.filter((s) => marks[s.id] === "present").length,
    absent = active.filter((s) => marks[s.id] === "absent").length;
  const changes = Object.fromEntries(
    active
      .filter(
        (s) =>
          markOf(marks, s.id) && markOf(marks, s.id) !== markOf(original, s.id),
      )
      .map((s) => [s.id, marks[s.id]]),
  ) as Record<string, Status>;
  const dirty = Object.keys(changes).length > 0;
  const refresh = () => setVersion((v) => v + 1);
  const run = async (fn: () => Promise<void>, success: string) => {
    setBusy(true);
    try {
      await fn();
      refresh();
      Alert.alert(success);
    } catch (e) {
      Alert.alert("Unable to save", errText(e));
    } finally {
      setBusy(false);
    }
  };
  function addStudent() {
    const id = studentId.trim(),
      name = studentName.trim();
    if (!safeId(id) || !name || name.length > 100) {
      Alert.alert("Enter a valid student ID and name");
      return;
    }
    if (!editing && students.some((s) => s.id === id)) {
      Alert.alert("Student ID already exists");
      return;
    }
    void run(async () => {
      await saveStudent(scope, classId, id, name, editing?.active ?? true);
      setEditing(null);
      setStudentId("");
      setStudentName("");
    }, "Student saved");
  }
  function submitPeriod() {
    if (
      !validTime(start) ||
      !validTime(end) ||
      start >= end ||
      !teacher.trim() ||
      teacher.trim().length > 100 ||
      room.trim().length > 80
    ) {
      Alert.alert(
        "Check lesson details",
        "Enter a teacher name and valid start/end times in HH:MM format.",
      );
      return;
    }
    if (
      periods.some(
        (p) =>
          p.id !== periodId && p.day === day && start < p.end && end > p.start,
      )
    ) {
      Alert.alert(
        "Schedule overlap",
        "Choose a different time for this class.",
      );
      return;
    }
    void run(async () => {
      await savePeriod(
        scope,
        classId,
        {
          day,
          start,
          end,
          subject,
          teacher: teacher.trim(),
          room: room.trim(),
        },
        periodId || undefined,
      );
      setPeriodId("");
      setTeacher("");
      setRoom("");
    }, "Lesson saved");
  }
  function chooseDate() {
    if (!validDate(dateInput) || dateInput > localDate()) {
      Alert.alert("Enter a valid date, today or earlier (YYYY-MM-DD)");
      return;
    }
    if (dirty) {
      Alert.alert(
        "Unsaved attendance",
        "Discard unsaved changes and change date?",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Discard",
            style: "destructive",
            onPress: () => setDate(dateInput),
          },
        ],
      );
    } else setDate(dateInput);
  }
  async function submitAttendance() {
    setBusy(true);
    try {
      await saveAttendance(scope, classId, date, changes);
      setOriginal({ ...marks });
      Alert.alert(
        "Attendance saved",
        "Your changes have been saved to the school database.",
      );
      refresh();
    } catch (e) {
      Alert.alert(
        "Attendance not fully saved",
        errText(e) +
          " Some records may have saved. Refresh and check before retrying.",
      );
      refresh();
    } finally {
      setBusy(false);
    }
  }
  if (!ready)
    return (
      <Card>
        <Text style={S.sub}>{error || "Loading school records…"}</Text>
        {!!error && <Button title="Retry" onPress={refresh} />}
      </Card>
    );
  if (mode === "students")
    return (
      <>
        <Card>
          <Text style={S.eyebrow}>{classId}</Text>
          <Text style={[S.title, { fontSize: 32 }]}>{active.length}</Text>
          <Text style={S.sub}>
            Total active students · {students.length - active.length} inactive
          </Text>
        </Card>
        <Card>
          <Text style={S.h3}>{editing ? "Edit student" : "Add student"}</Text>
          <Field
            placeholder="Student ID e.g. ST001"
            value={studentId}
            onChangeText={setStudentId}
            editable={!editing && !busy}
            maxLength={40}
          />
          <Field
            placeholder="Student name"
            value={studentName}
            onChangeText={setStudentName}
            maxLength={100}
          />
          <Button
            title={busy ? "Saving…" : "Save student"}
            disabled={busy}
            onPress={addStudent}
          />
          {editing && (
            <Button
              title="Cancel edit"
              secondary
              onPress={() => {
                setEditing(null);
                setStudentId("");
                setStudentName("");
              }}
            />
          )}
        </Card>
        {students.map((s) => (
          <Card key={s.id}>
            <Text style={S.h3}>{s.name}</Text>
            <Text style={S.sub}>
              {s.id} · {s.active ? "Active" : "Inactive"}
            </Text>
            <View style={S.row}>
              <Button
                title="Edit"
                secondary
                disabled={busy}
                onPress={() => {
                  setEditing(s);
                  setStudentId(s.id);
                  setStudentName(s.name);
                }}
              />
              <Button
                title={s.active ? "Deactivate" : "Reactivate"}
                secondary
                disabled={busy}
                onPress={() =>
                  void run(
                    () => saveStudent(scope, classId, s.id, s.name, !s.active),
                    "Student updated",
                  )
                }
              />
            </View>
          </Card>
        ))}
      </>
    );
  if (mode === "timetable")
    return (
      <>
        <Card>
          <Text style={S.eyebrow}>{classId} · WEEKLY SCHEDULE</Text>
          <Chips
            items={days}
            value={day}
            onChange={(d) => {
              setDay(d);
              setPeriodId("");
            }}
          />
        </Card>
        {periods.filter((p) => p.day === day).length === 0 && (
          <Card>
            <Text style={S.sub}>No lessons scheduled for {day}.</Text>
          </Card>
        )}
        {periods
          .filter((p) => p.day === day)
          .map((p) => (
            <Card
              key={p.id}
              style={{ borderLeftWidth: 4, borderLeftColor: C.gold }}
            >
              <Text style={S.eyebrow}>
                {p.start} – {p.end}
              </Text>
              <Text style={S.h2}>{p.subject}</Text>
              <Text style={S.sub}>
                {p.teacher}
                {p.room ? " · " + p.room : ""}
              </Text>
              {admin && (
                <View style={S.row}>
                  <Button
                    title="Edit"
                    secondary
                    disabled={busy}
                    onPress={() => {
                      setPeriodId(p.id);
                      setStart(p.start);
                      setEnd(p.end);
                      setSubject(p.subject);
                      setTeacher(p.teacher);
                      setRoom(p.room);
                    }}
                  />
                  <Button
                    title="Remove"
                    secondary
                    disabled={busy}
                    onPress={() =>
                      Alert.alert(
                        "Remove lesson?",
                        "This removes the lesson from the weekly timetable.",
                        [
                          { text: "Cancel", style: "cancel" },
                          {
                            text: "Remove",
                            style: "destructive",
                            onPress: () =>
                              void run(
                                () => removePeriod(scope, classId, p.id),
                                "Lesson removed",
                              ),
                          },
                        ],
                      )
                    }
                  />
                </View>
              )}
            </Card>
          ))}
        {admin && (
          <Card>
            <Text style={S.h3}>
              {periodId ? "Edit lesson" : "Add lesson"} · {day}
            </Text>
            <Chips
              items={[...subjects, "Break", "Assembly", "Physical Education"]}
              value={subject}
              onChange={setSubject}
            />
            <Text style={S.label}>Start and end (24-hour HH:MM)</Text>
            <Field
              value={start}
              onChangeText={setStart}
              placeholder="08:00"
              maxLength={5}
            />
            <Field
              value={end}
              onChangeText={setEnd}
              placeholder="08:40"
              maxLength={5}
            />
            <Text style={S.label}>Select an assigned teacher</Text>
            {staffError ? (
              <>
                <Text style={{ color: C.danger }}>{staffError}</Text>
                <Button
                  secondary
                  title="Retry staff directory"
                  onPress={retryStaff}
                />
              </>
            ) : !staff ? (
              <Text style={S.sub}>Loading registered teachers…</Text>
            ) : !classTeachers.length ? (
              <Text style={S.sub}>
                No active teacher is assigned to {classId}. Check the staff
                profiles in Firestore.
              </Text>
            ) : (
              classTeachers.map((t) => (
                <Pressable
                  key={t.uid}
                  accessibilityRole="button"
                  disabled={!t.fullName.trim() || busy}
                  onPress={() => setTeacher(t.fullName.trim())}
                  style={[
                    S.chip,
                    teacher === t.fullName.trim() && {
                      borderColor: C.accent,
                      backgroundColor: C.soft,
                    },
                  ]}
                >
                  <Text style={S.label}>
                    {t.fullName || "Missing fullName"} · {t.employeeId}
                  </Text>
                  <Text style={S.sub}>
                    {t.subject || "No subject assigned"}
                  </Text>
                </Pressable>
              ))
            )}
            <Field
              value={teacher}
              onChangeText={setTeacher}
              placeholder="Teacher name (or enter manually)"
              maxLength={100}
            />
            <Field
              value={room}
              onChangeText={setRoom}
              placeholder="Room (optional)"
              maxLength={80}
            />
            <Button
              title={busy ? "Saving…" : "Save lesson"}
              disabled={busy}
              onPress={submitPeriod}
            />
            {!!periodId && (
              <Button
                title="Cancel edit"
                secondary
                onPress={() => setPeriodId("")}
              />
            )}
          </Card>
        )}
        <Button
          title="Refresh timetable"
          secondary
          disabled={busy}
          onPress={refresh}
        />
      </>
    );
  return (
    <>
      <Card>
        <Text style={S.eyebrow}>{classId} · DAILY REGISTER</Text>
        <Field
          value={dateInput}
          onChangeText={setDateInput}
          placeholder="YYYY-MM-DD"
          maxLength={10}
          editable={!busy}
        />
        <Button
          title="Open date"
          secondary
          disabled={busy}
          onPress={chooseDate}
        />
        <Text style={S.h3}>Attendance for {date}</Text>
      </Card>
      <View style={S.grid}>
        {[
          [active.length, "Total students"],
          [present, "Present"],
          [absent, "Absent"],
          [active.length - present - absent, "Not marked"],
        ].map(([n, label]) => (
          <Card key={label} style={{ flexBasis: "47%", flexGrow: 1 }}>
            <Text style={{ fontSize: 28, fontWeight: "800", color: C.accent }}>
              {n}
            </Text>
            <Text style={S.sub}>{label}</Text>
          </Card>
        ))}
      </View>
      {!active.length && (
        <Card>
          <Text style={S.sub}>
            No active students. Ask the administrator to add the class roster.
          </Text>
        </Card>
      )}
      {!admin && active.length > 0 && (
        <Button
          title="Mark all present"
          secondary
          disabled={busy}
          onPress={() =>
            Alert.alert(
              "Mark all present?",
              "This changes every active student’s draft to Present.",
              [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Mark all",
                  onPress: () =>
                    setMarks(
                      Object.fromEntries(
                        active.map((s) => [s.id, "present"]),
                      ) as Record<string, Status>,
                    ),
                },
              ],
            )
          }
        />
      )}
      {active.map((s) => (
        <Card key={s.id}>
          <Text style={S.h3}>{s.name}</Text>
          <Text style={S.sub}>
            {s.id} · {markOf(marks, s.id) || "Not marked"}
          </Text>
          {!admin && (
            <View style={S.row}>
              {(["present", "absent"] as const).map((status) => (
                <Pressable
                  key={status}
                  accessibilityRole="button"
                  accessibilityState={{ selected: marks[s.id] === status }}
                  disabled={busy}
                  onPress={() => setMarks((v) => ({ ...v, [s.id]: status }))}
                  style={[
                    S.chip,
                    marks[s.id] === status && {
                      backgroundColor:
                        status === "present" ? C.accent : C.danger,
                    },
                  ]}
                >
                  <Text
                    style={[
                      S.chipText,
                      marks[s.id] === status && { color: "#fff" },
                    ]}
                  >
                    {status === "present" ? "Present" : "Absent"}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </Card>
      ))}
      {!admin && (
        <>
          <Button
            title={
              busy
                ? "Saving…"
                : `Save attendance (${Object.keys(changes).length} changes)`
            }
            disabled={busy || !dirty}
            onPress={() => void submitAttendance()}
          />
          <Text style={S.sub}>
            Unmarked students remain unmarked. Save before leaving this screen.
          </Text>
        </>
      )}
      {admin && (
        <Text style={S.sub}>
          Administrator view · teachers mark their assigned class.
        </Text>
      )}
      <Button
        title="Refresh register"
        secondary
        disabled={busy || dirty}
        onPress={refresh}
      />
    </>
  );
}
