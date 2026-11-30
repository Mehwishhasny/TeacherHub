import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSession } from '../lib/session';
import { C } from './hub-ui';

export default function LogoutButton() {
  const { logout } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function signOut() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await logout();
    } catch {
      setError('Unable to log out. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ alignItems: 'flex-end' }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Log out of TeacherHub"
        disabled={busy}
        onPress={() => { void signOut(); }}
        style={({ pressed }) => ({
          borderWidth: 1,
          borderColor: C.line,
          backgroundColor: C.paper,
          borderRadius: 12,
          paddingHorizontal: 17,
          minHeight: 44,
          justifyContent: 'center',
          opacity: busy || pressed ? 0.55 : 1,
        })}
      >
        <Text style={{ color: C.danger, fontSize: 14, fontWeight: '700' }}>
          {busy ? 'Logging out…' : '↪  Log out'}
        </Text>
      </Pressable>
      {!!error && <Text accessibilityRole="alert" style={{color:C.danger,fontSize:12,maxWidth:160}}>{error}</Text>}
    </View>
  );
}
