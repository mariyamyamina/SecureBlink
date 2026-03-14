import { useRef, useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, CameraOff, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface WebcamCaptureProps {
  onVideoReady: (video: HTMLVideoElement) => void;
  isActive: boolean;
  className?: string;
  showOverlay?: boolean;
  children?: React.ReactNode;
}

const WebcamCapture = ({
  onVideoReady,
  isActive,
  className,
  showOverlay = true,
  children
}: WebcamCaptureProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasPermission, setHasPermission] = useState(false);

  const startCamera = useCallback(async () => {
    if (!isActive || streamRef.current) return;

    setIsLoading(true);
    setError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user'
        },
        audio: false
      });

      streamRef.current = stream;
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setHasPermission(true);
        onVideoReady(videoRef.current);
      }
    } catch (err) {
      console.error('Camera error:', err);
      if (err instanceof Error) {
        if (err.name === 'NotAllowedError') {
          setError('Camera access denied. Please allow camera permissions.');
        } else if (err.name === 'NotFoundError') {
          setError('No camera found. Please connect a webcam.');
        } else {
          setError('Failed to access camera. Please try again.');
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, [isActive, onVideoReady]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setHasPermission(false);
  }, []);

  useEffect(() => {
    if (isActive) {
      startCamera();
    } else {
      stopCamera();
    }

    return () => {
      stopCamera();
    };
  }, [isActive, startCamera, stopCamera]);

  return (
    <div className={cn('relative overflow-hidden rounded-xl bg-secondary', className)}>
      {/* Video element */}
      <video
        ref={videoRef}
        className={cn(
          'w-full h-full object-cover transform scale-x-[-1]',
          !hasPermission && 'hidden'
        )}
        playsInline
        muted
      />

      {/* Loading state */}
      <AnimatePresence>
        {isLoading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 flex flex-col items-center justify-center bg-secondary"
          >
            <Loader2 className="w-12 h-12 text-primary animate-spin mb-4" />
            <p className="text-muted-foreground text-sm">Initializing camera...</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Error state */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 flex flex-col items-center justify-center bg-secondary p-6"
          >
            <CameraOff className="w-12 h-12 text-destructive mb-4" />
            <p className="text-destructive text-center text-sm">{error}</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Inactive state */}
      {!isActive && !isLoading && !error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-secondary">
          <Camera className="w-12 h-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground text-sm">Camera inactive</p>
        </div>
      )}

      {/* Face detection overlay */}
      {showOverlay && hasPermission && (
        <>
          {/* Corner brackets */}
          <div className="absolute inset-0 pointer-events-none">
            <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              {/* Top-left corner */}
              <path
                d="M25,5 L5,5 L5,25"
                fill="none"
                stroke="hsl(var(--primary))"
                strokeWidth="0.5"
                className="opacity-60"
              />
              {/* Top-right corner */}
              <path
                d="M75,5 L95,5 L95,25"
                fill="none"
                stroke="hsl(var(--primary))"
                strokeWidth="0.5"
                className="opacity-60"
              />
              {/* Bottom-left corner */}
              <path
                d="M25,95 L5,95 L5,75"
                fill="none"
                stroke="hsl(var(--primary))"
                strokeWidth="0.5"
                className="opacity-60"
              />
              {/* Bottom-right corner */}
              <path
                d="M75,95 L95,95 L95,75"
                fill="none"
                stroke="hsl(var(--primary))"
                strokeWidth="0.5"
                className="opacity-60"
              />
            </svg>
          </div>

          {/* Scan line effect */}
          <div className="scan-line" />
        </>
      )}

      {/* Children overlay (for status indicators, etc.) */}
      {children}
    </div>
  );
};

export default WebcamCapture;
