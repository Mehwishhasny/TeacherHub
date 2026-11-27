import { useState } from "react";
import { Text, View } from "react-native";
import {
  Button,
  C,
  Card,
  Field,
  Page,
  PhotoHero,
  S,
} from "../components/hub-ui";
import { useSession } from "../lib/session";
export default function Login() {
  const { login, error } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  async function submit() {
    if (!email.trim() || !password || busy) return;
    setBusy(true);
    try {
      await login(email, password);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Page
      title="Welcome to TeacherHub"
      subtitle="Your school. Your classroom. Your workspace."
    >
      <PhotoHero art="classroom" variant="admin">
        <Text
          style={{
            color: C.gold,
            fontSize: 13,
            fontWeight: "800",
            letterSpacing: 2,
          }}
        >
          SCHOOL WORKSPACE
        </Text>
        <Text style={{ color: "#fff", fontSize: 26, fontWeight: "800" }}>
          Teach. Create. Inspire.
        </Text>
        <Text style={{ color: "#F3F7FC", fontSize: 15 }}>
          Sign in with your school-authorised account.
        </Text>
      </PhotoHero>
      <Card>
        <Text style={S.h2}>Welcome back</Text>
        <Text style={S.sub}>Use your assigned account email and password.</Text>
        <Text style={S.label}>Account email</Text>
        <Field
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="Your account email"
        />
        <Text style={S.label}>Password</Text>
        <Field
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="Enter your password"
        />
        <Button
          secondary
          title={visible ? "Hide password" : "Show password"}
          onPress={() => setVisible((v) => !v)}
        />
        {!!error && (
          <Text
            accessibilityRole="alert"
            style={{ color: C.danger, lineHeight: 20 }}
          >
            {error}
          </Text>
        )}
        <Button
          title={busy ? "Signing in…" : "Sign in"}
          disabled={busy || !email.trim() || !password}
          onPress={submit}
        />
        <Text style={S.sub}>
          Contact your school administrator for account access or password
          assistance.
        </Text>
      </Card>
      <View>
        <Text style={S.sub}>Authorised school staff only</Text>
      </View>
    </Page>
  );
}
