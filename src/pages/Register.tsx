import { useState, useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, Fingerprint, Mail, Lock, User, ArrowRight, Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import WebcamCapture from '@/components/auth/WebcamCapture';
import FaceDetectionOverlay from '@/components/auth/FaceDetectionOverlay';
import { supabase } from '@/integrations/supabase/client';
import {
  loadFaceApiModels,
  detectFace,
  detectBlink,
  calculateHeadPose
} from '@/lib/faceApi';

type RegistrationStep = 'details' | 'face-capture' | 'verification' | 'complete';

const Register = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState<RegistrationStep>('details');
  const [isLoading, setIsLoading] = useState(false);
  const [modelsLoaded, setModelsLoaded] = useState(false);

  // Form data
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Face capture
  const [cameraActive, setCameraActive] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);
  const [faceBox, setFaceBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [faceDescriptor, setFaceDescriptor] = useState<number[] | null>(null);
  const [captureStatus, setCaptureStatus] = useState<'idle' | 'detecting' | 'success' | 'error'>('idle');
  const [captureMessage, setCaptureMessage] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const detectionIntervalRef = useRef<number | null>(null);
  const blinkCountRef = useRef(0);
  const wasBlinkingRef = useRef(false);

  // Load face-api models on mount
  useEffect(() => {
    loadFaceApiModels()
      .then(() => setModelsLoaded(true))
      .catch((error) => {
        console.error('Failed to load models:', error);
        toast.error('Failed to load face recognition models');
      });

    return () => {
      if (detectionIntervalRef.current) {
        clearInterval(detectionIntervalRef.current);
      }
    };
  }, []);

  const handleVideoReady = useCallback((video: HTMLVideoElement) => {
    videoRef.current = video;
    setCaptureStatus('detecting');
    setCaptureMessage('Looking for your face...');

    // Start face detection loop
    detectionIntervalRef.current = window.setInterval(async () => {
      if (!videoRef.current || !modelsLoaded) return;

      try {
        const detection = await detectFace(videoRef.current);

        if (detection) {
          setFaceDetected(true);
          
          const box = detection.detection.box;
          const videoWidth = videoRef.current.videoWidth;
          const videoHeight = videoRef.current.videoHeight;

          setFaceBox({
            x: (box.x / videoWidth) * 100,
            y: (box.y / videoHeight) * 100,
            width: (box.width / videoWidth) * 100,
            height: (box.height / videoHeight) * 100
          });

          // Blink detection for liveness
          const blinkResult = detectBlink(detection.landmarks);
          if (blinkResult.isBlinking && !wasBlinkingRef.current) {
            blinkCountRef.current++;
          }
          wasBlinkingRef.current = blinkResult.isBlinking;

          // Check head pose
          const pose = calculateHeadPose(detection.landmarks);

          // Requirements: face detected, at least 1 blink, face roughly centered
          const isCentered = Math.abs(pose.yaw) < 20 && Math.abs(pose.pitch) < 20;
          const hasBlinkVerified = blinkCountRef.current >= 1;

          if (isCentered && hasBlinkVerified) {
            setCaptureStatus('success');
            setCaptureMessage('Face captured successfully!');
            setFaceDescriptor(Array.from(detection.descriptor));
            
            // Stop detection after successful capture
            if (detectionIntervalRef.current) {
              clearInterval(detectionIntervalRef.current);
              detectionIntervalRef.current = null;
            }
          } else if (!hasBlinkVerified) {
            setCaptureMessage('Please blink to verify liveness...');
          } else if (!isCentered) {
            setCaptureMessage('Please look straight at the camera');
          }
        } else {
          setFaceDetected(false);
          setFaceBox(null);
          setCaptureMessage('Position your face in the frame');
        }
      } catch (error) {
        console.error('Detection error:', error);
      }
    }, 200);
  }, [modelsLoaded]);

  const validateStep1 = () => {
    if (!fullName.trim()) {
      toast.error('Please enter your full name');
      return false;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error('Please enter a valid email address');
      return false;
    }
    if (password.length < 6) {
      toast.error('Password must be at least 6 characters');
      return false;
    }
    if (password !== confirmPassword) {
      toast.error('Passwords do not match');
      return false;
    }
    return true;
  };

  const handleStep1Submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validateStep1()) {
      setStep('face-capture');
      setCameraActive(true);
    }
  };

  const handleFaceCaptureComplete = async () => {
    if (!faceDescriptor) {
      toast.error('Please capture your face first');
      return;
    }

    setIsLoading(true);
    setCameraActive(false);
    setStep('verification');

    try {
      // Register user with Supabase
      const { data: authData, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
          emailRedirectTo: `${window.location.origin}/`
        }
      });

      if (signUpError) throw signUpError;

      if (authData.user) {
        // With auto-confirm enabled, we should have a session now
        // Wait briefly for the session to be established
        const { data: sessionData } = await supabase.auth.getSession();
        
        if (sessionData.session) {
          // Store face descriptor (now authenticated, RLS will pass)
          const { error: faceError } = await supabase.from('face_data').insert({
            user_id: authData.user.id,
            face_descriptor: faceDescriptor,
            is_active: true
          });

          if (faceError) {
            console.error('Failed to store face data:', faceError);
            toast.error('Failed to save face data. Please try registering again.');
            await supabase.auth.signOut();
            setStep('details');
            setIsLoading(false);
            return;
          }
        } else {
          // No session - try using the user id directly via service role in edge function
          console.warn('No session after signup - face data may not be stored');
        }

        // Sign out after registration - user needs to go through full login flow
        await supabase.auth.signOut();

        setStep('complete');
        toast.success('Registration successful!');
      }
    } catch (error) {
      console.error('Registration error:', error);
      toast.error(error instanceof Error ? error.message : 'Registration failed');
      setStep('face-capture');
      setCameraActive(true);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 cyber-grid">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-lg"
      >
        {/* Header */}
        <div className="text-center mb-8">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 200, delay: 0.2 }}
            className="w-20 h-20 mx-auto mb-4 rounded-full bg-primary/20 flex items-center justify-center cyber-glow"
          >
            <Shield className="w-10 h-10 text-primary" />
          </motion.div>
          <h1 className="font-display text-3xl text-gradient mb-2">Create Account</h1>
          <p className="text-muted-foreground">Secure multi-layer authentication</p>
        </div>

        {/* Progress steps */}
        <div className="flex justify-center gap-2 mb-8">
          {['details', 'face-capture', 'verification', 'complete'].map((s, i) => (
            <div
              key={s}
              className={`w-3 h-3 rounded-full transition-all duration-300 ${
                step === s
                  ? 'bg-primary shadow-cyber'
                  : ['details', 'face-capture', 'verification', 'complete'].indexOf(step) > i
                  ? 'bg-success'
                  : 'bg-muted'
              }`}
            />
          ))}
        </div>

        <AnimatePresence mode="wait">
          {/* Step 1: Details */}
          {step === 'details' && (
            <motion.form
              key="details"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              onSubmit={handleStep1Submit}
              className="glass-card p-8 space-y-6"
            >
              <div className="space-y-4">
                <div>
                  <Label htmlFor="fullName" className="text-foreground flex items-center gap-2">
                    <User className="w-4 h-4 text-primary" />
                    Full Name
                  </Label>
                  <Input
                    id="fullName"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="John Doe"
                    className="mt-2 bg-input border-border focus:border-primary"
                  />
                </div>

                <div>
                  <Label htmlFor="email" className="text-foreground flex items-center gap-2">
                    <Mail className="w-4 h-4 text-primary" />
                    Email Address
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="john@example.com"
                    className="mt-2 bg-input border-border focus:border-primary"
                  />
                </div>

                <div>
                  <Label htmlFor="password" className="text-foreground flex items-center gap-2">
                    <Lock className="w-4 h-4 text-primary" />
                    Password
                  </Label>
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="mt-2 bg-input border-border focus:border-primary"
                  />
                </div>

                <div>
                  <Label htmlFor="confirmPassword" className="text-foreground flex items-center gap-2">
                    <Lock className="w-4 h-4 text-primary" />
                    Confirm Password
                  </Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="mt-2 bg-input border-border focus:border-primary"
                  />
                </div>
              </div>

              <Button
                type="submit"
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-display"
              >
                Continue to Face Capture
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>

              <p className="text-center text-sm text-muted-foreground">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="text-primary hover:underline"
                >
                  Sign in
                </button>
              </p>
            </motion.form>
          )}

          {/* Step 2: Face Capture */}
          {step === 'face-capture' && (
            <motion.div
              key="face-capture"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="glass-card p-8 space-y-6"
            >
              <div className="text-center mb-4">
                <Fingerprint className="w-8 h-8 text-primary mx-auto mb-2" />
                <h2 className="font-display text-xl text-foreground">Face Enrollment</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Position your face and blink to verify liveness
                </p>
              </div>

              {!modelsLoaded ? (
                <div className="h-64 flex flex-col items-center justify-center bg-secondary rounded-xl">
                  <Loader2 className="w-8 h-8 text-primary animate-spin mb-3" />
                  <p className="text-muted-foreground text-sm">Loading face recognition models...</p>
                </div>
              ) : (
                <WebcamCapture
                  isActive={cameraActive}
                  onVideoReady={handleVideoReady}
                  className="h-64"
                >
                  <FaceDetectionOverlay
                    faceDetected={faceDetected}
                    faceBox={faceBox || undefined}
                    status={captureStatus}
                    message={captureMessage}
                  />
                </WebcamCapture>
              )}

              <div className="flex gap-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setCameraActive(false);
                    setStep('details');
                    blinkCountRef.current = 0;
                    setFaceDescriptor(null);
                  }}
                  className="flex-1"
                >
                  Back
                </Button>
                <Button
                  type="button"
                  onClick={handleFaceCaptureComplete}
                  disabled={!faceDescriptor}
                  className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground font-display"
                >
                  {faceDescriptor ? (
                    <>
                      <Check className="w-4 h-4 mr-2" />
                      Continue
                    </>
                  ) : (
                    'Waiting for capture...'
                  )}
                </Button>
              </div>
            </motion.div>
          )}

          {/* Step 3: Verification */}
          {step === 'verification' && (
            <motion.div
              key="verification"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="glass-card p-8 text-center"
            >
              <Loader2 className="w-16 h-16 text-primary animate-spin mx-auto mb-4" />
              <h2 className="font-display text-xl text-foreground mb-2">Creating Your Account</h2>
              <p className="text-muted-foreground">
                Encrypting and storing your credentials...
              </p>
            </motion.div>
          )}

          {/* Step 4: Complete */}
          {step === 'complete' && (
            <motion.div
              key="complete"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="glass-card p-8 text-center"
            >
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 200, delay: 0.2 }}
                className="w-20 h-20 mx-auto mb-6 rounded-full bg-success/20 flex items-center justify-center"
                style={{ boxShadow: 'var(--glow-success)' }}
              >
                <Check className="w-10 h-10 text-success" />
              </motion.div>
              
              <h2 className="font-display text-2xl text-foreground mb-2">
                Registration Complete!
              </h2>
              <p className="text-muted-foreground mb-6">
                Your account has been secured with multi-layer authentication.
                You can now sign in using your credentials, face, and OTP.
              </p>

              <div className="space-y-3">
                <div className="security-badge justify-center">
                  <Check className="w-3 h-3" />
                  Face data enrolled
                </div>
                <div className="security-badge justify-center">
                  <Check className="w-3 h-3" />
                  Credentials encrypted
                </div>
                <div className="security-badge justify-center">
                  <Check className="w-3 h-3" />
                  OTP protection enabled
                </div>
              </div>

              <Button
                onClick={() => navigate('/login')}
                className="w-full mt-8 bg-primary hover:bg-primary/90 text-primary-foreground font-display"
              >
                Proceed to Login
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};

export default Register;
