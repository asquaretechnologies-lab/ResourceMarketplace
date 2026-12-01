import React, { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, AlertCircle } from 'lucide-react';

interface QrCameraScannerProps {
  onScan: (decodedText: string) => void;
  onClose: () => void;
}

export const QrCameraScanner: React.FC<QrCameraScannerProps> = ({ onScan, onClose }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [statusMsg, setStatusMsg] = useState('Starting camera...');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let animationId = 0;
    let stopped = false;

    const startCamera = async () => {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          setErrorMsg('Camera access is not supported in this browser or requires HTTPS.');
          return;
        }

        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });

        if (stopped) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const BarcodeDetectorCtor = (window as any).BarcodeDetector;
        if (!BarcodeDetectorCtor) {
          setStatusMsg('Camera active — live QR auto-detect requires Chrome/Edge/Android. You may also type the token below.');
          return;
        }

        const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
        setStatusMsg('Point camera at customer QR booking pass...');

        const detectFrame = async () => {
          if (stopped) return;
          try {
            if (videoRef.current && videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA) {
              const codes = await detector.detect(videoRef.current);
              if (codes && codes.length > 0 && codes[0].rawValue) {
                stopped = true;
                onScan(codes[0].rawValue);
                return;
              }
            }
          } catch {
            // Ignore transient frame decode errors
          }
          animationId = requestAnimationFrame(detectFrame);
        };

        animationId = requestAnimationFrame(detectFrame);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Unable to access camera. Check browser permissions.');
      }
    };

    startCamera();

    return () => {
      stopped = true;
      if (animationId) cancelAnimationFrame(animationId);
      if (stream) {
        stream.getTracks().forEach(t => t.stop());
      }
    };
  }, [onScan]);

  return (
    <div style={{ background: '#090d16', border: '1px solid rgba(16, 185, 129, 0.4)', borderRadius: '14px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#34d399', fontSize: '0.8rem', fontWeight: 700 }}>
          <Camera size={15} /> Live Camera QR Scanner
        </span>
        <button
          type="button"
          onClick={onClose}
          style={{ padding: '4px 10px', borderRadius: '8px', background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.35)', color: '#f87171', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
        >
          <CameraOff size={12} /> Stop Camera
        </button>
      </div>

      {errorMsg ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px', borderRadius: '10px', background: 'rgba(239, 68, 68, 0.12)', color: '#fca5a5', fontSize: '0.78rem' }}>
          <AlertCircle size={15} />
          <span>{errorMsg}</span>
        </div>
      ) : (
        <>
          <div style={{ position: 'relative', borderRadius: '10px', overflow: 'hidden', background: '#000', aspectRatio: '16 / 9' }}>
            <video
              ref={videoRef}
              muted
              playsInline
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
            <div style={{ position: 'absolute', inset: '18% 28%', border: '2px solid #10b981', borderRadius: '12px', boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.35)', pointerEvents: 'none' }} />
          </div>
          <span style={{ fontSize: '0.74rem', color: '#94a3b8', textAlign: 'center' }}>{statusMsg}</span>
        </>
      )}
    </div>
  );
};

