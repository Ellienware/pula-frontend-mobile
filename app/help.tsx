import { router, Stack } from 'expo-router';
import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { colors, fontSize, spacing } from '../constants/theme';
import { FAQ, SCAM_TIPS } from '../lib/guideContent';
import { hasSupportContact, parseSupportContact } from '../lib/support';

const CONTACT = parseSupportContact(process.env.EXPO_PUBLIC_SUPPORT_EMAIL, process.env.EXPO_PUBLIC_SUPPORT_PHONE);

/** Help centre: answers, scam tips, and a contact line that only appears when one has really been configured. */
export default function HelpScreen() {
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: 'Help', headerStyle: { backgroundColor: colors.paper } }} />
      <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
        <Card>
          <Text style={styles.h}>Demo money only</Text>
          <Text style={styles.body}>PULA is not a bank. Payments, balances, refunds and payouts are simulated, and nothing moves in a real account.</Text>
        </Card>

        <Text style={styles.section} accessibilityRole="header">Common questions</Text>
        {FAQ.map((f) => {
          const on = openId === f.id;
          return (
            <Pressable key={f.id} onPress={() => setOpenId(on ? null : f.id)} accessibilityRole="button" accessibilityState={{ expanded: on }}>
              <Card>
                <Text style={styles.q}>{on ? '▾ ' : '▸ '}{f.question}</Text>
                {on ? <Text style={styles.body}>{f.answer}</Text> : null}
              </Card>
            </Pressable>
          );
        })}

        <Text style={styles.section} accessibilityRole="header">Spotting scams</Text>
        <Card>
          {SCAM_TIPS.map((t) => <Text key={t.id} style={styles.body}>• {t.tip}</Text>)}
          <Button label="Check a message in ScamShield" variant="secondary" onPress={() => router.push('/money/scam')} style={{ marginTop: spacing[3] }} />
        </Card>

        <Text style={styles.section} accessibilityRole="header">Shortcuts</Text>
        <View style={styles.row}>
          <Button label="Refunds" variant="secondary" onPress={() => router.push('/refunds')} />
          <Button label="Receipts" variant="secondary" onPress={() => router.push('/ride/receipts')} />
        </View>

        <Text style={styles.section} accessibilityRole="header">Contact</Text>
        <Card>
          {hasSupportContact(CONTACT) ? (
            <>
              {CONTACT.email ? <Text style={styles.link} accessibilityRole="link" onPress={() => void Linking.openURL(`mailto:${CONTACT.email}`)}>Email: {CONTACT.email}</Text> : null}
              {CONTACT.phone ? <Text style={styles.link} accessibilityRole="link" onPress={() => void Linking.openURL(`tel:${CONTACT.phone!.replace(/[^+0-9]/g, '')}`)}>Phone: {CONTACT.phone}</Text> : null}
            </>
          ) : (
            <Text style={styles.body}>Support contact details have not been set up for this version of PULA yet. Please check the questions above.</Text>
          )}
        </Card>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  content: { padding: spacing[5], gap: spacing[3], paddingBottom: spacing[16] },
  h: { fontSize: fontSize.md, fontWeight: '700', color: colors.ink, marginBottom: spacing[1] },
  section: { fontSize: fontSize.md, fontWeight: '700', color: colors.ink, marginTop: spacing[3] },
  q: { fontSize: fontSize.md, fontWeight: '600', color: colors.ink },
  body: { fontSize: fontSize.sm, color: colors.ink, lineHeight: 20, marginTop: spacing[1] },
  link: { fontSize: fontSize.sm, color: '#1f7a1e', textDecorationLine: 'underline', paddingVertical: spacing[2] },
  row: { flexDirection: 'row', gap: spacing[2], flexWrap: 'wrap' },
});
