// frontend/app/supervisor.tsx
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, TouchableOpacity,
  ScrollView, Alert, ActivityIndicator, RefreshControl
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { storage, sosAPI, reportAPI, checklistAPI, contentAPI } from '../services/api';
import { translate, Lang } from '../i18n/translations';
import { useFocusEffect } from '@react-navigation/native';

export default function SupervisorDashboard() {
  const router = useRouter();
  const [lang, setLang]           = useState<Lang>('English');
  const [activeTab, setActiveTab] = useState('OVERVIEW');
  const [stats, setStats]         = useState({ active_workers: 0, open_reports: 0, active_sos: 0, total_incidents: 0 });
  const [workers, setWorkers]     = useState<any[]>([]);
  const [alerts, setAlerts]       = useState<any[]>([]);
  const [reports, setReports]     = useState<any[]>([]);
  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const T = (k: string) => translate(lang, k);

  const load = useCallback(async () => {
    try {
      const saved = await storage.getUser();
      if (saved?.preferred_lang) setLang(saved.preferred_lang as Lang);

      const [statsRes, workersRes, alertsRes, reportsRes] = await Promise.all([
        contentAPI.getStats(),
        checklistAPI.getWorkersProgress(),
        sosAPI.getAlerts(),
        reportAPI.getAll(),
      ]);

      if (statsRes.success)   setStats(statsRes.stats);
      if (workersRes.success) setWorkers(workersRes.workers);
      if (alertsRes.success)  setAlerts(alertsRes.alerts);
      if (reportsRes.success) setReports(reportsRes.reports.slice(0, 15));
    } catch (err: any) {
      console.log('Supervisor load:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const handleAcknowledge = async (sosId: number) => {
    try {
      await sosAPI.acknowledge(sosId);
      Alert.alert('✅', T('acknowledge'));
      load();
    } catch (err: any) {
      Alert.alert(T('error'), err.message);
    }
  };

  const handleResolveReport = async (reportId: number) => {
    try {
      await reportAPI.updateStatus(reportId, 'RESOLVED');
      Alert.alert('✅', T('resolved'));
      load();
    } catch (err: any) {
      Alert.alert(T('error'), err.message);
    }
  };

  const handleLogout = async () => {
    await storage.clear();
    router.replace('/login' as any);
  };

  const activeSOSCount = alerts.filter(a => a.status === 'ACTIVE').length;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#3b82f6" />
        <Text style={styles.loadingText}>{T('loading')}</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.headerTitle}>{T('sup_dashboard')}</Text>
          <View style={styles.headerIcons}>
            <TouchableOpacity onPress={() => router.push('/supervisor_profile' as any)}>
              <MaterialCommunityIcons name="account-circle-outline" size={32} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
              <MaterialCommunityIcons name="logout" size={22} color="#f87171" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Tabs */}
        <View style={styles.tabs}>
          {(['OVERVIEW', 'WORKERS', 'ALERTS'] as const).map(key => (
            <TouchableOpacity key={key} onPress={() => setActiveTab(key)}
              style={[styles.tab, activeTab === key && styles.activeTab]}>
              <View style={styles.tabContent}>
                <Text style={[styles.tabText, activeTab === key && styles.activeTabText]}>
                  {key === 'OVERVIEW' ? T('overview') : key === 'WORKERS' ? T('workers') : T('alerts')}
                </Text>
                {key === 'ALERTS' && activeSOSCount > 0 && (
                  <View style={styles.badge}><Text style={styles.badgeText}>{activeSOSCount}</Text></View>
                )}
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
      >
        {/* OVERVIEW */}
        {activeTab === 'OVERVIEW' && (
          <View>
            {activeSOSCount > 0 && (
              <View style={styles.sosBanner}>
                <View style={styles.sosIconCircle}>
                  <MaterialCommunityIcons name="bell-outline" size={22} color="#fff" />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.sosBannerTitle}>EMERGENCY SOS ACTIVE</Text>
                  <Text style={styles.sosBannerSub}>
                    {activeSOSCount} worker{activeSOSCount > 1 ? 's' : ''} need immediate help
                  </Text>
                </View>
                <TouchableOpacity style={styles.viewBtn} onPress={() => setActiveTab('ALERTS')}>
                  <Text style={styles.viewBtnText}>View</Text>
                </TouchableOpacity>
              </View>
            )}

            <View style={styles.grid}>
              <StatCard icon="account-outline"        color="#3b82f6" value={stats.active_workers}  label="WORKERS"   dot="#22c55e" />
              <StatCard icon="clipboard-text-outline" color="#f97316" value={stats.open_reports}    label="OPEN RPT"  dot="#f59e0b" />
              <StatCard icon="bell-outline"           color="#ef4444" value={stats.active_sos}      label="SOS"       dot={stats.active_sos > 0 ? '#ef4444' : '#22c55e'} />
              <StatCard icon="file-document-outline"  color="#22c55e" value={stats.total_incidents} label="INCIDENTS" dot="#64748b" />
            </View>

            {reports.length > 0 && (
              <View>
                <Text style={styles.sectionLabel}>RECENT HAZARD REPORTS</Text>
                {reports.slice(0, 5).map(r => (
                  <ReportCard key={r.report_id} report={r}
                    onResolve={() => handleResolveReport(r.report_id)} />
                ))}
              </View>
            )}
          </View>
        )}

        {/* WORKERS */}
        {activeTab === 'WORKERS' && (
          <View>
            <Text style={styles.sectionLabel}>{workers.length} WORKERS ON SHIFT</Text>
            {workers.length === 0
              ? <Text style={styles.emptyText}>No workers found.</Text>
              : workers.map(w => <WorkerCard key={w.user_id} worker={w} />)
            }
          </View>
        )}

        {/* ALERTS */}
        {activeTab === 'ALERTS' && (
          <View>
            <Text style={styles.sectionLabel}>{alerts.length} SOS ALERTS</Text>
            {alerts.length === 0 ? (
              <View style={styles.allClear}>
                <MaterialCommunityIcons name="shield-check" size={50} color="#22c55e" />
                <Text style={styles.allClearText}>All clear! No active alerts.</Text>
              </View>
            ) : (
              alerts.map(a => (
                <AlertCard key={a.sos_id} alert={a}
                  onAcknowledge={() => handleAcknowledge(a.sos_id)}
                  T={T}
                />
              ))
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ── Sub-components ──────────────────────────────────

const StatCard = ({ icon, color, value, label, dot }: any) => (
  <View style={styles.statCard}>
    <View style={[styles.statIcon, { backgroundColor: color + '20' }]}>
      <MaterialCommunityIcons name={icon} size={24} color={color} />
    </View>
    <Text style={styles.statValue}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
    <View style={[styles.dot, { backgroundColor: dot, marginTop: 6 }]} />
  </View>
);

const WorkerCard = ({ worker }: any) => {
  const pct   = worker.percentage || 0;
  const color = pct === 100 ? '#22c55e' : pct >= 60 ? '#f97316' : '#ef4444';
  return (
    <View style={styles.workerCard}>
      <View style={styles.workerTop}>
        <View style={styles.workerAvatar}>
          <MaterialCommunityIcons name="account-outline" size={22} color="#94a3b8" />
        </View>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.workerName}>{worker.name}</Text>
          <Text style={styles.workerMeta}>WORKER • {worker.preferred_lang}</Text>
        </View>
        <View style={[styles.taskBadge, { backgroundColor: color + '20' }]}>
          <Text style={[styles.taskBadgeText, { color }]}>
            {worker.completed}/{worker.total}
          </Text>
        </View>
      </View>
      <View style={styles.progressBg}>
        <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
      <Text style={styles.workerPct}>{pct}% complete</Text>
    </View>
  );
};

const ReportCard = ({ report, onResolve }: any) => {
  const sevColors: Record<string, string> = {
    LOW: '#22c55e', MEDIUM: '#f59e0b', HIGH: '#f97316', CRITICAL: '#ef4444'
  };
  const c = sevColors[report.severity] || '#64748b';
  return (
    <View style={[styles.reportCard, { borderLeftColor: c }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={[styles.reportSev, { color: c }]}>{report.severity}</Text>
        <Text style={[styles.reportStatus, {
          color: report.status === 'RESOLVED' ? '#22c55e' : '#ef4444'
        }]}>{report.status}</Text>
      </View>
      <Text style={styles.reportDesc} numberOfLines={2}>{report.description}</Text>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
        <Text style={styles.reportMeta}>{report.reporter_name} • {report.location}</Text>
        {report.status !== 'RESOLVED' && (
          <TouchableOpacity style={styles.resolveBtn} onPress={onResolve}>
            <Text style={styles.resolveBtnText}>Resolve</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const AlertCard = ({ alert, onAcknowledge, T }: any) => {
  const isActive = alert.status === 'ACTIVE';
  const mins = Math.floor((Date.now() - new Date(alert.alert_time).getTime()) / 60000);
  return (
    <View style={[styles.alertCard, !isActive && styles.resolvedAlertCard]}>
      <View style={styles.alertTop}>
        <View style={[styles.alertIcon, { backgroundColor: isActive ? '#fef2f2' : '#f0fdf4' }]}>
          <MaterialCommunityIcons
            name={isActive ? 'alert' : 'check-circle'}
            size={22} color={isActive ? '#ef4444' : '#22c55e'} />
        </View>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.alertName}>{alert.worker_name}</Text>
          <Text style={styles.alertSub}>WORKER</Text>
        </View>
        <Text style={styles.alertTime}>
          {mins < 60 ? `${mins}m ago` : `${Math.floor(mins / 60)}h ago`}
        </Text>
      </View>
      <View style={styles.alertLocation}>
        <MaterialCommunityIcons name="map-marker-outline" size={14} color="#94a3b8" />
        <Text style={styles.alertLocationText}>{alert.location || 'Unknown location'}</Text>
      </View>
      {isActive ? (
        <View style={styles.alertActions}>
          <TouchableOpacity style={styles.ackBtn} onPress={onAcknowledge}>
            <MaterialCommunityIcons name="check-circle-outline" size={18} color="#fff" />
            <Text style={styles.ackText}>{T('acknowledge')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.callBtn}>
            <MaterialCommunityIcons name="phone-outline" size={18} color="#64748b" />
            <Text style={styles.callText}>{T('call')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.resolvedRow}>
          <MaterialCommunityIcons name="check-circle" size={16} color="#22c55e" />
          <Text style={styles.resolvedText}>{T('resolved')}</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  center:            { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8fafc' },
  loadingText:       { marginTop: 12, color: '#64748b' },
  container:         { flex: 1, backgroundColor: '#f8fafc' },
  header:            { backgroundColor: '#0f172a', paddingTop: 55, paddingHorizontal: 20 },
  headerTop:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  headerTitle:       { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  headerIcons:       { flexDirection: 'row', alignItems: 'center', gap: 14 },
  logoutBtn:         { backgroundColor: 'rgba(255,255,255,0.08)', padding: 8, borderRadius: 12 },
  tabs:              { flexDirection: 'row' },
  tab:               { marginRight: 24, paddingBottom: 12 },
  activeTab:         { borderBottomWidth: 3, borderBottomColor: '#3b82f6' },
  tabContent:        { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tabText:           { color: '#475569', fontWeight: 'bold', fontSize: 14 },
  activeTabText:     { color: '#fff' },
  badge:             { backgroundColor: '#ef4444', borderRadius: 10, width: 18, height: 18, justifyContent: 'center', alignItems: 'center' },
  badgeText:         { color: '#fff', fontSize: 9, fontWeight: 'bold' },
  scroll:            { padding: 18, paddingBottom: 40 },
  sectionLabel:      { fontSize: 11, fontWeight: 'bold', color: '#94a3b8', letterSpacing: 1, marginBottom: 14 },
  emptyText:         { color: '#94a3b8', textAlign: 'center', marginTop: 40, fontSize: 15 },
  sosBanner:         { backgroundColor: '#ef4444', borderRadius: 20, padding: 16, flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  sosIconCircle:     { backgroundColor: 'rgba(255,255,255,0.2)', padding: 10, borderRadius: 30 },
  sosBannerTitle:    { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  sosBannerSub:      { color: '#fecaca', fontSize: 11, marginTop: 2 },
  viewBtn:           { backgroundColor: '#fff', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  viewBtnText:       { color: '#ef4444', fontWeight: 'bold', fontSize: 12 },
  grid:              { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 20 },
  statCard:          { backgroundColor: '#fff', width: '47%', borderRadius: 20, padding: 16, elevation: 2 },
  statIcon:          { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  statValue:         { fontSize: 28, fontWeight: 'bold', color: '#1e293b' },
  statLabel:         { fontSize: 10, fontWeight: 'bold', color: '#94a3b8', marginTop: 4 },
  dot:               { width: 7, height: 7, borderRadius: 4 },
  workerCard:        { backgroundColor: '#fff', borderRadius: 20, padding: 16, marginBottom: 10, elevation: 2 },
  workerTop:         { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  workerAvatar:      { width: 44, height: 44, borderRadius: 22, backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center' },
  workerName:        { fontSize: 15, fontWeight: 'bold', color: '#1e293b' },
  workerMeta:        { fontSize: 11, color: '#94a3b8', fontWeight: '600', marginTop: 2 },
  taskBadge:         { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  taskBadgeText:     { fontSize: 12, fontWeight: 'bold' },
  progressBg:        { height: 5, backgroundColor: '#f1f5f9', borderRadius: 3 },
  progressFill:      { height: 5, borderRadius: 3 },
  workerPct:         { fontSize: 11, color: '#94a3b8', marginTop: 6, fontWeight: '600' },
  reportCard:        { backgroundColor: '#fff', borderRadius: 16, padding: 14, marginBottom: 10, borderLeftWidth: 4, elevation: 1 },
  reportSev:         { fontSize: 10, fontWeight: 'bold' },
  reportStatus:      { fontSize: 10, fontWeight: 'bold' },
  reportDesc:        { fontSize: 14, fontWeight: '600', color: '#1e293b', marginTop: 4 },
  reportMeta:        { fontSize: 11, color: '#94a3b8' },
  resolveBtn:        { backgroundColor: '#f0fdf4', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 10 },
  resolveBtnText:    { color: '#16a34a', fontWeight: 'bold', fontSize: 11 },
  alertCard:         { backgroundColor: '#fff', borderRadius: 22, padding: 18, marginBottom: 12, elevation: 3, borderWidth: 1, borderColor: '#fee2e2' },
  resolvedAlertCard: { borderColor: '#f1f5f9', elevation: 1 },
  alertTop:          { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  alertIcon:         { width: 46, height: 46, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  alertName:         { fontSize: 16, fontWeight: 'bold', color: '#1e293b' },
  alertSub:          { fontSize: 11, color: '#94a3b8', fontWeight: '600' },
  alertTime:         { fontSize: 11, color: '#94a3b8', fontWeight: 'bold' },
  alertLocation:     { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8fafc', padding: 10, borderRadius: 12, marginBottom: 12, gap: 6 },
  alertLocationText: { fontSize: 12, color: '#475569', fontWeight: '500' },
  alertActions:      { flexDirection: 'row', gap: 10 },
  ackBtn:            { flex: 1.5, backgroundColor: '#22c55e', borderRadius: 14, paddingVertical: 11, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 7 },
  ackText:           { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  callBtn:           { flex: 1, backgroundColor: '#fff', borderRadius: 14, paddingVertical: 11, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 7, borderWidth: 1, borderColor: '#e2e8f0' },
  callText:          { color: '#64748b', fontWeight: 'bold' },
  resolvedRow:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f0fdf4', padding: 10, borderRadius: 12, gap: 6 },
  resolvedText:      { color: '#22c55e', fontWeight: 'bold', fontSize: 13 },
  allClear:          { alignItems: 'center', paddingTop: 50 },
  allClearText:      { color: '#64748b', fontSize: 16, marginTop: 14 },
});
