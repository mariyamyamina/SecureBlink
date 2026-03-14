import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Eye, RotateCcw, Check, X, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

type ChallengeType = 'blink' | 'turn_left' | 'turn_right';

interface LivenessChallengeProps {
  isActive: boolean;
  onChallengeComplete: (success: boolean) => void;
  currentChallenge: ChallengeType | null;
  challengeProgress: number;
  isBlinking: boolean;
  headYaw: number;
}

const challenges: { type: ChallengeType; instruction: string; icon: React.ReactNode }[] = [
  { type: 'blink', instruction: 'Please blink your eyes', icon: <Eye className="w-6 h-6" /> },
  { type: 'turn_left', instruction: 'Turn your head left', icon: <RotateCcw className="w-6 h-6" /> },
  { type: 'turn_right', instruction: 'Turn your head right', icon: <RotateCcw className="w-6 h-6 scale-x-[-1]" /> },
];

const LivenessChallenge = ({
  isActive,
  onChallengeComplete,
  currentChallenge,
  challengeProgress,
  isBlinking,
  headYaw
}: LivenessChallengeProps) => {
  const [completedChallenges, setCompletedChallenges] = useState<Set<ChallengeType>>(new Set());
  const [currentIndex, setCurrentIndex] = useState(0);
  const [status, setStatus] = useState<'pending' | 'detecting' | 'success' | 'failed'>('pending');

  const getCurrentChallengeData = () => {
    return challenges[currentIndex] || challenges[0];
  };

  const checkChallenge = useCallback(() => {
    const challenge = getCurrentChallengeData();
    
    if (challenge.type === 'blink' && isBlinking) {
      return true;
    }
    if (challenge.type === 'turn_left' && headYaw < -15) {
      return true;
    }
    if (challenge.type === 'turn_right' && headYaw > 15) {
      return true;
    }
    return false;
  }, [currentIndex, isBlinking, headYaw]);

  useEffect(() => {
    if (!isActive || !currentChallenge) return;

    if (checkChallenge()) {
      setStatus('success');
      const newCompleted = new Set(completedChallenges);
      newCompleted.add(currentChallenge);
      setCompletedChallenges(newCompleted);

      if (newCompleted.size >= challenges.length) {
        setTimeout(() => {
          onChallengeComplete(true);
        }, 500);
      } else {
        setTimeout(() => {
          setCurrentIndex(prev => prev + 1);
          setStatus('pending');
        }, 1000);
      }
    }
  }, [isActive, currentChallenge, checkChallenge, completedChallenges, onChallengeComplete]);

  if (!isActive) return null;

  const currentChallengeData = getCurrentChallengeData();

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 bg-background/60 backdrop-blur-sm flex flex-col items-center justify-center p-4"
    >
      <div className="glass-card p-6 max-w-sm w-full text-center">
        <h3 className="font-display text-lg mb-4 text-gradient">Liveness Detection</h3>
        
        {/* Progress indicators */}
        <div className="flex justify-center gap-2 mb-6">
          {challenges.map((challenge, index) => (
            <div
              key={challenge.type}
              className={cn(
                'w-3 h-3 rounded-full transition-all duration-300',
                completedChallenges.has(challenge.type)
                  ? 'bg-success shadow-success'
                  : index === currentIndex
                  ? 'bg-primary animate-pulse shadow-cyber'
                  : 'bg-muted'
              )}
            />
          ))}
        </div>

        {/* Current challenge */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentChallengeData.type}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="flex flex-col items-center gap-4"
          >
            <div className={cn(
              'w-16 h-16 rounded-full flex items-center justify-center transition-all duration-300',
              status === 'success' ? 'bg-success/20 text-success' : 'bg-primary/20 text-primary'
            )}>
              {status === 'success' ? (
                <Check className="w-8 h-8" />
              ) : status === 'detecting' ? (
                <Loader2 className="w-8 h-8 animate-spin" />
              ) : (
                currentChallengeData.icon
              )}
            </div>

            <p className="text-foreground font-medium">
              {status === 'success' ? 'Challenge passed!' : currentChallengeData.instruction}
            </p>

            {/* Progress bar */}
            <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-primary"
                initial={{ width: 0 }}
                animate={{ width: `${challengeProgress}%` }}
                transition={{ duration: 0.3 }}
              />
            </div>

            <p className="text-xs text-muted-foreground">
              Challenge {currentIndex + 1} of {challenges.length}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
};

export default LivenessChallenge;
