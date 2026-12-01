import React, { useEffect, useState } from 'react';
import { FacilityReview } from '../types';
import { getFacilityReviews } from '../services/api';
import { Star, MessageSquare } from 'lucide-react';

interface FacilityReviewsSectionProps {
  facilityId: string;
}

export const FacilityReviewsSection: React.FC<FacilityReviewsSectionProps> = ({ facilityId }) => {
  const [reviews, setReviews] = useState<FacilityReview[]>([]);
  const [averageRating, setAverageRating] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await getFacilityReviews(facilityId);
        if (active) {
          setReviews(res.data || []);
          setAverageRating(res.averageRating || 0);
        }
      } catch {
        if (active) setReviews([]);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [facilityId]);

  return (
    <div style={{ background: '#121826', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '16px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'white', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
          <MessageSquare size={17} color="#fbbf24" />
          Customer Reviews ({reviews.length})
        </h3>
        {reviews.length > 0 && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.85rem', fontWeight: 800, color: '#fbbf24' }}>
            <Star size={14} fill="#fbbf24" /> {averageRating.toFixed(1)} / 5
          </span>
        )}
      </div>

      {loading ? (
        <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>Loading customer reviews...</div>
      ) : reviews.length === 0 ? (
        <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>
          No customer reviews yet. Book this facility and share your experience from My Tickets!
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {reviews.map(rev => (
            <div key={rev.reviewId} style={{ background: '#090d16', border: '1px solid rgba(255, 255, 255, 0.06)', borderRadius: '12px', padding: '12px 14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <span style={{ fontWeight: 700, color: '#f8fafc', fontSize: '0.85rem' }}>{rev.reviewerName}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', color: '#fbbf24', fontSize: '0.78rem', fontWeight: 700 }}>
                  {Array.from({ length: rev.rating }).map((_, idx) => (
                    <Star key={idx} size={12} fill="#fbbf24" />
                  ))}
                </span>
              </div>
              {rev.comment && (
                <p style={{ margin: '4px 0 6px 0', fontSize: '0.82rem', color: '#cbd5e1', lineHeight: 1.45 }}>{rev.comment}</p>
              )}
              <span style={{ fontSize: '0.7rem', color: '#64748b' }}>
                {new Date(rev.createdDate).toLocaleDateString('en-IN', { dateStyle: 'medium' })}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

