import React, { useState, useEffect } from 'react';
import { Facility, AdminDashboardStats } from '../types';
import {
  getAdminFacilities,
  getAdminStats,
  updateFacilityApproval,
  updateGlobalCommission,
} from '../services/api';
import { Shield, CheckCircle, XCircle, FileText, Building, Users, DollarSign, Save, ExternalLink } from 'lucide-react';

export const AdminPortalPage: React.FC = () => {
  const [commissionRate, setCommissionRate] = useState('10.0');
  const [savingCommission, setSavingCommission] = useState(false);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAdminData();
  }, []);

  const fetchAdminData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [facList, statData] = await Promise.all([
        getAdminFacilities(),
        getAdminStats(),
      ]);
      setFacilities(facList);
      setStats(statData);
      setCommissionRate(String(statData.globalCommissionRate));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin data.');
      setFacilities([]);
    } finally {
      setLoading(false);
    }
  };

  const handleApproval = async (facilityId: string, status: 'APPROVED' | 'REJECTED') => {
    setActionBusyId(facilityId);
    setError(null);
    setBannerMsg(null);
    try {
      const updated = await updateFacilityApproval(facilityId, status);
      setFacilities(prev => prev.map(f => (f.facilityId === facilityId ? updated : f)));
      setBannerMsg(`Facility "${updated.name}" marked as ${status}.`);
      const refreshedStats = await getAdminStats().catch(() => null);
      if (refreshedStats) setStats(refreshedStats);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update approval status.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleSaveCommission = async () => {
    const parsed = parseFloat(commissionRate);
    if (isNaN(parsed) || parsed < 0 || parsed > 50) {
      setError('Commission rate must be a number between 0 and 50.');
      return;
    }
    setSavingCommission(true);
    setError(null);
    setBannerMsg(null);
    try {
      const saved = await updateGlobalCommission(parsed);
      setCommissionRate(String(saved));
      setBannerMsg(`Global platform commission updated to ${saved}%.`);
      const refreshedStats = await getAdminStats().catch(() => null);
      if (refreshedStats) setStats(refreshedStats);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save commission rate.');
    } finally {
      setSavingCommission(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      
      {/* Page Header */}
      <div className="page-header">
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 12px', borderRadius: '20px', background: 'rgba(59, 130, 246, 0.15)', border: '1px solid rgba(59, 130, 246, 0.3)', color: '#60a5fa', fontSize: '0.75rem', fontWeight: 600, marginBottom: '8px' }}>
          <Shield size={14} />
          <span>Platform Super Admin Control Panel</span>
        </div>
        <h1 className="page-title">System Administration & Facility Approvals</h1>
        <p className="page-subtitle">Verify land ownership proof & RTO rental permits, approve new facilities, and manage platform commission rates.</p>
      </div>

      {/* Admin KPI Overview */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-card-header">
            <span>Total Facilities</span>
            <Building size={16} color="#10b981" />
          </div>
          <div className="kpi-card-value">{stats ? stats.totalFacilities : facilities.length}</div>
          <div className="kpi-card-footer" style={{ color: '#34d399' }}>
            {stats ? stats.approvedFacilities : facilities.filter(f => f.status === 'APPROVED').length} Approved |{' '}
            {stats ? stats.pendingFacilities : facilities.filter(f => f.status === 'PENDING_REVIEW').length} Pending Review
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-card-header">
            <span>Total Gross Volume</span>
            <DollarSign size={16} color="#10b981" />
          </div>
          <div className="kpi-card-value" style={{ color: '#34d399' }}>
            ₹{(stats?.totalGrossVolume ?? 0).toLocaleString('en-IN')}
          </div>
          <div style={{ fontSize: '0.725rem', color: '#94a3b8' }}>
            Platform Commission ({stats?.globalCommissionRate ?? commissionRate}%): ₹{(stats?.totalPlatformCommission ?? 0).toLocaleString('en-IN')}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-card-header">
            <span>Registered Platform Users</span>
            <Users size={16} color="#3b82f6" />
          </div>
          <div className="kpi-card-value">{(stats?.totalUsers ?? 0).toLocaleString('en-IN')}</div>
          <div style={{ fontSize: '0.725rem', color: '#94a3b8' }}>
            {stats?.customerCount ?? 0} Customers | {stats?.ownerCount ?? 0} Owners
          </div>
        </div>
      </div>

      {/* Facility Verification Table */}
      <div className="admin-table-wrap">
        <div style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: '14px', marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'white' }}>Facility Registration Approval Queue</h3>
            <p style={{ fontSize: '0.775rem', color: '#94a3b8' }}>Live database approval queue — changes persist immediately to PostgreSQL</p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', color: '#cbd5e1' }}>
            <span>Global Platform Commission:</span>
            <input
              type="text"
              value={commissionRate}
              onChange={(e) => setCommissionRate(e.target.value)}
              style={{ width: '60px', background: '#0b111e', border: '1px solid var(--border-light)', borderRadius: '8px', padding: '4px 8px', fontSize: '0.8rem', color: '#10b981', fontFamily: 'monospace', fontWeight: 800, textAlign: 'center' }}
            />
            <span>%</span>
            <button
              type="button"
              disabled={savingCommission}
              onClick={handleSaveCommission}
              style={{ padding: '5px 10px', borderRadius: '8px', background: 'rgba(16, 185, 129, 0.2)', border: '1px solid var(--border-emerald)', color: '#34d399', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
            >
              <Save size={12} /> {savingCommission ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>

        {bannerMsg && (
          <div style={{ padding: '10px 16px', marginBottom: '16px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.14)', border: '1px solid rgba(16, 185, 129, 0.4)', color: '#34d399', fontSize: '0.82rem', fontWeight: 600 }}>
            {bannerMsg}
          </div>
        )}

        {error && (
          <div role="alert" style={{ padding: '14px 18px', marginBottom: '20px', borderRadius: '12px', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.4)', color: '#fca5a5', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
            <span>{error}</span>
            <button id="retry-admin-facilities" className="btn-secondary" onClick={fetchAdminData}>Retry</button>
          </div>
        )}

        {loading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8' }}>Loading facilities for review...</div>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Facility Name</th>
                <th>District / Location</th>
                <th>Category</th>
                <th>Land / License Document</th>
                <th>Approval Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {facilities.map((fac) => {
                const docLabel = fac.documentName
                  || (fac.status === 'APPROVED' ? 'Verified_Authorization.pdf' : 'Uploaded_Proof_2026.pdf');
                const isCloudUrl = fac.documentUrl && fac.documentUrl.startsWith('http');
                const isBusy = actionBusyId === fac.facilityId;

                return (
                  <tr key={fac.facilityId}>
                    <td style={{ fontWeight: 700, color: 'white' }}>{fac.name}</td>
                    <td style={{ color: '#cbd5e1' }}>{fac.district} ({fac.landmark || 'Kerala'})</td>
                    <td>
                      <span
                        className={`badge-tag ${fac.facilityType === 'PARKING' ? 'parking' : fac.facilityType === 'RENTAL' ? 'rental' : 'sports'}`}
                        style={{
                          position: 'static',
                          ...(fac.facilityType === 'RENTAL' ? { background: 'rgba(56, 189, 248, 0.2)', border: '1px solid rgba(56, 189, 248, 0.4)', color: '#38bdf8' } : {})
                        }}
                      >
                        {fac.facilityType}
                      </span>
                    </td>
                    <td style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#cbd5e1' }}>
                      <FileText size={14} color="#3b82f6" />
                      {isCloudUrl ? (
                        <a href={fac.documentUrl} target="_blank" rel="noreferrer" style={{ color: '#60a5fa', display: 'inline-flex', alignItems: 'center', gap: '4px', textDecoration: 'underline' }}>
                          {docLabel} <ExternalLink size={11} />
                        </a>
                      ) : (
                        <span>{docLabel}</span>
                      )}
                    </td>
                    <td>
                      <span style={{
                        padding: '4px 10px',
                        borderRadius: '20px',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        background: fac.status === 'APPROVED' ? 'rgba(16, 185, 129, 0.15)' : fac.status === 'REJECTED' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                        color: fac.status === 'APPROVED' ? '#34d399' : fac.status === 'REJECTED' ? '#f87171' : '#fbbf24',
                        border: `1px solid ${fac.status === 'APPROVED' ? 'var(--border-emerald)' : fac.status === 'REJECTED' ? 'rgba(239, 68, 68, 0.3)' : 'var(--border-amber)'}`
                      }}>
                        {fac.status}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {fac.status === 'PENDING_REVIEW' && (
                        <div style={{ display: 'inline-flex', gap: '6px' }}>
                          <button
                            disabled={isBusy}
                            onClick={() => handleApproval(fac.facilityId, 'APPROVED')}
                            style={{ padding: '6px 12px', borderRadius: '8px', background: 'rgba(16, 185, 129, 0.2)', border: '1px solid var(--border-emerald)', color: '#34d399', fontSize: '0.75rem', fontWeight: 700, cursor: isBusy ? 'wait' : 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                          >
                            <CheckCircle size={12} /> Approve
                          </button>
                          <button
                            disabled={isBusy}
                            onClick={() => handleApproval(fac.facilityId, 'REJECTED')}
                            style={{ padding: '6px 12px', borderRadius: '8px', background: 'rgba(239, 68, 68, 0.2)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#f87171', fontSize: '0.75rem', fontWeight: 700, cursor: isBusy ? 'wait' : 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                          >
                            <XCircle size={12} /> Reject
                          </button>
                        </div>
                      )}
                      {fac.status === 'APPROVED' && (
                        <span style={{ fontSize: '0.725rem', color: '#64748b' }}>Live on Marketplace</span>
                      )}
                      {fac.status === 'REJECTED' && (
                        <button
                          disabled={isBusy}
                          onClick={() => handleApproval(fac.facilityId, 'APPROVED')}
                          style={{ padding: '5px 10px', borderRadius: '8px', background: 'rgba(59, 130, 246, 0.15)', border: '1px solid rgba(59, 130, 246, 0.3)', color: '#60a5fa', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                        >
                          Re-Approve
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

    </div>
  );
};
