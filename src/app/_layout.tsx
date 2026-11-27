import { Tabs } from "expo-router/js-tabs";
import { ActivityIndicator, Text, View } from "react-native";
import { C } from "../components/hub-ui";
import { SessionProvider, useSession } from "../lib/session";
function SchoolTabs() {
  const { member, loading } = useSession();
  const admin = member?.role === "admin";
  const hidden = {
    tabBarButton: () => null,
    tabBarItemStyle: { display: "none" as const },
    tabBarStyle: { display: "none" as const },
  };
  const noTab = {
    tabBarButton: () => null,
    tabBarItemStyle: { display: "none" as const },
  };
  const icon =
    (mark: string) =>
    ({ color }: { color: unknown }) => (
      <Text
        style={{
          color: typeof color === "string" ? color : C.accent,
          fontSize: 23,
          fontWeight: "700",
        }}
      >
        {mark}
      </Text>
    );
  if (loading)
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: C.bg,
        }}
      >
        <ActivityIndicator size="large" color={C.accent} />
        <Text style={{ color: C.ink, marginTop: 12 }}>
          Verifying school access…
        </Text>
      </View>
    );
  return (
    <Tabs
      key={member?.uid ?? "signed-out"}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.accent,
        tabBarInactiveTintColor: C.muted,
        tabBarStyle: member
          ? { backgroundColor: C.paper, borderTopColor: C.line }
          : { display: "none" },
        tabBarLabelStyle: { fontWeight: "700", fontSize: 11 },
        tabBarHideOnKeyboard: true,
        tabBarLabelPosition: "below-icon",
      }}
    >
      <Tabs.Protected guard={!member} redirectTo="/">
        <Tabs.Screen
          name="login"
          options={{
            title: "Sign in",
            tabBarStyle: { display: "none" },
            ...(member ? noTab : {}),
          }}
        />
      </Tabs.Protected>
      <Tabs.Protected guard={!!member} redirectTo="/login">
        <Tabs.Screen
          name="index"
          options={{ title: admin ? "Admin" : "Home", tabBarIcon: icon("⌂") }}
        />
        <Tabs.Screen
          name="explore"
          options={{
            title: "Explore",
            tabBarIcon: icon("⌕"),
            ...(admin ? noTab : {}),
          }}
        />
        <Tabs.Screen
          name="studio"
          options={{
            title: "Create",
            tabBarIcon: icon("＋"),
            ...(admin ? noTab : {}),
          }}
        />
        <Tabs.Screen
          name="classroom"
          options={{
            title: "Classroom",
            tabBarIcon: icon("▣"),
            ...(admin ? noTab : {}),
          }}
        />
        <Tabs.Screen
          name="my-resources"
          options={{ title: "Library", tabBarIcon: icon("▤") }}
        />
        {(
          [
            "saved",
            "flashcard-maker",
            "flashcard-set",
            "resource-editor",
            "resource-view",
            "games",
            "profile",
            "timetable",
            "attendance",
          ] as const
        ).map((name) => (
          <Tabs.Screen key={name} name={name} options={hidden} />
        ))}
        <Tabs.Protected guard={admin} redirectTo="/">
          <Tabs.Screen name="students" options={hidden} />
          <Tabs.Screen
            name="staff"
            options={{
              title: "Staff",
              tabBarIcon: icon("♧"),
              ...(!admin ? noTab : {}),
            }}
          />
          <Tabs.Screen
            name="school-overview"
            options={{
              title: "School",
              tabBarIcon: icon("▣"),
              ...(!admin ? noTab : {}),
            }}
          />
        </Tabs.Protected>
      </Tabs.Protected>
    </Tabs>
  );
}
export default function Layout() {
  return (
    <SessionProvider>
      <SchoolTabs />
    </SessionProvider>
  );
}
