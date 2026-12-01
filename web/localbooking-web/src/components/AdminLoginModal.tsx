import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { loginUser, USE_MOCKS } from '../services/api';
import { User } from '../types';
import { X, Shield, Lock, Mail } from 'lucide-react';

interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({ isOpen, onClose }) => {
  const { login } = useAuth();
  const [adminEmail, setAdminEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');

    try {
      const res = await loginUser(adminEmail.trim(), password);
      if (!res.success || !res.user || !res.token) {
        setErrorMsg(res.message || 'Invalid admin credentials.');
        return;
      }

      if (res.user.userType !== 'ADMIN') {
        setErrorMsg('Access denied. This account does not have ADMIN privileges.');
        return;
      }

      login(res.user as User, res.token);
      setAdminEmail('');
      setPassword('');
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Admin authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDevDemoAdmin = () => {
    if (!USE_MOCKS) return;
    const adminUser: User = {
      userId: '11111111-1111-1111-1111-111111111111',
      name: 'System Admin (Dev Mock)',
      email: 'admin@localbooking.com',
      mobile: '+919876543210',
      userType: 'ADMIN',
      status: 'ACTIVE'
    };
    login(adminUser, 'DEV_MOCK_ADMIN_TOKEN');
    onClose();
  };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 210, background: 'rgba(9, 13, 22, 0.92)', backdropFilter: 'blur(16px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
      
      <div style={{ width: '100%', maxWidth: '400px', background: '#121826', border: '1px solid rgba(59, 130, 246, 0.4)', borderRadius: '24px', padding: '28px', position: 'relative', boxShadow: '0 20px 50px rgba(0, 0, 0, 0.8)' }}>
        
        <button
          onClick={onClose}
          style={{ position: 'absolute', top: '20px', right: '20px', background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
        >
          <X size={20} />
        </button>

        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: '16px', background: 'rgba(59, 130, 246, 0.15)', border: '1px solid rgba(59, 130, 246, 0.3)', color: '#60a5fa', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px auto' }}>
            <Shield size={24} />
          </div>
          <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: 'white' }}>Platform Admin Portal</h2>
          <p style={{ fontSize: '0.775rem', color: '#94a3b8', marginTop: '2px' }}>
            Sign in with your verified Admin JWT credentials
          </p>
        </div>

        <form onSubmit={handleAdminSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="search-input-group" style={{ background: '#0b111e' }}>
            <Mail size={16} color="#3b82f6" />
            <input
              type="text"
              placeholder="Admin Email (e.g. admin@localbooking.com)"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              required
            />
          </div>

          <div className="search-input-group" style={{ background: '#0b111e' }}>
            <Lock size={16} color="#3b82f6" />
            <input
              type="password"
              placeholder="Admin Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {errorMsg && (
            <p role="alert" style={{ fontSize: '0.78rem', color: '#fca5a5', textAlign: 'center', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', padding: '8px 10px', borderRadius: '8px', margin: 0 }}>
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{ width: '100%', padding: '12px', borderRadius: '12px', border: 'none', background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)', color: 'white', fontWeight: 700, fontSize: '0.85rem', cursor: loading ? 'wait' : 'pointer', opacity: loading ? 0.7 : 1, boxShadow: '0 4px 14px rgba(59, 130, 246, 0.3)' }}
          >
            {loading ? 'VERIFYING CREDENTIALS...' : 'AUTHENTICATE ADMIN'}
          </button>
        </form>

        {USE_MOCKS && (
          <div style={{ marginTop: '16px', textAlign: 'center' }}>
            <button
              type="button"
              onClick={handleDevDemoAdmin}
              style={{ background: 'rgba(59, 130, 246, 0.15)', border: '1px solid rgba(59, 130, 246, 0.3)', color: '#60a5fa', padding: '6px 12px', borderRadius: '8px', fontSize: '0.725rem', fontWeight: 700, cursor: 'pointer' }}
            >
              ⚡ Dev Mock Admin Login
            </button>
          </div>
        )}

      </div>

    </div>
  );
};
