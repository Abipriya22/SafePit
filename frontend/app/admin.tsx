// frontend/app/admin.tsx
import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, TouchableOpacity,
  ScrollView, TextInput, Alert, ActivityIndicator, RefreshControl
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { contentAPI, reportAPI, checklistAPI, storage } from '../services/api';
import { translate, Lang } from '../i18n/translations';
import { useFocusEffect } from '@react-navigation/native';

const LANGS: Lang[] = ['English', 'Hindi', 'Tamil', 'Telugu', 'Odia'];
const JOB_ROLES = ['all', 'Electrician', 'Driller', 'Blaster', 'Loader', 'Maintenance', 'Operator'];

export default function AdminDashboard() {
  const router = useRouter();
  const [lang, setLang]           = useState<Lang>('English');
  const [activeTab, setActiveTab] = useState('UPLOAD');

  // Stats
  const [stats, setStats] = useState({ active_workers: 0, open_reports: 0, active_sos: 0, total_incidents: 0 });

  // Upload form state
  const [uploadLang, setUploadLang]     = useState<Lang>('English');
  const [statement, setStatement]       = useState('');
  const [tipText, setTipText]           = useState('');
  const [guideTitle, setGuideTitle]     = useState('');
  const [guideContent, setGuideContent] = useState('');
  const [uploading, setUploading]       = useState<string | null>(null);

  // Task form state
  const [taskDesc, setTaskDesc]   = useState('');
  const [taskRole, setTaskRole]   = useState('all');

  // History
  const [reports, setReports]     = useState<any[]>([]);
  const [tasks, setTasks]         = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading]     = useState(true);

  const T = (k: string) => translate(lang, k);

  const load = useCallback(async () => {
    try {
      const saved = await storage.getUser();
      if (saved?.preferred_lang) setLang(saved.preferred_lang as Lang);

      const [statsRes, reportsRes, tasksRes] = await Promise.all([
        contentAPI.getStats(),
        reportAPI.getAll(),
        checklistAPI.getAllTasks(),
      ]);

      if (statsRes.success)   setStats(statsRes.stats);
      if (reportsRes.success) setReports(reportsRes.reports);
      if (tasksRes.success)   setTasks(tasksRes.tasks);
    } catch (err: any) {
      console.log('Admin load:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const handleLogout = async () => {
    await storage.clear();
    router.replace('/login' as any);
  };

  const upload = async (type: string) => {
    setUploading(type);
    try {
      if (type === 'statement') {
        if (!statement.trim()) { Alert.alert(T('error'), T('required')); return; }
        await contentAPI.create({ type: 'positive_statement', content: statement.trim(), lang: uploadLang });
        setStatement('');
      } else if (type === 'tip') {
        if (!tipText.trim()) { Alert.alert(T('error'), T('required')); return; }
        await contentAPI.create({ type: 'safety_tip', content: tipText.trim(), lang: uploadLang });
        setTipText('');
      } else if (type === 'guideline') {
        if (!guideTitle.trim() || !guideContent.trim()) { Alert.alert(T('error'), T('required')); return; }
        await contentAPI.create({ type: 'dgms_guideline', title: guideTitle.trim(), content: guideContent.trim(), lang: uploadLang });
        setGuideTitle(''); setGuideContent('');
      } else if (type === 'task') {
        if (!taskDesc.trim()) { Alert.alert(T('error'), T('required')); return; }
        await checklistAPI.createTask({
          task_description: taskDesc.trim(),
          role_target: taskRole,
          shift_target: 'All',
        });
        setTaskDesc('');
        setTaskRole('all');
        load();
      }
      Alert.alert('✅', 'Content updated.');
    } catch (err: any) {
      Alert.alert(T('error'), err.message);
    } finally {
      setUploading(null);
    }
  };

  const handleDeleteTask = async (id: number) => {
    const confirmed = window.confirm('Remove this checklist task?');
    if (!confirmed) return;
    try {
      await checklistAPI.deleteTask(id);
      setTasks(prev => prev.filter(t => t.checklist_id !== id));
    } catch (err: any) {
      Alert.alert(T('error'), err.message);
    }
  };

  const sevColor = (s: string) =>
    s === 'CRITICAL' ? '#ef4444' : s === 'HIGH' ? '#f97316' : s === 'MEDIUM' ? '#f59e0b' : '#22c55e';

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={{ marginTop: 12, color: '#64748b' }}>{T('loading')}</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>{T('admin_panel')}</Text>
          <Text style={styles.headerSub}>Control & Management</Text>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity onPress={() => router.push('/admin_profile' as any)}>
            <MaterialCommunityIcons name="account-circle" size={36} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <MaterialCommunityIcons name="logout" size={20} color="#f87171" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Stats bar */}
      <View style={styles.statsBar}>
        <StatPill label="Workers"  value={stats.active_workers}  color="#3b82f6" />
        <StatPill label="Reports"  value={stats.open_reports}    color="#f97316" />
        <StatPill label="SOS"      value={stats.active_sos}      color="#ef4444" />
        <StatPill label="Total"    value={stats.total_incidents}  color="#64748b" />
      </View>

      {/* Tabs */}
      <View style={styles.tabBar}>
        {(['UPLOAD', 'TASKS', 'HISTORY'] as const).map(key => (
          <TouchableOpacity key={key}
            onPress={() => { setActiveTab(key); if (key !== 'UPLOAD') load(); }}
            style={[styles.tab, activeTab === key && styles.activeTab]}>
            <Text style={[styles.tabText, activeTab === key && styles.activeTabText]}>
              {key === 'UPLOAD' ? T('upload_content') : key === 'TASKS' ? 'CHECKLIST' : T('incident_history')}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
      >
        {/* ── UPLOAD TAB ── */}
        {activeTab === 'UPLOAD' && (
          <View>
            <View style={styles.langRow}>
              <Text style={styles.langLabel}>Upload Language:</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {LANGS.map(l => (
                  <TouchableOpacity key={l} style={[styles.langChip, uploadLang === l && styles.langChipActive]}
                    onPress={() => setUploadLang(l)}>
                    <Text style={[styles.langChipText, uploadLang === l && styles.langChipTextActive]}>{l}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            <UploadCard
              icon="comment-quote-outline" iconColor="#2563eb"
              title={T('positive_stmt')}
              placeholder="Example: Safety first, work second..."
              value={statement} onChange={setStatement}
              onPress={() => upload('statement')}
              loading={uploading === 'statement'}
              btnLabel={T('update')}
            />

            <UploadCard
              icon="lightbulb-outline" iconColor="#f59e0b"
              title={T('safety_tip_lbl')}
              placeholder="Example: Always wear PPE before entering..."
              value={tipText} onChange={setTipText}
              onPress={() => upload('tip')}
              loading={uploading === 'tip'}
              btnColor="#f59e0b"
              btnLabel={T('add')}
            />

            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <MaterialCommunityIcons name="file-document-outline" size={20} color="#2563eb" />
                <Text style={styles.cardTitle}>{T('dgms_guideline')}</Text>
              </View>
              <TextInput style={styles.input}
                placeholder="Guideline title..." placeholderTextColor="#94a3b8"
                value={guideTitle} onChangeText={setGuideTitle} />
              <TextInput style={[styles.input, styles.textArea, { marginTop: 10 }]}
                placeholder="Regulatory safety content..." placeholderTextColor="#94a3b8"
                multiline value={guideContent} onChangeText={setGuideContent} />
              <TouchableOpacity style={styles.updateBtn}
                onPress={() => upload('guideline')} disabled={uploading === 'guideline'}>
                {uploading === 'guideline'
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={styles.updateBtnText}>{T('update')}</Text>}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ── TASKS TAB ── */}
        {activeTab === 'TASKS' && (
          <View>
            {/* Add new task */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <MaterialCommunityIcons name="clipboard-plus-outline" size={20} color="#2563eb" />
                <Text style={styles.cardTitle}>Add Checklist Task</Text>
              </View>

              {/* Role picker */}
              <Text style={styles.langLabel}>Target Role:</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12, marginTop: 6 }}>
                  {JOB_ROLES.map(r => (
                    <TouchableOpacity
                      key={r}
                      style={[styles.langChip, taskRole === r && styles.langChipActive]}
                      onPress={() => setTaskRole(r)}
                    >
                      <Text style={[styles.langChipText, taskRole === r && styles.langChipTextActive]}>
                        {r === 'all' ? 'All Workers' : r}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>

              <TextInput style={[styles.input, styles.textArea]}
                placeholder="Task description (e.g. Check machine oil and fuel levels...)"
                placeholderTextColor="#94a3b8"
                multiline value={taskDesc} onChangeText={setTaskDesc} />
              <TouchableOpacity style={styles.updateBtn}
                onPress={() => upload('task')} disabled={uploading === 'task'}>
                {uploading === 'task'
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={styles.updateBtnText}>ADD TASK</Text>}
              </TouchableOpacity>
            </View>

            {/* Existing tasks */}
            <Text style={styles.sectionLabel}>EXISTING TASKS ({tasks.length})</Text>
            {tasks.length === 0
              ? <Text style={styles.emptyText}>No tasks yet.</Text>
              : tasks.map(t => (
                <View key={t.checklist_id} style={styles.taskRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.taskText}>{t.task_description}</Text>
                    <Text style={styles.taskMeta}>
                      {t.role_target?.toUpperCase()} • {t.shift_target} • By {t.created_by_name}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => handleDeleteTask(t.checklist_id)} style={styles.deleteBtn}>
                    <MaterialCommunityIcons name="trash-can-outline" size={18} color="#ef4444" />
                  </TouchableOpacity>
                </View>
              ))
            }
          </View>
        )}

        {/* ── HISTORY TAB ── */}
        {activeTab === 'HISTORY' && (
          <View>
            <Text style={styles.sectionLabel}>
              {T('incident_history')} ({reports.length})
            </Text>
            {reports.length === 0 ? (
              <View style={styles.emptyBox}>
                <MaterialCommunityIcons name="clipboard-outline" size={44} color="#cbd5e1" />
                <Text style={styles.emptyText}>{T('no_reports')}</Text>
              </View>
            ) : (
              reports.map(r => (
                <View key={r.report_id} style={[styles.histCard, { borderLeftColor: sevColor(r.severity) }]}>
                  <View style={styles.histTop}>
                    <Text style={[styles.histSev, { color: sevColor(r.severity) }]}>{r.severity}</Text>
                    <Text style={[styles.histStatus, {
                      color: r.status === 'RESOLVED' ? '#22c55e' : '#ef4444'
                    }]}>{r.status}</Text>
                  </View>
                  <Text style={styles.histDesc} numberOfLines={2}>{r.description}</Text>
                  <Text style={styles.histMeta}>
                    {r.reporter_name} • {r.location} • {new Date(r.created_at).toLocaleDateString()}
                  </Text>
                </View>
              ))
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const UploadCard = ({ icon, iconColor, title, placeholder, value, onChange, onPress, loading, btnColor = '#2563eb', btnLabel }: any) => (
  <View style={styles.card}>
    <View style={styles.cardHeader}>
      <MaterialCommunityIcons name={icon} size={20} color={iconColor} />
      <Text style={styles.cardTitle}>{title}</Text>
    </View>
    <TextInput style={[styles.input, styles.textArea]}
      placeholder={placeholder} placeholderTextColor="#94a3b8"
      multiline value={value} onChangeText={onChange} />
    <TouchableOpacity style={[styles.updateBtn, { backgroundColor: btnColor }]}
      onPress={onPress} disabled={loading}>
      {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.updateBtnText}>{btnLabel}</Text>}
    </TouchableOpacity>
  </View>
);

const StatPill = ({ label, value, color }: any) => (
  <View style={[styles.statPill, { borderLeftColor: color }]}>
    <Text style={[styles.statValue, { color }]}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  center:          { flex: 1, justifyContent: 'center', alignItems: 'center' },
  container:       { flex: 1, backgroundColor: '#f8fafc' },
  header:          { backgroundColor: '#0f172a', padding: 22, paddingTop: 55, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitle:     { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  headerSub:       { color: '#475569', fontSize: 12, marginTop: 2 },
  headerRight:     { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logoutBtn:       { backgroundColor: 'rgba(255,255,255,0.08)', padding: 8, borderRadius: 12 },
  statsBar:        { flexDirection: 'row', backgroundColor: '#fff', paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  statPill:        { flex: 1, alignItems: 'center', borderLeftWidth: 3, paddingLeft: 4 },
  statValue:       { fontSize: 17, fontWeight: 'bold' },
  statLabel:       { fontSize: 9, color: '#94a3b8', fontWeight: '600', marginTop: 1 },
  tabBar:          { flexDirection: 'row', backgroundColor: '#fff', elevation: 2 },
  tab:             { flex: 1, paddingVertical: 14, alignItems: 'center' },
  activeTab:       { borderBottomWidth: 3, borderBottomColor: '#2563eb' },
  tabText:         { color: '#94a3b8', fontWeight: 'bold', fontSize: 11 },
  activeTabText:   { color: '#2563eb' },
  scroll:          { padding: 16, paddingBottom: 40 },
  langRow:         { flexDirection: 'row', alignItems: 'center', marginBottom: 14, gap: 10 },
  langLabel:       { fontSize: 12, color: '#64748b', fontWeight: '600', flexShrink: 0, marginBottom: 4 },
  langChip:        { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, backgroundColor: '#f1f5f9', marginRight: 8 },
  langChipActive:  { backgroundColor: '#2563eb' },
  langChipText:    { fontSize: 12, color: '#64748b', fontWeight: '600' },
  langChipTextActive: { color: '#fff' },
  card:            { backgroundColor: '#fff', borderRadius: 20, padding: 16, marginBottom: 14, elevation: 2 },
  cardHeader:      { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  cardTitle:       { fontSize: 14, fontWeight: 'bold', color: '#1e293b' },
  input:           { backgroundColor: '#f8fafc', borderRadius: 12, padding: 13, fontSize: 14, color: '#1e293b', borderWidth: 1, borderColor: '#f1f5f9' },
  textArea:        { minHeight: 80, textAlignVertical: 'top' },
  updateBtn:       { backgroundColor: '#2563eb', marginTop: 12, padding: 13, borderRadius: 12, alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  updateBtnText:   { color: '#fff', fontWeight: 'bold' },
  sectionLabel:    { fontSize: 11, fontWeight: 'bold', color: '#94a3b8', letterSpacing: 1, marginBottom: 12, marginTop: 4 },
  emptyText:       { color: '#94a3b8', textAlign: 'center', marginTop: 20, fontSize: 14 },
  emptyBox:        { alignItems: 'center', paddingTop: 40 },
  taskRow:         { backgroundColor: '#fff', borderRadius: 16, padding: 14, marginBottom: 8, flexDirection: 'row', alignItems: 'center', elevation: 1 },
  taskText:        { fontSize: 13, fontWeight: '600', color: '#1e293b' },
  taskMeta:        { fontSize: 10, color: '#94a3b8', marginTop: 4 },
  deleteBtn:       { padding: 6, backgroundColor: '#fef2f2', borderRadius: 10 },
  histCard:        { backgroundColor: '#fff', borderRadius: 15, padding: 13, marginBottom: 9, borderLeftWidth: 4, elevation: 1 },
  histTop:         { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  histSev:         { fontSize: 10, fontWeight: 'bold' },
  histStatus:      { fontSize: 10, fontWeight: 'bold' },
  histDesc:        { fontSize: 13, fontWeight: '600', color: '#1e293b' },
  histMeta:        { fontSize: 11, color: '#94a3b8', marginTop: 5 },
});