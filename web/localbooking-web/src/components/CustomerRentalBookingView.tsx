import React, { useState, useEffect, useRef } from 'react';
import { Facility, Booking, PublicRentalVehicle } from '../types';
import { getPublicFacilityVehicles, createCustomerRentalBooking } from '../services/api';
import { uploadFileToStorage } from '../services/storage';
import { FacilityReviewsSection } from './FacilityReviewsSection';
import {
  ArrowLeft, Bike, Car, Star, MapPin, Shield, CheckCircle, Calendar,
  Fuel, Gauge, Upload, AlertCircle, CreditCard, Phone, Truck, Key
} from 'lucide-react';

interface CustomerRentalBookingViewProps {
  facility: Facility;
  onBack: () => void;
  onBookingConfirmed: (booking: Booking) => void;
}

const toLocalInput = (d: Date) => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const CustomerRentalBookingView: React.FC<CustomerRentalBookingViewProps> = ({
  facility,
  onBack,
  onBookingConfirmed,
}) => {
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 3600000);

  const [wheelerFilter, setWheelerFilter] = useState<'ALL' | '2W' | '4W'>('ALL');
  const [pickupDateTime, setPickupDateTime] = useState(toLocalInput(now));
  const [returnDateTime, setReturnDateTime] = useState(toLocalInput(tomorrow));

  const [vehicles, setVehicles] = useState<PublicRentalVehicle[]>([]);
  const [loadingVehicles, setLoadingVehicles] = useState(true);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');

  // Customer rental options
  const [withDriver, setWithDriver] = useState(false);
  const [pickupMode, setPickupMode] = useState<'AT_SHOP' | 'DELIVERY'>('AT_SHOP');
  const [pickupAddress, setPickupAddress] = useState('');
  const [drivingLicence, setDrivingLicence] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [idProofName, setIdProofName] = useState('');
  const [idProofUrl, setIdProofUrl] = useState('');
  const [uploadingId, setUploadingId] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoadingVehicles(true);
      setErrorMessage('');
      try {
        const startIso = new Date(pickupDateTime).toISOString();
        const endIso = new Date(returnDateTime).toISOString();
        const data = await getPublicFacilityVehicles(facility.facilityId, {
          startDateTime: startIso,
          endDateTime: endIso,
          wheelerType: wheelerFilter,
        });
        if (!active) return;
        setVehicles(data);
        const firstAvail = data.find(v => v.isAvailableForDates) || data[0];
        setSelectedVehicleId(prev =>
          data.some(v => v.vehicleId === prev && v.isAvailableForDates)
            ? prev
            : firstAvail?.vehicleId || ''
        );
      } catch (err: any) {
        if (active) setErrorMessage(err?.message || 'Unable to load rental fleet.');
      } finally {
        if (active) setLoadingVehicles(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [facility.facilityId, pickupDateTime, returnDateTime, wheelerFilter]);

  const selectedVehicle = vehicles.find(v => v.vehicleId === selectedVehicleId) || null;

  // Live duration & pricing calculation
  const startMs = new Date(pickupDateTime).getTime();
  const endMs = new Date(returnDateTime).getTime();
  const durationHours = Math.max(1, (endMs - startMs) / 3600000);
  const billableDays = Math.max(1, Math.ceil(durationHours / 24));

  const rentSubtotal = selectedVehicle
    ? selectedVehicle.pricePerHour && durationHours < 24 && durationHours >= 4
      ? Math.ceil(durationHours) * selectedVehicle.pricePerHour
      : billableDays * selectedVehicle.pricePerDay
    : 0;

  const driverCharge = withDriver && selectedVehicle?.wheelerType === '4W' ? billableDays * 800 : 0;
  const deliveryCharge = pickupMode === 'DELIVERY' && facility.offersDelivery ? (facility.deliveryFeeFlat || 150) : 0;
  const totalPayable = rentSubtotal + driverCharge + deliveryCharge;
  const securityDeposit = selectedVehicle?.securityDepositAmount || 0;

  const handleIdUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingId(true);
    setErrorMessage('');
    try {
      const res = await uploadFileToStorage(file, 'renter-ids');
      setIdProofName(res.fileName);
      setIdProofUrl(res.publicUrl);
    } catch (err: any) {
      setErrorMessage(err?.message || 'ID upload failed.');
    } finally {
      setUploadingId(false);
    }
  };

  const handleBookVehicle = async () => {
    if (!selectedVehicle) {
      setErrorMessage('Please select an available vehicle first.');
      return;
    }
    if (!selectedVehicle.isAvailableForDates) {
      setErrorMessage('This vehicle is not available for the chosen dates.');
      return;
    }
    if (endMs <= startMs) {
      setErrorMessage('Return date/time must be after pickup date/time.');
      return;
    }
    if (pickupMode === 'DELIVERY' && !pickupAddress.trim()) {
      setErrorMessage('Please enter a hotel or doorstep delivery address.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');
    try {
      const booking = await createCustomerRentalBooking({
        facilityId: facility.facilityId,
        vehicleId: selectedVehicle.vehicleId,
        startDateTime: new Date(pickupDateTime).toISOString(),
        endDateTime: new Date(returnDateTime).toISOString(),
        withDriver: selectedVehicle.wheelerType === '4W' ? withDriver : false,
        pickupMode: pickupMode === 'DELIVERY' ? 1 : 0,
        pickupAddress: pickupMode === 'DELIVERY' ? pickupAddress.trim() : undefined,
        dropMode: pickupMode === 'DELIVERY' ? 1 : 0,
        dropAddress: pickupMode === 'DELIVERY' ? pickupAddress.trim() : undefined,
        drivingLicenceNumber: drivingLicence.trim() || undefined,
        idProofUrl: idProofUrl || undefined,
        customerPhone: customerPhone.trim() || undefined,
        notes: `${selectedVehicle.wheelerType === '2W' ? '2-Wheeler' : '4-Wheeler'} online booking (${billableDays} day${billableDays > 1 ? 's' : ''})`,
      });
      onBookingConfirmed(booking);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Booking failed. Please ensure you are logged in.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <button
        onClick={onBack}
        style={{ background: 'transparent', border: 'none', color: '#94a3b8', fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px', width: 'fit-content' }}
      >
        <ArrowLeft size={16} />
        <span>Back to Search Results</span>
      </button>

      <div className="details-layout">
        {/* Left Column: Shop Info + Date Filter + Vehicle Selection */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
          {/* Shop Banner */}
          <div className="card-image-wrap" style={{ height: '260px', borderRadius: '20px' }}>
            <img
              src={facility.photos[0] || 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=800&q=80'}
              alt={facility.name}
            />
            <div className="card-overlay" />
            <div
              className="badge-tag rental"
              style={{ background: 'rgba(56, 189, 248, 0.2)', border: '1px solid rgba(56, 189, 248, 0.45)', color: '#38bdf8' }}
            >
              <Bike size={12} /> BIKE & CAR RENTALS
            </div>
            <div className="rating-badge">
              <Star size={12} fill="#fbbf24" />
              <span>{facility.rating}</span>
              <span style={{ color: '#94a3b8', fontWeight: 400 }}>({facility.reviewCount})</span>
            </div>
          </div>

          <div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'white', margin: '0 0 6px 0' }}>{facility.name}</h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap', fontSize: '0.82rem', color: '#94a3b8' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <MapPin size={14} color="#38bdf8" /> {facility.address}, {facility.district}
              </span>
              {facility.contactPhone && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#cbd5e1' }}>
                  <Phone size={13} color="#10b981" /> {facility.contactPhone}
                </span>
              )}
            </div>
            <p style={{ marginTop: '10px', fontSize: '0.88rem', color: '#cbd5e1', lineHeight: 1.5 }}>{facility.description}</p>
          </div>

          {/* Date Range + 2W/4W Filter Bar */}
          <div style={{ background: '#121826', border: '1px solid rgba(56, 189, 248, 0.25)', borderRadius: '16px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#38bdf8', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Calendar size={15} /> Select Trip Dates & Vehicle Category
              </span>

              <div style={{ display: 'flex', gap: '6px' }}>
                {(['ALL', '2W', '4W'] as const).map(tab => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setWheelerFilter(tab)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '8px',
                      border: '1px solid',
                      borderColor: wheelerFilter === tab ? '#38bdf8' : 'rgba(255,255,255,0.1)',
                      background: wheelerFilter === tab ? 'rgba(56, 189, 248, 0.2)' : '#0b111e',
                      color: wheelerFilter === tab ? '#ffffff' : '#94a3b8',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    {tab === '2W' && <Bike size={13} />}
                    {tab === '4W' && <Car size={13} />}
                    {tab === 'ALL' ? 'All Vehicles' : tab === '2W' ? '2-Wheelers' : '4-Wheelers'}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.72rem', color: '#94a3b8', display: 'block', marginBottom: '4px' }}>Pickup Date & Time</label>
                <input
                  type="datetime-local"
                  value={pickupDateTime}
                  onChange={e => setPickupDateTime(e.target.value)}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', background: '#0b111e', border: '1px solid var(--border-light)', color: 'white', fontSize: '0.82rem' }}
                />
              </div>
              <div>
                <label style={{ fontSize: '0.72rem', color: '#94a3b8', display: 'block', marginBottom: '4px' }}>Return Date & Time</label>
                <input
                  type="datetime-local"
                  value={returnDateTime}
                  onChange={e => setReturnDateTime(e.target.value)}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', background: '#0b111e', border: '1px solid var(--border-light)', color: 'white', fontSize: '0.82rem' }}
                />
              </div>
            </div>
          </div>

          {/* Available Vehicles Grid */}
          <div>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'white', marginBottom: '12px' }}>
              Choose Your Vehicle ({vehicles.length} listed)
            </h3>

            {loadingVehicles ? (
              <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8' }}>Checking live fleet availability...</div>
            ) : vehicles.length === 0 ? (
              <div style={{ padding: '28px', textAlign: 'center', background: '#121826', borderRadius: '14px', border: '1px solid var(--border-light)', color: '#94a3b8', fontSize: '0.85rem' }}>
                No vehicles match this category right now. Try switching between All, 2-Wheelers, and 4-Wheelers.
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '14px' }}>
                {vehicles.map(v => {
                  const isSelected = v.vehicleId === selectedVehicleId;
                  const is2W = v.wheelerType === '2W';
                  return (
                    <div
                      key={v.vehicleId}
                      onClick={() => v.isAvailableForDates && setSelectedVehicleId(v.vehicleId)}
                      style={{
                        background: isSelected ? 'rgba(56, 189, 248, 0.12)' : '#121826',
                        border: isSelected ? '2px solid #38bdf8' : '1px solid rgba(255, 255, 255, 0.08)',
                        borderRadius: '14px',
                        padding: '16px',
                        cursor: v.isAvailableForDates ? 'pointer' : 'not-allowed',
                        opacity: v.isAvailableForDates ? 1 : 0.55,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div>
                          <span style={{ fontSize: '0.68rem', fontWeight: 700, color: is2W ? '#38bdf8' : '#34d399', textTransform: 'uppercase' }}>
                            {is2W ? '2-Wheeler' : '4-Wheeler'} • {v.category}
                          </span>
                          <h4 style={{ margin: '2px 0 0 0', fontSize: '1rem', fontWeight: 800, color: 'white' }}>
                            {v.make} {v.model}
                          </h4>
                          <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                            {v.color} {v.year ? `(${v.year})` : ''} • {v.registrationNumber}
                          </span>
                        </div>

                        <span style={{
                          padding: '3px 8px',
                          borderRadius: '12px',
                          fontSize: '0.65rem',
                          fontWeight: 700,
                          background: v.isAvailableForDates ? 'rgba(16, 185, 129, 0.18)' : 'rgba(239, 68, 68, 0.18)',
                          color: v.isAvailableForDates ? '#34d399' : '#f87171',
                        }}>
                          {v.isAvailableForDates ? 'AVAILABLE' : 'BOOKED'}
                        </span>
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', fontSize: '0.72rem', color: '#cbd5e1' }}>
                        <span><Gauge size={11} /> {v.transmission}</span>
                        <span><Fuel size={11} /> {v.fuelType}</span>
                        <span>{v.seats} Seats</span>
                        {v.freeKmPerDay && <span>{v.freeKmPerDay} km/day free</span>}
                        {is2W && v.helmetIncluded && <span style={{ color: '#38bdf8' }}>✓ 2 Free Helmets</span>}
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '10px', marginTop: 'auto' }}>
                        <div>
                          <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fbbf24' }}>₹{v.pricePerDay}</span>
                          <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}> / day</span>
                        </div>
                        <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Deposit: ₹{v.securityDepositAmount}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <FacilityReviewsSection facilityId={facility.facilityId} />
        </div>

        {/* Right Column: Sticky Rental Checkout Card */}
        <div className="booking-sidebar-card" style={{ borderColor: 'rgba(56, 189, 248, 0.35)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
            <Key size={18} color="#38bdf8" />
            <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: 'white' }}>Confirm Vehicle Rental</h3>
          </div>

          {selectedVehicle ? (
            <div style={{ padding: '12px', borderRadius: '12px', background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.25)', marginBottom: '14px' }}>
              <div style={{ fontWeight: 800, color: 'white', fontSize: '0.95rem' }}>
                {selectedVehicle.make} {selectedVehicle.model}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#38bdf8', fontFamily: 'monospace', marginTop: '2px' }}>
                {selectedVehicle.registrationNumber} • {billableDays} Day{billableDays > 1 ? 's' : ''}
              </div>
            </div>
          ) : (
            <div style={{ padding: '12px', borderRadius: '12px', background: '#0b111e', color: '#94a3b8', fontSize: '0.8rem', marginBottom: '14px' }}>
              Select an available vehicle on the left to continue.
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {/* 4-Wheeler Driver Option */}
            {selectedVehicle?.wheelerType === '4W' && facility.offersDriver && (
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', color: '#cbd5e1', cursor: 'pointer', background: '#0b111e', padding: '10px', borderRadius: '10px', border: '1px solid var(--border-light)' }}>
                <input
                  type="checkbox"
                  checked={withDriver}
                  onChange={e => setWithDriver(e.target.checked)}
                  style={{ accentColor: '#10b981' }}
                />
                <span>Include Chauffeur / Driver (+₹800/day)</span>
              </label>
            )}

            {/* Pickup / Delivery Mode */}
            <div>
              <label style={{ fontSize: '0.72rem', color: '#94a3b8', display: 'block', marginBottom: '4px' }}>Pickup & Drop Preference</label>
              <div style={{ display: 'grid', gridTemplateColumns: facility.offersDelivery ? '1fr 1fr' : '1fr', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setPickupMode('AT_SHOP')}
                  style={{
                    padding: '8px',
                    borderRadius: '8px',
                    border: '1px solid',
                    borderColor: pickupMode === 'AT_SHOP' ? '#38bdf8' : 'var(--border-light)',
                    background: pickupMode === 'AT_SHOP' ? 'rgba(56, 189, 248, 0.18)' : '#0b111e',
                    color: pickupMode === 'AT_SHOP' ? 'white' : '#94a3b8',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Pickup at Hub (Free)
                </button>
                {facility.offersDelivery && (
                  <button
                    type="button"
                    onClick={() => setPickupMode('DELIVERY')}
                    style={{
                      padding: '8px',
                      borderRadius: '8px',
                      border: '1px solid',
                      borderColor: pickupMode === 'DELIVERY' ? '#38bdf8' : 'var(--border-light)',
                      background: pickupMode === 'DELIVERY' ? 'rgba(56, 189, 248, 0.18)' : '#0b111e',
                      color: pickupMode === 'DELIVERY' ? 'white' : '#94a3b8',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '4px',
                    }}
                  >
                    <Truck size={13} /> Delivery (+₹{facility.deliveryFeeFlat || 150})
                  </button>
                )}
              </div>
            </div>

            {pickupMode === 'DELIVERY' && (
              <input
                type="text"
                placeholder="Hotel / Railway Station / Delivery Address *"
                value={pickupAddress}
                onChange={e => setPickupAddress(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', background: '#0b111e', border: '1px solid var(--border-light)', color: 'white', fontSize: '0.82rem' }}
              />
            )}

            {/* Renter Verification: Driving Licence + Phone + ID Upload */}
            <div>
              <label style={{ fontSize: '0.72rem', color: '#94a3b8', display: 'block', marginBottom: '4px' }}>Driving Licence Number</label>
              <input
                type="text"
                placeholder="e.g. KL07 20220012345"
                value={drivingLicence}
                onChange={e => setDrivingLicence(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', background: '#0b111e', border: '1px solid var(--border-light)', color: 'white', fontSize: '0.82rem' }}
              />
            </div>

            <div>
              <label style={{ fontSize: '0.72rem', color: '#94a3b8', display: 'block', marginBottom: '4px' }}>Contact Phone (WhatsApp)</label>
              <input
                type="tel"
                placeholder="+91 98470 12345"
                value={customerPhone}
                onChange={e => setCustomerPhone(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', background: '#0b111e', border: '1px solid var(--border-light)', color: 'white', fontSize: '0.82rem' }}
              />
            </div>

            <div style={{ background: '#090d16', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <div style={{ fontSize: '0.72rem', color: '#cbd5e1', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                <div style={{ fontWeight: 700, color: 'white' }}>Driving Licence / ID Proof</div>
                <div style={{ color: '#94a3b8' }}>{idProofName || 'Optional pre-upload for faster pickup'}</div>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={handleIdUpload}
                style={{ display: 'none' }}
              />
              <button
                type="button"
                disabled={uploadingId}
                onClick={() => fileInputRef.current?.click()}
                style={{ padding: '6px 10px', borderRadius: '8px', background: 'rgba(56, 189, 248, 0.2)', border: '1px solid rgba(56, 189, 248, 0.4)', color: '#38bdf8', fontSize: '0.7rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' }}
              >
                <Upload size={12} /> {uploadingId ? 'Uploading...' : 'Upload ID'}
              </button>
            </div>

            {/* Price Breakdown */}
            <div style={{ background: '#090d16', borderRadius: '12px', padding: '14px', border: '1px solid rgba(255,255,255,0.06)', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.82rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#cbd5e1' }}>
                <span>Vehicle Rent ({billableDays} day{billableDays > 1 ? 's' : ''})</span>
                <span>₹{rentSubtotal.toLocaleString('en-IN')}</span>
              </div>
              {driverCharge > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#cbd5e1' }}>
                  <span>Chauffeur / Driver</span>
                  <span>₹{driverCharge.toLocaleString('en-IN')}</span>
                </div>
              )}
              {deliveryCharge > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#cbd5e1' }}>
                  <span>Doorstep Delivery</span>
                  <span>₹{deliveryCharge.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, color: 'white', fontSize: '0.98rem', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '8px', marginTop: '4px' }}>
                <span>Total Rental Payable</span>
                <span style={{ color: '#34d399' }}>₹{totalPayable.toLocaleString('en-IN')}</span>
              </div>
              <div style={{ fontSize: '0.72rem', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '5px', marginTop: '2px' }}>
                <Shield size={12} /> Refundable Security Deposit: ₹{securityDeposit.toLocaleString('en-IN')} (collected at pickup)
              </div>
            </div>

            {errorMessage && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '10px 12px', borderRadius: '10px', background: 'rgba(239, 68, 68, 0.14)', border: '1px solid rgba(239, 68, 68, 0.4)', color: '#fca5a5', fontSize: '0.78rem' }}>
                <AlertCircle size={15} />
                <span>{errorMessage}</span>
              </div>
            )}

            <button
              type="button"
              disabled={isSubmitting || !selectedVehicle || !selectedVehicle.isAvailableForDates}
              onClick={handleBookVehicle}
              style={{
                width: '100%',
                padding: '13px',
                borderRadius: '12px',
                border: 'none',
                background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                color: 'white',
                fontWeight: 800,
                fontSize: '0.88rem',
                cursor: isSubmitting ? 'wait' : 'pointer',
                opacity: isSubmitting || !selectedVehicle?.isAvailableForDates ? 0.65 : 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                boxShadow: '0 4px 16px rgba(2, 132, 199, 0.4)',
              }}
            >
              <CreditCard size={16} />
              <span>{isSubmitting ? 'CONFIRMING RENTAL...' : 'CONFIRM VEHICLE RENTAL'}</span>
            </button>

            <div style={{ fontSize: '0.72rem', color: '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}>
              <CheckCircle size={12} color="#10b981" /> Instant QR booking pass • Pay via UPI or Cash at hub
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

