// frontend/app/profile.tsx
import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, TouchableOpacity,
  ScrollView, Alert, ActivityIndicator
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { authAPI, contentAPI, storage } from '../services/api';
import { translate, Lang } from '../i18n/translations';
import AsyncStorage from '@react-native-async-storage/async-storage';

const LANGUAGES: { key: Lang; native: string }[] = [
  { key: 'English', native: 'English' },
  { key: 'Hindi',   native: 'हिन्दी' },
  { key: 'Tamil',   native: 'தமிழ்' },
  { key: 'Telugu',  native: 'తెలుగు' },
  { key: 'Odia',    native: 'ଓଡ଼ିଆ' },
];

const ROLES   = ['Operator', 'Electrician', 'Blaster', 'Loader', 'Maintenance'];
const SHIFTS  = ['Morning', 'Afternoon', 'Night'];

export default function ProfileScreen() {
  const router = useRouter();
  const [user, setUser]         = useState<any>(null);
  const [lang, setLang]         = useState<Lang>('English');
  const [guideline, setGuideline] = useState('');
  const [saving, setSaving]     = useState(false);
  const [loading, setLoading]   = useState(true);

  const T = (k: string) => translate(lang, k);

  useEffect(() => {
    (async () => {
      try {
        const saved = await storage.getUser();
        if (saved) { setUser(saved); setLang((saved.preferred_lang as Lang) || 'English'); }

        const [meRes, guideRes] = await Promise.all([
          authAPI.me(),
          contentAPI.get('dgms_guideline', saved?.preferred_lang || 'English'),
        ]);
        if (meRes.success) {
          setUser(meRes.user);
          setLang((meRes.user.preferred_lang as Lang) || 'English');
        }
        if (guideRes.success && guideRes.content.length) {
          setGuideline(guideRes.content[0].content);
        }
      } catch (err: any) {
        console.log('Profile load:', err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleLanguageChange = async (newLang: Lang) => {
    setSaving(true);
    try {
      await authAPI.updateLanguage(newLang);
      setLang(newLang);
      // Update stored user
      const updated = { ...user, preferred_lang: newLang };
      setUser(updated);
      const storedToken = await AsyncStorage.getItem('token');
      if (storedToken) await storage.saveAuth(storedToken, updated);
      // Reload guideline in new lang
      const res = await contentAPI.get('dgms_guideline', newLang);
      if (res.success && res.content.length) setGuideline(res.content[0].content);
      Alert.alert('✅', `${T('select_language')}: ${newLang}`);
    } catch (err: any) {
      Alert.alert(T('error'), err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await storage.clear();
    router.replace('/login' as any);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{T('my_profile')}</Text>
        <TouchableOpacity style={styles.signOutBtn} onPress={handleLogout}>
          <MaterialCommunityIcons name="logout" size={16} color="#ef4444" />
          <Text style={styles.signOutText}>{T('sign_out')}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Profile card */}
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <MaterialCommunityIcons name="account" size={52} color="#fff" />
          </View>
          <Text style={styles.userName}>{user?.name}</Text>
          <Text style={styles.userEmail}>{user?.email}</Text>
          <View style={styles.metaRow}>
            <View style={styles.metaBadge}>
              <MaterialCommunityIcons name="hard-hat" size={13} color="#93c5fd" />
              <Text style={styles.metaText}>WORKER</Text>
            </View>
            {user?.supervisor_name && (
              <View style={styles.metaBadge}>
                <MaterialCommunityIcons name="account-tie" size={13} color="#93c5fd" />
                <Text style={styles.metaText}>{user.supervisor_name}</Text>
              </View>
            )}
          </View>
        </View>

        {/* Language Selection — persisted to DB */}
        <Text style={styles.sectionTitle}>
          <MaterialCommunityIcons name="translate" size={14} color="#94a3b8" /> {T('select_language')}
        </Text>
        <View style={styles.listCard}>
          {LANGUAGES.map(({ key, native }) => (
            <TouchableOpacity
              key={key}
              style={styles.listItem}
              onPress={() => handleLanguageChange(key)}
              disabled={saving}
            >
              <View>
                <Text style={[styles.listMain, lang === key && styles.listActive]}>{key}</Text>
                <Text style={styles.listNative}>{native}</Text>
              </View>
              {lang === key && (
                saving
                  ? <ActivityIndicator size="small" color="#2563eb" />
                  : <MaterialCommunityIcons name="check-circle" size={20} color="#2563eb" />
              )}
            </TouchableOpacity>
          ))}
        </View>

        {/* Shift Info */}
        <Text style={styles.sectionTitle}>
          <MaterialCommunityIcons name="clock-outline" size={14} color="#94a3b8" /> {T('shift_timing')}
        </Text>
        <View style={styles.chipRow}>
          {SHIFTS.map(s => (
            <View key={s} style={[styles.chip, s === 'Morning' && styles.chipActive]}>
              <Text style={[styles.chipText, s === 'Morning' && styles.chipTextActive]}>{s}</Text>
            </View>
          ))}
        </View>

        {/* DGMS Guideline */}
        {guideline ? (
          <View style={styles.dgmsCard}>
            <View style={styles.dgmsHeader}>
              <MaterialCommunityIcons name="information" size={22} color="#2563eb" />
              <Text style={styles.dgmsTitle}>{T('dgms_title')}</Text>
            </View>
            <Text style={styles.dgmsText}>{guideline}</Text>
          </View>
        ) : null}
      </ScrollView>

      {/* Bottom tab */}
      <View style={styles.bottomTab}>
        <Tab icon="home-outline"         label={T('tab_home')}      onPress={() => router.push('/worker' as any)} />
        <Tab icon="clipboard-check-outline" label={T('tab_checklist')} onPress={() => router.push('/checklist' as any)} />
        <Tab icon="shield-outline"       label={T('tab_report')}    onPress={() => router.push('/report' as any)} />
        <Tab icon="account"              label={T('tab_profile')}   active onPress={() => {}} />
      </View>
    </SafeAreaView>
  );
}

const Tab = ({ icon, label, active, onPress }: any) => (
  <TouchableOpacity style={styles.tabItem} onPress={onPress}>
    <MaterialCommunityIcons name={icon} size={24} color={active ? '#2563eb' : '#64748b'} />
    <Text style={[styles.tabLabel, active && styles.tabActive]}>{label}</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  center:       { flex: 1, justifyContent: 'center', alignItems: 'center' },
  container:    { flex: 1, backgroundColor: '#f8fafc' },
  header:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, paddingTop: 50, backgroundColor: '#fff' },
  headerTitle:  { fontSize: 24, fontWeight: 'bold', color: '#1e293b' },
  signOutBtn:   { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff1f2', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, gap: 5 },
  signOutText:  { color: '#ef4444', fontWeight: 'bold', fontSize: 12 },
  scroll:       { padding: 20, paddingBottom: 100 },
  profileCard:  { backgroundColor: '#0f172a', borderRadius: 28, padding: 28, alignItems: 'center', marginBottom: 22 },
  avatar:       { width: 78, height: 78, borderRadius: 39, backgroundColor: 'rgba(255,255,255,0.12)', justifyContent: 'center', alignItems: 'center', marginBottom: 14 },
  userName:     { color: '#fff', fontSize: 22, fontWeight: 'bold' },
  userEmail:    { color: '#475569', fontSize: 13, marginTop: 4 },
  metaRow:      { flexDirection: 'row', gap: 8, marginTop: 14 },
  metaBadge:    { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.07)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, gap: 5 },
  metaText:     { color: '#93c5fd', fontSize: 11, fontWeight: 'bold' },
  sectionTitle: { fontSize: 11, fontWeight: 'bold', color: '#94a3b8', marginBottom: 10, marginTop: 20, letterSpacing: 0.8 },
  listCard:     { backgroundColor: '#fff', borderRadius: 20, overflow: 'hidden', elevation: 2 },
  listItem:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  listMain:     { fontSize: 15, color: '#475569', fontWeight: '500' },
  listActive:   { color: '#1e293b', fontWeight: 'bold' },
  listNative:   { fontSize: 12, color: '#94a3b8', marginTop: 2 },
  chipRow:      { flexDirection: 'row', gap: 10 },
  chip:         { paddingHorizontal: 18, paddingVertical: 10, backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#e2e8f0', elevation: 1 },
  chipActive:   { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  chipText:     { fontWeight: 'bold', color: '#64748b', fontSize: 13 },
  chipTextActive: { color: '#fff' },
  dgmsCard:     { backgroundColor: '#eff6ff', borderRadius: 22, padding: 18, marginTop: 22, borderWidth: 1, borderColor: '#dbeafe' },
  dgmsHeader:   { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  dgmsTitle:    { color: '#1e40af', fontWeight: 'bold', fontSize: 13 },
  dgmsText:     { color: '#2563eb', lineHeight: 22, fontSize: 13 },
  bottomTab:    { position: 'absolute', bottom: 0, left: 0, right: 0, height: 80, backgroundColor: '#fff', flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#e2e8f0', paddingBottom: 10 },
  tabItem:      { flex: 1, justifyContent: 'center', alignItems: 'center' },
  tabLabel:     { fontSize: 10, color: '#64748b', marginTop: 3 },
  tabActive:    { color: '#2563eb', fontWeight: 'bold' },
});
