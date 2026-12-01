import React, { useState, useEffect } from 'react';
import { Booking, UpiPaymentIntent, AppNotification } from '../types';
import {
  getMyBookings,
  getUpiIntent,
  confirmUpiPayment,
  createReview,
  getMyNotifications,
  markNotificationRead,
} from '../services/api';
import {
  QrCode, Calendar, Clock, MapPin, Car, Bike, Activity, CheckCircle,
  ShieldCheck, Star, Share2, CreditCard, Bell, X
} from 'lucide-react';

interface MyBookingsPageProps {
  initialBooking?: Booking | null;
}

export const MyBookingsPage: React.FC<MyBookingsPageProps> = ({ initialBooking }) => {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // UPI Payment Modal state
  const [upiIntent, setUpiIntent] = useState<UpiPaymentIntent | null>(null);
  const [upiRefInput, setUpiRefInput] = useState('');
  const [upiBusy, setUpiBusy] = useState(false);

  // Review Modal state
  const [reviewBooking, setReviewBooking] = useState<Booking | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);

  useEffect(() => {
    fetchBookings();
  }, []);

  const fetchBookings = async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, notifs] = await Promise.all([
        getMyBookings(),
        getMyNotifications().catch(() => []),
      ]);
      setNotifications(notifs.filter(n => !n.isRead).slice(0, 3));
      if (initialBooking && !data.some(b => b.bookingId === initialBooking.bookingId)) {
        setBookings([initialBooking, ...data]);
      } else {
        setBookings(data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load bookings.');
      setBookings(initialBooking ? [initialBooking] : []);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenUpiModal = async (bookingId: string) => {
    setError(null);
    try {
      const intent = await getUpiIntent(bookingId);
      setUpiIntent(intent);
      setUpiRefInput('');
    } catch (err: any) {
      setError(err?.message || 'Unable to generate UPI QR code.');
    }
  };

  const handleConfirmUpi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!upiIntent) return;
    setUpiBusy(true);
    setError(null);
    try {
      await confirmUpiPayment(upiIntent.bookingId, upiRefInput.trim());
      setBookings(prev =>
        prev.map(b => (b.bookingId === upiIntent.bookingId ? { ...b, paymentStatus: 'PAID' } : b))
      );
      setToastMsg(`UPI payment confirmed for ${upiIntent.bookingNumber}!`);
      setUpiIntent(null);
    } catch (err: any) {
      setError(err?.message || 'Could not confirm UPI payment.');
    } finally {
      setUpiBusy(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewBooking) return;
    setReviewBusy(true);
    setError(null);
    try {
      await createReview({
        bookingId: reviewBooking.bookingId,
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      setToastMsg(`Review published for ${reviewBooking.facilityName}. Thank you!`);
      setReviewBooking(null);
      setReviewComment('');
      setReviewRating(5);
    } catch (err: any) {
      setError(err?.message || 'Failed to publish review.');
    } finally {
      setReviewBusy(false);
    }
  };

  const handleDismissNotification = async (id: string) => {
    setNotifications(prev => prev.filter(n => n.notificationId !== id));
    await markNotificationRead(id).catch(() => {});
  };

  return (
    <div style={{ maxWidth: '960px', margin: '0 auto' }}>
      
      {/* Page Header */}
      <div className="page-header">
        <h1 className="page-title">
          <QrCode size={24} color="#10b981" />
          My Booking Passes & QR Tickets
        </h1>
        <p className="page-subtitle">Present these live QR passes at entrance scanners, complete UPI payments, or rate your experience</p>
      </div>

      {/* Unread Notifications */}
      {notifications.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '18px' }}>
          {notifications.map(n => (
            <div key={n.notificationId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '10px 14px', borderRadius: '12px', background: 'rgba(56, 189, 248, 0.1)', border: '1px solid rgba(56, 189, 248, 0.3)', color: '#e0f2fe', fontSize: '0.8rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Bell size={15} color="#38bdf8" />
                <div>
                  <strong style={{ marginRight: '6px' }}>{n.title}:</strong>
                  <span>{n.message}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleDismissNotification(n.notificationId)}
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={15} />
              </button>
            </div>
          ))}
        </div>
      )}

      {toastMsg && (
        <div style={{ padding: '12px 16px', marginBottom: '16px', borderRadius: '12px', background: 'rgba(16, 185, 129, 0.14)', border: '1px solid rgba(16, 185, 129, 0.4)', color: '#34d399', fontSize: '0.85rem', fontWeight: 600 }}>
          {toastMsg}
        </div>
      )}

      {error && (
        <div role="alert" style={{ padding: '14px 18px', marginBottom: '20px', borderRadius: '12px', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.4)', color: '#fca5a5', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <span>{error}</span>
          <button id="retry-my-bookings" className="btn-secondary" onClick={fetchBookings}>Retry</button>
        </div>
      )}

      {loading ? (
        <div style={{ padding: '60px', textAlign: 'center', color: '#94a3b8' }}>
          Loading your tickets...
        </div>
      ) : bookings.length === 0 ? (
        <div className="hero-card" style={{ padding: '40px' }}>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '8px' }}>No active bookings found</h3>
          <p style={{ fontSize: '0.85rem', color: '#94a3b8' }}>Book railway station parking, sports turfs, or rental vehicles to generate instant digital QR passes.</p>
        </div>
      ) : (
        <div>
          {bookings.map((booking) => {
            const isParking = booking.bookingType === 'PARKING';
            const isRental = booking.bookingType === 'RENTAL';
            const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(booking.qrCodeToken)}`;
            const waText = encodeURIComponent(
              `Booking Pass: ${booking.bookingNumber}\nFacility: ${booking.facilityName}\nResource: ${booking.resourceName}\nStart: ${new Date(booking.startDateTime).toLocaleString('en-IN')}\nTotal: ₹${booking.totalAmount}`
            );

            return (
              <div key={booking.bookingId} className="ticket-card">
                
                {/* Ticket Top Header Banner */}
                <div className="ticket-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span
                      className={`badge-tag ${isRental ? 'rental' : isParking ? 'parking' : 'sports'}`}
                      style={{
                        position: 'static',
                        ...(isRental ? { background: 'rgba(56, 189, 248, 0.2)', border: '1px solid rgba(56, 189, 248, 0.4)', color: '#38bdf8' } : {})
                      }}
                    >
                      {isRental ? <Bike size={12} /> : isParking ? <Car size={12} /> : <Activity size={12} />}
                      {booking.bookingType}
                    </span>
                    <span style={{ fontSize: '0.85rem', fontFamily: 'monospace', fontWeight: 700, color: '#f8fafc' }}>
                      {booking.bookingNumber}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{
                      padding: '4px 10px',
                      borderRadius: '20px',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      background: booking.paymentStatus === 'PAID' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                      color: booking.paymentStatus === 'PAID' ? '#34d399' : '#fbbf24',
                      border: `1px solid ${booking.paymentStatus === 'PAID' ? 'var(--border-emerald)' : 'var(--border-amber)'}`
                    }}>
                      {booking.paymentStatus}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(16, 185, 129, 0.15)', border: '1px solid var(--border-emerald)', color: '#34d399', padding: '4px 12px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 700 }}>
                      <CheckCircle size={14} />
                      <span>{booking.bookingStatus}</span>
                    </div>
                  </div>
                </div>

                {/* Ticket Details & White QR Pass Box */}
                <div className="ticket-body">
                  
                  {/* Left Column: Details */}
                  <div className="ticket-info-group">
                    <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#ffffff' }}>{booking.facilityName}</h3>
                    
                    <p style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <MapPin size={14} color="#10b981" />
                      {booking.facilityAddress}
                    </p>

                    <div style={{ background: '#090d16', padding: '12px 16px', borderRadius: '12px', border: '1px solid var(--border-light)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', fontSize: '0.8rem' }}>
                      <div>
                        <span style={{ color: '#64748b', fontSize: '0.725rem', display: 'block' }}>Resource / Vehicle:</span>
                        <span style={{ fontWeight: 700, color: '#f8fafc' }}>{booking.resourceName}</span>
                        {booking.vehicleNumber && (
                          <span style={{ display: 'block', fontFamily: 'monospace', color: '#fbbf24', fontWeight: 800, marginTop: '2px' }}>
                            {booking.vehicleNumber}
                          </span>
                        )}
                      </div>
                      <div>
                        <span style={{ color: '#64748b', fontSize: '0.725rem', display: 'block' }}>Total Amount:</span>
                        <span style={{ fontFamily: 'monospace', fontWeight: 800, color: '#10b981', fontSize: '1rem' }}>
                          ₹{booking.totalAmount}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', fontSize: '0.775rem', color: '#cbd5e1' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Calendar size={14} color="#94a3b8" />
                        <span>Start: {new Date(booking.startDateTime).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Clock size={14} color="#94a3b8" />
                        <span>End: {new Date(booking.endDateTime).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                      </div>
                    </div>

                    {/* Action Row: UPI Pay, WhatsApp Share, Rate & Review */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '6px' }}>
                      {booking.paymentStatus !== 'PAID' && (
                        <button
                          type="button"
                          onClick={() => handleOpenUpiModal(booking.bookingId)}
                          style={{ padding: '7px 12px', borderRadius: '8px', background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', border: 'none', color: 'white', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                        >
                          <CreditCard size={13} /> Pay via UPI QR
                        </button>
                      )}

                      <a
                        href={`https://wa.me/?text=${waText}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{ padding: '7px 12px', borderRadius: '8px', background: 'rgba(34, 197, 94, 0.15)', border: '1px solid rgba(34, 197, 94, 0.4)', color: '#4ade80', fontSize: '0.75rem', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                      >
                        <Share2 size={13} /> WhatsApp Pass
                      </a>

                      <button
                        type="button"
                        onClick={() => setReviewBooking(booking)}
                        style={{ padding: '7px 12px', borderRadius: '8px', background: 'rgba(245, 158, 11, 0.15)', border: '1px solid var(--border-amber)', color: '#fbbf24', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                      >
                        <Star size={13} /> Rate & Review
                      </button>
                    </div>
                  </div>

                  {/* Right Column: Real Scannable White QR Pass */}
                  <div className="qr-pass-box">
                    <span style={{ fontSize: '9px', fontWeight: 800, color: '#64748b', letterSpacing: '1px', textTransform: 'uppercase' }}>
                      ENTRANCE QR PASS
                    </span>
                    
                    <div style={{ width: '124px', height: '124px', background: '#ffffff', padding: '6px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <img
                        src={qrImageUrl}
                        alt={`QR for ${booking.bookingNumber}`}
                        style={{ width: '112px', height: '112px', display: 'block' }}
                      />
                    </div>

                    <span style={{ fontFamily: 'monospace', fontSize: '10px', fontWeight: 700, color: '#1e293b' }}>
                      {booking.qrCodeToken.slice(0, 16)}...
                    </span>

                    <div style={{ fontSize: '10px', color: '#059669', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <ShieldCheck size={12} />
                      <span>Valid Digital Ticket</span>
                    </div>
                  </div>

                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* UPI QR PAYMENT MODAL */}
      {upiIntent && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 250, background: 'rgba(9, 13, 22, 0.88)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ width: '100%', maxWidth: '420px', background: '#121826', border: '1px solid rgba(56, 189, 248, 0.4)', borderRadius: '20px', padding: '24px', position: 'relative' }}>
            <button onClick={() => setUpiIntent(null)} style={{ position: 'absolute', top: '16px', right: '16px', background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
              <X size={20} />
            </button>
            <h3 style={{ margin: '0 0 4px 0', color: 'white', fontSize: '1.15rem', fontWeight: 800 }}>Scan & Pay via UPI</h3>
            <p style={{ margin: '0 0 16px 0', color: '#94a3b8', fontSize: '0.78rem' }}>
              {upiIntent.payeeName} ({upiIntent.upiVpa}) • Booking {upiIntent.bookingNumber}
            </p>

            <div style={{ background: 'white', borderRadius: '14px', padding: '14px', width: 'fit-content', margin: '0 auto 14px auto' }}>
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(upiIntent.upiUri)}`}
                alt="UPI Payment QR"
                style={{ width: '180px', height: '180px', display: 'block' }}
              />
            </div>

            <div style={{ textAlign: 'center', marginBottom: '14px' }}>
              <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#34d399' }}>₹{upiIntent.amount.toLocaleString('en-IN')}</div>
              <a
                href={upiIntent.upiUri}
                style={{ display: 'inline-block', marginTop: '6px', fontSize: '0.78rem', color: '#38bdf8', textDecoration: 'underline', fontWeight: 700 }}
              >
                Open in GPay / PhonePe / Paytm
              </a>
            </div>

            <form onSubmit={handleConfirmUpi} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <input
                type="text"
                placeholder="Enter 12-digit UPI UTR / Reference ID *"
                value={upiRefInput}
                onChange={e => setUpiRefInput(e.target.value)}
                minLength={6}
                required
                style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', background: '#0b111e', border: '1px solid var(--border-light)', color: 'white', fontSize: '0.85rem' }}
              />
              <button
                type="submit"
                disabled={upiBusy}
                style={{ width: '100%', padding: '11px', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', fontWeight: 800, cursor: upiBusy ? 'wait' : 'pointer' }}
              >
                {upiBusy ? 'Confirming...' : 'Confirm UPI Payment'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* RATE & REVIEW MODAL */}
      {reviewBooking && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 250, background: 'rgba(9, 13, 22, 0.88)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ width: '100%', maxWidth: '420px', background: '#121826', border: '1px solid var(--border-amber)', borderRadius: '20px', padding: '24px', position: 'relative' }}>
            <button onClick={() => setReviewBooking(null)} style={{ position: 'absolute', top: '16px', right: '16px', background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
              <X size={20} />
            </button>
            <h3 style={{ margin: '0 0 4px 0', color: 'white', fontSize: '1.15rem', fontWeight: 800 }}>Rate Your Experience</h3>
            <p style={{ margin: '0 0 16px 0', color: '#94a3b8', fontSize: '0.78rem' }}>{reviewBooking.facilityName}</p>

            <form onSubmit={handleSubmitReview} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '8px' }}>
                {[1, 2, 3, 4, 5].map(star => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: '4px' }}
                  >
                    <Star
                      size={28}
                      color="#fbbf24"
                      fill={star <= reviewRating ? '#fbbf24' : 'transparent'}
                    />
                  </button>
                ))}
              </div>

              <textarea
                rows={3}
                placeholder="Share your feedback on cleanliness, vehicle/turf condition, and service..."
                value={reviewComment}
                onChange={e => setReviewComment(e.target.value)}
                required
                style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', background: '#0b111e', border: '1px solid var(--border-light)', color: 'white', fontSize: '0.85rem', resize: 'none' }}
              />

              <button
                type="submit"
                disabled={reviewBusy}
                style={{ width: '100%', padding: '11px', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', color: 'white', fontWeight: 800, cursor: reviewBusy ? 'wait' : 'pointer' }}
              >
                {reviewBusy ? 'Publishing...' : 'Publish Review'}
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
