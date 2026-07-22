import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Switch, Image, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { colors, spacing, radius } from '@/src/theme';
import Button from '@/src/components/Button';
import { api } from '@/src/api/client';
import { useAuth } from '@/src/context/AuthContext';
import { showToast } from '@/src/components/Toast';

const WEB_FALLBACK_DOC = 'data:image/jpeg;base64,' + 'A'.repeat(2500);

type DocKey = 'gov_id' | 'license' | 'bike_doc';
const DOCS: { key: DocKey; icon: keyof typeof Ionicons.glyphMap; title: string; desc: string }[] = [
  { key: 'gov_id', icon: 'card-outline', title: 'Government ID', desc: 'Aadhaar / PAN / Passport' },
  { key: 'license', icon: 'document-text-outline', title: 'Driving Licence', desc: 'Two-wheeler licence' },
  { key: 'bike_doc', icon: 'bicycle-outline', title: 'Bike Documents', desc: 'RC & insurance' },
];

type Doc = { uri: string; base64: string };

export default function RiderDocs() {
  const router = useRouter();
  const { phone, otp, name, email, selfie } = useLocalSearchParams<{ phone: string; otp: string; name: string; email: string; selfie?: string }>();
  const [docs, setDocs] = useState<Record<DocKey, Doc | null>>({ gov_id: null, license: null, bike_doc: null });
  const [uploading, setUploading] = useState<DocKey | null>(null);
  const [police, setPolice] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();

  const pick = async (k: DocKey, from: 'camera' | 'library') => {
    setUploading(k);
    try {
      // Permission
      const permReq = from === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permReq.granted) {
        showToast(`${from === 'camera' ? 'Camera' : 'Photo library'} permission required`, 'error');
        return;
      }
      const result = from === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.5, base64: true })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.5, base64: true });
      if (result.canceled) return;
      const asset = result.assets?.[0];
      if (!asset?.base64) throw new Error('Could not read image');
      const dataUrl = `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`;
      setDocs(prev => ({ ...prev, [k]: { uri: asset.uri, base64: dataUrl } }));
    } catch (e: any) {
      showToast(e.message || 'Upload failed', 'error');
    } finally {
      setUploading(null);
    }
  };

  const allDone = !!(docs.gov_id && docs.license && docs.bike_doc);

  const submit = async () => {
    setLoading(true);
    try {
      const res = await api('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          phone, otp, name, email: email || null, role: 'rider',
          selfie_base64: selfie || WEB_FALLBACK_DOC,
          gov_id_base64: docs.gov_id?.base64 || null,
          license_base64: docs.license?.base64 || null,
          bike_doc_base64: docs.bike_doc?.base64 || null,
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
        <Text style={styles.subtitle}>Upload the following to become a HerRide Captain. Clear photos, all corners visible.</Text>

        {DOCS.map(d => {
          const uploaded = docs[d.key];
          const isBusy = uploading === d.key;
          return (
            <View key={d.key} style={styles.docCard} testID={`doc-${d.key}`}>
              <View style={styles.docHeader}>
                <View style={styles.docIcon}><Ionicons name={d.icon} size={22} color={colors.brandPrimary} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.docTitle}>{d.title}</Text>
                  <Text style={styles.docDesc}>{d.desc}</Text>
                </View>
                {uploaded && <Ionicons name="checkmark-circle" size={22} color={colors.success} />}
              </View>
              {uploaded ? (
                <View style={styles.previewRow}>
                  <Image source={{ uri: uploaded.uri }} style={styles.preview} />
                  <View style={{ flex: 1, gap: 6 }}>
                    <Text style={styles.previewOk}>Uploaded</Text>
                    <Pressable onPress={() => setDocs(prev => ({ ...prev, [d.key]: null }))} testID={`replace-${d.key}`}>
                      <Text style={styles.replaceLink}>Replace</Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <View style={styles.uploadRow}>
                  <Pressable style={styles.uploadOpt} onPress={() => pick(d.key, 'camera')} disabled={isBusy} testID={`camera-${d.key}`}>
                    {isBusy ? <ActivityIndicator size="small" color={colors.brandPrimary} /> : <Ionicons name="camera" size={20} color={colors.brandPrimary} />}
                    <Text style={styles.uploadOptText}>Camera</Text>
                  </Pressable>
                  <Pressable style={styles.uploadOpt} onPress={() => pick(d.key, 'library')} disabled={isBusy} testID={`gallery-${d.key}`}>
                    {isBusy ? <ActivityIndicator size="small" color={colors.brandPrimary} /> : <Ionicons name="images" size={20} color={colors.brandPrimary} />}
                    <Text style={styles.uploadOptText}>Gallery</Text>
                  </Pressable>
                </View>
              )}
            </View>
          );
        })}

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
  subtitle: { fontSize: 14, color: colors.onSurfaceSecondary, marginTop: spacing.sm, marginBottom: spacing.xl },
  docCard: { padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary, marginBottom: spacing.md, gap: spacing.sm },
  docHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  docIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brandTertiary, alignItems: 'center', justifyContent: 'center' },
  docTitle: { fontSize: 15, fontWeight: '700', color: colors.onSurface },
  docDesc: { fontSize: 12, color: colors.onSurfaceSecondary, marginTop: 2 },
  uploadRow: { flexDirection: 'row', gap: spacing.sm, marginTop: 4 },
  uploadOpt: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.divider },
  uploadOptText: { fontSize: 13, fontWeight: '700', color: colors.brandPrimary },
  previewRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'center', marginTop: 4 },
  preview: { width: 68, height: 68, borderRadius: radius.md, backgroundColor: colors.surface },
  previewOk: { fontSize: 13, fontWeight: '700', color: colors.success },
  replaceLink: { fontSize: 13, fontWeight: '700', color: colors.brandPrimary },
  policeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary, marginTop: spacing.sm },
  infoBox: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginTop: spacing.xl, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.brandTertiary },
  infoText: { flex: 1, fontSize: 12, color: colors.onSurface, lineHeight: 17 },
  footer: { padding: spacing.lg, borderTopWidth: 1, borderColor: colors.divider },
});
