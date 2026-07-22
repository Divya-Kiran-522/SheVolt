import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Switch } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, radius } from '@/src/theme';
import Button from '@/src/components/Button';
import { api } from '@/src/api/client';
import { useAuth } from '@/src/context/AuthContext';
import { showToast } from '@/src/components/Toast';

const MOCK_DOC = 'data:image/jpeg;base64,' + 'iVBORw0KGgo'.repeat(30);

type DocKey = 'gov_id' | 'license' | 'bike_doc';
const DOCS: { key: DocKey; icon: keyof typeof Ionicons.glyphMap; title: string; desc: string }[] = [
  { key: 'gov_id', icon: 'card-outline', title: 'Government ID', desc: 'Aadhaar / PAN / Passport' },
  { key: 'license', icon: 'document-text-outline', title: 'Driving Licence', desc: 'Two-wheeler licence' },
  { key: 'bike_doc', icon: 'bicycle-outline', title: 'Bike Documents', desc: 'RC & insurance' },
];

export default function RiderDocs() {
  const router = useRouter();
  const { phone, otp, name, email, selfie } = useLocalSearchParams<{ phone: string; otp: string; name: string; email: string; selfie?: string }>();
  const [uploaded, setUploaded] = useState<Record<DocKey, boolean>>({ gov_id: false, license: false, bike_doc: false });
  const [police, setPolice] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();

  const upload = (k: DocKey) => setUploaded({ ...uploaded, [k]: true });
  const allDone = uploaded.gov_id && uploaded.license && uploaded.bike_doc;

  const submit = async () => {
    setLoading(true);
    try {
      const res = await api('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          phone, otp, name, email: email || null, role: 'rider',
          selfie_base64: selfie || MOCK_DOC,
          gov_id_base64: uploaded.gov_id ? MOCK_DOC : null,
          license_base64: uploaded.license ? MOCK_DOC : null,
          bike_doc_base64: uploaded.bike_doc ? MOCK_DOC : null,
          police_verified: police,
        }),
      });
      await login(res.token, res.user);
      showToast('Rider profile verified 🎉', 'success');
    } catch (e: any) {
      showToast(e.message || 'Registration failed', 'error');
    } finally { setLoading(false); }
  };

  return (
    <SafeAreaView style={styles.container}>
      <Pressable style={styles.back} onPress={() => router.back()} testID="back-btn">
        <Ionicons name="chevron-back" size={26} color={colors.onSurface} />
      </Pressable>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40 }}>
        <Text style={styles.stepTag}>Step 2 of 2</Text>
        <Text style={styles.title}>Verify your documents</Text>
        <Text style={styles.subtitle}>Upload the following to become a HerRide Captain.</Text>

        {DOCS.map(d => (
          <View key={d.key} style={styles.docCard} testID={`doc-${d.key}`}>
            <View style={styles.docIcon}><Ionicons name={d.icon} size={22} color={colors.brandPrimary} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.docTitle}>{d.title}</Text>
              <Text style={styles.docDesc}>{d.desc}</Text>
            </View>
            {uploaded[d.key] ? (
              <View style={styles.doneBadge}>
                <Ionicons name="checkmark-circle" size={22} color={colors.success} />
              </View>
            ) : (
              <Pressable style={styles.uploadBtn} onPress={() => upload(d.key)} testID={`upload-${d.key}`}>
                <Text style={styles.uploadText}>Upload</Text>
              </Pressable>
            )}
          </View>
        ))}

        <View style={styles.policeRow} testID="police-toggle">
          <View style={styles.docIcon}><Ionicons name="shield-outline" size={22} color={colors.brandPrimary} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.docTitle}>Police Verification</Text>
            <Text style={styles.docDesc}>I have a valid police clearance certificate</Text>
          </View>
          <Switch value={police} onValueChange={setPolice} trackColor={{ true: colors.brandPrimary, false: colors.borderStrong }} />
        </View>

        <View style={styles.infoBox}>
          <Ionicons name="information-circle" size={18} color={colors.brandPrimary} />
          <Text style={styles.infoText}>Documents are auto-verified via AI in this demo. Real KYC happens post-signup.</Text>
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <Button testID="submit-rider-btn" title="Submit & Start Earning" onPress={submit} loading={loading} disabled={!allDone} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  back: { padding: spacing.md, marginLeft: spacing.sm },
  stepTag: { color: colors.brandPrimary, fontWeight: '700', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1 },
  title: { fontSize: 28, fontWeight: '800', color: colors.onSurface, marginTop: 6 },
  subtitle: { fontSize: 15, color: colors.onSurfaceSecondary, marginTop: spacing.sm, marginBottom: spacing.xl },
  docCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary, marginBottom: spacing.md },
  docIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brandTertiary, alignItems: 'center', justifyContent: 'center' },
  docTitle: { fontSize: 15, fontWeight: '700', color: colors.onSurface },
  docDesc: { fontSize: 12, color: colors.onSurfaceSecondary, marginTop: 2 },
  uploadBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.brandPrimary },
  uploadText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  doneBadge: { paddingHorizontal: 6 },
  policeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary, marginTop: spacing.sm },
  infoBox: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginTop: spacing.xl, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.brandTertiary },
  infoText: { flex: 1, fontSize: 12, color: colors.onSurface, lineHeight: 17 },
  footer: { padding: spacing.lg, borderTopWidth: 1, borderColor: colors.divider },
});
