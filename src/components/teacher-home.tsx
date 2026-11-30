import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { getFavoriteIds } from "../data/favorites";
import { getMyResources } from "../data/myResources";
import { resources } from "../data/resources";
import { useSession } from "../lib/session";
import { useStudentTotal } from "../lib/studentTotal";
import { allowedSubjects, practiceSubjects } from "../lib/subjectAccess";
import { Button, C, Card, Page, PhotoHero, S, Tile } from "./hub-ui";
import LogoutButton from "./logout-button";

export default function TeacherHome() {
  const { member } = useSession();
  const subjects = allowedSubjects(member);
  const studentTotal = useStudentTotal(member);
  const [stats, setStats] = useState({ saved: 0, created: 0, flashcards: 0 });
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      setStats({ saved: 0, created: 0, flashcards: 0 });
      Promise.all([getFavoriteIds(), getMyResources()])
        .then(([ids, items]) => {
          if (alive)
            setStats({
              saved: resources.filter((r) => ids.includes(r.id)).length,
              created: items.length,
              flashcards: items.filter((r) => r.type === "Flashcards").length,
            });
        })
        .catch(() => {});
      return () => {
        alive = false;
      };
    }, [member?.uid]),
  );
  if (!member) return null;
  const first = member.fullName.trim().split(/\s+/)[0] || "Teacher";
  return (
    <Page
      title="My classroom"
      subtitle={member.schoolName}
      headerAction={<LogoutButton />}
    >
      <PhotoHero art="classroom">
        <Text
          style={{
            color: C.gold,
            fontWeight: "700",
            letterSpacing: 2,
            fontSize: 11,
          }}
        >
          YOUR TEACHING WORKSPACE
        </Text>
        <Text style={{ color: "#fff", fontWeight: "800", fontSize: 28 }}>
          Hello, {first}!
        </Text>
        <Text style={{ color: "#F3F7FC", lineHeight: 22 }}>
          Prepare your next lesson and make learning memorable.
        </Text>
        <Button
          secondary
          title="Create teaching material"
          onPress={() => router.push("/studio" as never)}
        />
      </PhotoHero>
      {member.role === "teacher" && (
        <Card style={{ backgroundColor: C.soft, borderColor: C.accent }}>
          <Text style={S.eyebrow}>BIG SCREEN LEARNING</Text>
          <Text style={S.h2}>Present to Classroom</Text>
          <Text style={S.sub}>
            Display flashcards, quizzes, worksheets and learning activities on
            your projector or smartboard.
          </Text>
          <Button
            title="Present to Classroom"
            onPress={() => router.push("/presentation" as never)}
          />
        </Card>
      )}
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push("/profile" as never)}
      >
        <Card style={{ backgroundColor: C.soft, borderColor: C.line }}>
          <Text style={S.eyebrow}>MY SCHOOL ASSIGNMENT</Text>
          <Text style={S.label}>
            {member.fullName.trim() || "Teacher name missing in profile"}
          </Text>
          <Text style={S.h2}>
            {member.assignedClass || "Class not assigned"}
          </Text>
          <Text style={S.sub}>
            {subjects.length > 1
              ? "All subjects"
              : subjects[0] || "Subject not assigned"}{" "}
            · {member.employeeId || "Staff ID unavailable"}
          </Text>
          <Text style={S.sub}>
            {member.position || member.role} · View profile →
          </Text>
        </Card>
      </Pressable>
      <Text style={S.h2}>My teaching library</Text>
      <View style={S.grid}>
        {[
          [stats.created, "My creations"],
          [stats.saved, "Bookmarked"],
          [stats.flashcards, "Flashcard sets"],
        ].map(([v, l]) => (
          <Card
            key={l}
            style={{
              flex: 1,
              minWidth: 83,
              padding: 12,
              borderTopWidth: 3,
              borderTopColor: C.gold,
            }}
          >
            <Text style={{ color: C.accent, fontSize: 26, fontWeight: "800" }}>
              {v}
            </Text>
            <Text style={S.sub}>{l}</Text>
          </Card>
        ))}
      </View>
      <Text style={S.h2}>School day</Text>
      <Card>
        <Text style={S.eyebrow}>TOTAL ACTIVE STUDENTS</Text>
        <Text style={{ color: C.accent, fontSize: 30, fontWeight: "800" }}>
          {studentTotal ?? "—"}
        </Text>
        <Text style={S.sub}>
          {member.assignedClass || "No assigned class"} · Open attendance to
          view the register
        </Text>
        <Button
          title="Mark attendance"
          onPress={() => router.push("/attendance" as never)}
        />
      </Card>
      <View style={S.grid}>
        <Tile
          mark="▦"
          title="My timetable"
          detail="Weekly lessons for your assigned class"
          onPress={() => router.push("/timetable" as never)}
        />
        <Tile
          mark="✓"
          title="Student attendance"
          detail="Mark present or absent and view student totals"
          onPress={() => router.push("/attendance" as never)}
        />
      </View>
      <Text style={S.h2}>Classroom workspace</Text>
      <View style={S.grid}>
        <Tile
          mark="Aa"
          title="Teacher Studio"
          detail="Create flashcards, quizzes and worksheets"
          onPress={() => router.push("/studio" as never)}
        />
        <Tile
          mark="▣"
          title="Classroom tools"
          detail="Timer, name picker and text board"
          onPress={() => router.push("/classroom" as never)}
        />
        {subjects.some((s) => practiceSubjects.some((p) => p === s)) && (
          <Tile
            mark="◇"
            title="Learning games"
            detail="Interactive educational practice"
            onPress={() => router.push("/games" as never)}
          />
        )}
        <Tile
          mark="▤"
          title="My library"
          detail="Your own saved classroom materials"
          onPress={() => router.push("/my-resources" as never)}
        />
      </View>
      <Text style={S.h2}>
        {subjects.length === 1 ? "Your subject" : "Explore by subject"}
      </Text>
      {!subjects.length && (
        <Card>
          <Text style={S.sub}>
            No subject assigned. Contact your school administrator.
          </Text>
        </Card>
      )}
      <View style={S.grid}>
        {subjects.map((subject) => (
          <Tile
            key={subject}
            title={subject}
            mark={subject === "Mathematics" ? "123" : "Aa"}
            detail={`${resources.filter((r) => r.subject === subject).length} resource links`}
            onPress={() =>
              router.push({ pathname: "/explore", params: { subject } })
            }
          />
        ))}
      </View>
      <Text style={S.sub}>
        Your saved creations are private to this account on this device.
      </Text>
    </Page>
  );
}
