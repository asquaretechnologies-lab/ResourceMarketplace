import React, { useState, useEffect } from 'react';
import { processCheckIn, getOwnerFacilities } from '../services/api';
import { CheckInResult, Facility } from '../types';
import { RentalOwnerRegister } from '../components/RentalOwnerRegister';
import { QrCameraScanner } from '../components/QrCameraScanner';
import { LayoutDashboard, Car, Bike, Activity, QrCode, Camera, CheckCircle, AlertCircle, TrendingUp, Users, ArrowUpRight, Key, RefreshCw } from 'lucide-react';

interface OwnerDashboardPageProps {
  refreshTrigger?: number;
}

const DEFAULT_FALLBACK_FACILITIES: Pick<Facility, 'facilityId' | 'name' | 'facilityType' | 'status'>[] = [
  {
    facilityId: 'f5555555-5555-5555-5555-555555555555',
    name: 'Fort Kochi Wheels (Bike & Car Rental)',
    facilityType: 'RENTAL',
    status: 'APPROVED',
  },
  {
    facilityId: 'f1111111-1111-1111-1111-111111111111',
    name: 'Aluva Railway Station Parking',
    facilityType: 'PARKING',
    status: 'APPROVED',
  },
];

export const OwnerDashboardPage: React.FC<OwnerDashboardPageProps> = ({ refreshTrigger = 0 }) => {
  const [ownerFacilities, setOwnerFacilities] = useState<Pick<Facility, 'facilityId' | 'name' | 'facilityType' | 'status'>[]>(DEFAULT_FALLBACK_FACILITIES);
  const [selectedFacilityId, setSelectedFacilityId] = useState<string>(DEFAULT_FALLBACK_FACILITIES[0].facilityId);
  const [loadingFacilities, setLoadingFacilities] = useState(false);
  const [qrInput, setQrInput] = useState('QR-PARK-20260811-000125-TOKEN-SECURE');
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [scanResult, setScanResult] = useState<CheckInResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const loadOwnerFacilities = async () => {
    setLoadingFacilities(true);
    try {
      const list = await getOwnerFacilities();
      if (list && list.length > 0) {
        setOwnerFacilities(list);
        setSelectedFacilityId(prev => (list.some(f => f.facilityId === prev) ? prev : list[0].facilityId));
      }
    } catch {
      // Keep fallback facilities if unauthenticated or offline in dev
    } finally {
      setLoadingFacilities(false);
    }
  };

  useEffect(() => {
    loadOwnerFacilities();
  }, [refreshTrigger]);

  const activeFacility =
    ownerFacilities.find(f => f.facilityId === selectedFacilityId) || ownerFacilities[0];

  const verifyToken = async (tokenValue: string) => {
    if (!tokenValue.trim()) return;
    setIsProcessing(true);
    try {
      const res = await processCheckIn(tokenValue.trim());
      setScanResult(res);
    } catch (err) {
      setScanResult({
        success: false,
        message: err instanceof Error ? err.message : 'Check-in failed. Please try again.',
        action: 'INVALID',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleScanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await verifyToken(qrInput);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      
      {/* Dynamic Facility Switcher Tabs for Owner */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: 'rgba(18, 24, 38, 0.8)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '14px',
        padding: '12px 18px',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <LayoutDashboard size={18} color="#38bdf8" />
          <span style={{ fontWeight: 700, color: '#f8fafc', fontSize: '0.95rem' }}>
            Select Managed Facility ({ownerFacilities.length}):
          </span>
          <button
            type="button"
            onClick={loadOwnerFacilities}
            title="Refresh facilities"
            style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
          >
            <RefreshCw size={14} className={loadingFacilities ? 'spin' : ''} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {ownerFacilities.map(fac => {
            const isSelected = fac.facilityId === activeFacility?.facilityId;
            const isRent = fac.facilityType === 'RENTAL';
            const isSport = fac.facilityType === 'SPORTS';
            const accentColor = isRent ? '#10b981' : isSport ? '#38bdf8' : '#f59e0b';
            const textColor = isRent ? '#34d399' : isSport ? '#38bdf8' : '#fbbf24';
            const bgSelected = isRent
              ? 'rgba(16, 185, 129, 0.18)'
              : isSport
              ? 'rgba(56, 189, 248, 0.18)'
              : 'rgba(245, 158, 11, 0.18)';

            return (
              <button
                key={fac.facilityId}
                onClick={() => setSelectedFacilityId(fac.facilityId)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 14px',
                  borderRadius: '10px',
                  border: isSelected ? `1px solid ${accentColor}` : '1px solid rgba(255, 255, 255, 0.1)',
                  background: isSelected ? bgSelected : 'transparent',
                  color: isSelected ? textColor : '#94a3b8',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                  cursor: 'pointer'
                }}
              >
                {isRent ? <Bike size={15} /> : isSport ? <Activity size={15} /> : <Car size={15} />}
                <span>{fac.name}</span>
                {fac.status === 'PENDING_REVIEW' && (
                  <span style={{ fontSize: '0.65rem', padding: '1px 6px', borderRadius: '8px', background: 'rgba(245, 158, 11, 0.2)', color: '#fbbf24' }}>
                    Pending
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* RENTAL FACILITY VIEW */}
      {activeFacility?.facilityType === 'RENTAL' && (
        <RentalOwnerRegister
          facilityId={activeFacility.facilityId}
          facilityName={activeFacility.name}
        />
      )}

      {/* PARKING / SPORTS FACILITY VIEW */}
      {activeFacility && activeFacility.facilityType !== 'RENTAL' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
          
          {/* Page Header */}
          <div className="page-header">
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 12px', borderRadius: '20px', background: 'rgba(245, 158, 11, 0.15)', border: '1px solid var(--border-amber)', color: '#fbbf24', fontSize: '0.75rem', fontWeight: 600, marginBottom: '8px' }}>
              <LayoutDashboard size={14} />
              <span>{activeFacility.name} Owner Portal</span>
            </div>
            <h1 className="page-title">
              {activeFacility.facilityType === 'SPORTS' ? 'Sports Arena Owner Console' : 'Parking Facility Owner Console'}
            </h1>
            <p className="page-subtitle">Real-time capacity occupancy gauges, entrance QR ticket scanning, and daily revenue analytics.</p>
          </div>

      {/* 4 Metric KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-card-header">
            <span>Today's Revenue</span>
            <TrendingUp size={16} color="#10b981" />
          </div>
          <div className="kpi-card-value" style={{ color: '#34d399' }}>₹4,850</div>
          <div className="kpi-card-footer" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <ArrowUpRight size={12} /> +14% from yesterday
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-card-header">
            <span>Active Occupancy</span>
            <Car size={16} color="#f59e0b" />
          </div>
          <div className="kpi-card-value" style={{ color: '#fbbf24' }}>83 / 130</div>
          <div style={{ fontSize: '0.725rem', color: '#94a3b8' }}>Cars: 18/30 | Bikes: 65/100</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-card-header">
            <span>Checked-in Vehicles</span>
            <Users size={16} color="#3b82f6" />
          </div>
          <div className="kpi-card-value">42</div>
          <div className="kpi-card-footer" style={{ color: '#3b82f6' }}>0 Overtime violations</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-card-header">
            <span>Net Payable Payout</span>
            <span style={{ fontSize: '0.7rem', color: '#64748b' }}>10% Fee</span>
          </div>
          <div className="kpi-card-value">₹4,365</div>
          <div style={{ fontSize: '0.725rem', color: '#94a3b8' }}>Payout date: Friday</div>
        </div>
      </div>

      {/* Main Grid: Occupancy Gauge & Entrance QR Scanner */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '24px' }}>
        
        {/* Real-time Occupancy Gauge (Section 54 Spec) */}
        <div className="occupancy-gauge-card">
          <div style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: '12px' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Car size={18} color="#f59e0b" />
              Real-Time Parking Occupancy
            </h3>
            <p style={{ fontSize: '0.775rem', color: '#94a3b8', marginTop: '2px' }}>PostgreSQL row locking protected against double-bookings</p>
          </div>

          {/* Car Progress Bar Gauge */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 600 }}>
              <span style={{ color: '#f8fafc' }}>Car Parking Area</span>
              <span style={{ color: '#fbbf24', fontFamily: 'monospace', fontWeight: 800 }}>18 / 30 Slots Occupied (60%)</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill-amber" style={{ width: '60%' }} />
            </div>
            <span style={{ fontSize: '0.725rem', color: '#94a3b8' }}>12 Available car slots open for online customer reservation</span>
          </div>

          {/* Two-Wheeler Progress Bar Gauge */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 600 }}>
              <span style={{ color: '#f8fafc' }}>Two Wheeler / Bike Area</span>
              <span style={{ color: '#34d399', fontFamily: 'monospace', fontWeight: 800 }}>65 / 100 Slots Occupied (65%)</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill-emerald" style={{ width: '65%' }} />
            </div>
            <span style={{ fontSize: '0.725rem', color: '#94a3b8' }}>35 Available bike slots open</span>
          </div>

          <div style={{ background: '#090d16', padding: '12px 16px', borderRadius: '12px', border: '1px solid var(--border-light)', fontSize: '0.775rem', color: '#cbd5e1' }}>
            <span style={{ fontWeight: 700, color: 'white', display: 'block', marginBottom: '2px' }}>Operating Settings</span>
            <p>✓ 24/7 Hours Active | Security Guard: On Duty | CCTV: Online</p>
          </div>
        </div>

        {/* Entrance & Exit QR Scanner (Section 53 Spec) */}
        <div className="scanner-card">
          <div style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <QrCode size={18} color="#10b981" />
                Entrance & Exit QR Scanner
              </h3>
              <p style={{ fontSize: '0.775rem', color: '#94a3b8', marginTop: '2px' }}>Scan customer QR ticket with camera or enter booking number</p>
            </div>
            <button
              type="button"
              onClick={() => setIsCameraOpen(prev => !prev)}
              style={{ padding: '7px 12px', borderRadius: '10px', background: isCameraOpen ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.15)', border: `1px solid ${isCameraOpen ? 'rgba(239, 68, 68, 0.35)' : 'var(--border-emerald)'}`, color: isCameraOpen ? '#f87171' : '#34d399', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <Camera size={14} /> {isCameraOpen ? 'Close Camera' : 'Open Camera Scanner'}
            </button>
          </div>

          {isCameraOpen && (
            <QrCameraScanner
              onScan={(decoded) => {
                setQrInput(decoded);
                setIsCameraOpen(false);
                verifyToken(decoded);
              }}
              onClose={() => setIsCameraOpen(false)}
            />
          )}

          <form onSubmit={handleScanSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '0.75rem', fontWeight: 600, color: '#cbd5e1' }}>Scan QR Code Token / Booking Number</label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="text"
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="Scan QR or paste token..."
                  style={{ flex: 1, background: '#0b111e', border: '1px solid var(--border-light)', borderRadius: '10px', padding: '10px 14px', fontSize: '0.8rem', color: 'white', fontFamily: 'monospace', outline: 'none' }}
                />
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="btn-book-now sports"
                  style={{ padding: '10px 20px', fontSize: '0.8rem' }}
                >
                  {isProcessing ? 'Verifying...' : 'VERIFY & CHECK-IN'}
                </button>
              </div>
            </div>
          </form>

          {/* Scanner Result Card */}
          {scanResult && (
            <div style={{
              background: scanResult.success ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
              border: `1px solid ${scanResult.success ? 'var(--border-emerald)' : 'rgba(239, 68, 68, 0.3)'}`,
              padding: '14px',
              borderRadius: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              fontSize: '0.8rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, color: scanResult.success ? '#34d399' : '#f87171' }}>
                {scanResult.success ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
                <span>{scanResult.message}</span>
              </div>

              {scanResult.booking && (
                <div style={{ background: '#090d16', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '4px', color: '#cbd5e1' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>Booking No:</span>
                    <span style={{ fontFamily: 'monospace', fontWeight: 700, color: 'white' }}>{scanResult.booking.bookingNumber}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>Vehicle No:</span>
                    <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#fbbf24' }}>{scanResult.booking.vehicleNumber}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>Status Action:</span>
                    <span style={{ fontWeight: 700, color: '#10b981' }}>{scanResult.action}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '10px 14px', borderRadius: '10px', border: '1px solid var(--border-light)', fontSize: '0.75rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <CheckCircle size={14} color="#10b981" />
            <span>Automatic overtime charge calculator active at exit scan.</span>
          </div>

        </div>

      </div>
    </div>
  )}

    </div>
  );
};
