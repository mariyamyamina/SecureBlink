import { motion } from 'framer-motion';
import { Check, X, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FaceDetectionOverlayProps {
  faceDetected: boolean;
  faceBox?: { x: number; y: number; width: number; height: number };
  status: 'idle' | 'detecting' | 'success' | 'error';
  message?: string;
}

const FaceDetectionOverlay = ({
  faceDetected,
  faceBox,
  status,
  message
}: FaceDetectionOverlayProps) => {
  const getStatusColor = () => {
    switch (status) {
      case 'success':
        return 'border-success shadow-success';
      case 'error':
        return 'border-destructive shadow-destructive';
      case 'detecting':
        return 'border-primary shadow-cyber';
      default:
        return 'border-muted-foreground';
    }
  };

  const getStatusIcon = () => {
    switch (status) {
      case 'success':
        return <Check className="w-5 h-5 text-success" />;
      case 'error':
        return <X className="w-5 h-5 text-destructive" />;
      case 'detecting':
        return <AlertCircle className="w-5 h-5 text-primary animate-pulse" />;
      default:
        return null;
    }
  };

  return (
    <>
      {/* Face bounding box */}
      {faceDetected && faceBox && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className={cn(
            'absolute border-2 rounded-lg transition-all duration-300',
            getStatusColor()
          )}
          style={{
            left: `${faceBox.x}%`,
            top: `${faceBox.y}%`,
            width: `${faceBox.width}%`,
            height: `${faceBox.height}%`,
            transform: 'scaleX(-1)' // Mirror to match video
          }}
        >
          {/* Corner indicators */}
          <div className="absolute -top-1 -left-1 w-3 h-3 border-t-2 border-l-2 border-current" />
          <div className="absolute -top-1 -right-1 w-3 h-3 border-t-2 border-r-2 border-current" />
          <div className="absolute -bottom-1 -left-1 w-3 h-3 border-b-2 border-l-2 border-current" />
          <div className="absolute -bottom-1 -right-1 w-3 h-3 border-b-2 border-r-2 border-current" />
        </motion.div>
      )}

      {/* Status indicator */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="absolute bottom-4 left-1/2 transform -translate-x-1/2"
      >
        <div className={cn(
          'glass-card px-4 py-2 flex items-center gap-2',
          status === 'success' && 'border-success/50',
          status === 'error' && 'border-destructive/50'
        )}>
          {getStatusIcon()}
          <span className={cn(
            'text-sm font-medium',
            status === 'success' && 'text-success',
            status === 'error' && 'text-destructive'
          )}>
            {message || (faceDetected ? 'Face detected' : 'No face detected')}
          </span>
        </div>
      </motion.div>
    </>
  );
};

export default FaceDetectionOverlay;
