import { useState, useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, Fingerprint, Mail, Lock, ArrowRight, Loader2, Eye, RotateCcw, KeyRound, Smile } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import WebcamCapture from '@/components/auth/WebcamCapture';
import FaceDetectionOverlay from '@/components/auth/FaceDetectionOverlay';
import SecurityStep from '@/components/auth/SecurityStep';
import OTPInput from '@/components/auth/OTPInput';
import { supabase } from '@/integrations/supabase/client';
import {
  loadFaceApiModels,
  detectFace,
  detectFaceFast,
  detectBlink,
  detectMouthOpen,
  calculateHeadPose,
  isFaceMatch,
  analyzeTexture
} from '@/lib/faceApi';

type LoginStep = 'credentials' | 'face-verify' | 'liveness' | 'otp' | 'success';
type ChallengeType = 'blink' | 'turn_left' | 'turn_right' | 'open_mouth';

const CHALLENGES: ChallengeType[] = ['blink', 'open_mouth', 'turn_left', 'turn_right'];

const Login = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState<LoginStep>('credentials');
  const [isLoading, setIsLoading] = useState(false);
  const [modelsLoaded, setModelsLoaded] = useState(false);

  // Form data
  const [email, setEmail] = useState('');
  const emailRef = useRef('');
  const [password, setPassword] = useState('');
  const [userId, setUserId] = useState<string | null>(null);
  const userIdRef = useRef<string | null>(null);
  const [storedDescriptor, setStoredDescriptor] = useState<number[] | null>(null);

  // Face verification
  const [cameraActive, setCameraActive] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);
  const [faceBox, setFaceBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [faceStatus, setFaceStatus] = useState<'idle' | 'detecting' | 'success' | 'error'>('idle');
  const [faceMessage, setFaceMessage] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const runningRef = useRef(false);

  // Liveness detection
  const [livenessComplete, setLivenessComplete] = useState(false);
  const [currentChallengeIndex, setCurrentChallengeIndex] = useState(0);
  const [challengeProgress, setChallengeProgress] = useState(0);
  const [completedChallenges, setCompletedChallenges] = useState<Set<ChallengeType>>(new Set());
  const blinkCountRef = useRef(0);
  const wasBlinkingRef = useRef(false);
  const mouthOpenCountRef = useRef(0);
  const wasMouthOpenRef = useRef(false);

  // OTP
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Texture analysis result
  const [textureOk, setTextureOk] = useState(false);

  const currentChallenge = CHALLENGES[currentChallengeIndex] || null;

  // Security steps
  const getSecuritySteps = () => [
    {
      step: 1,
      title: 'Face Recognition',
      description: 'Verifying identity + skin texture analysis',
      icon: <Fingerprint className="w-4 h-4" />,
      status: step === 'face-verify' ? 'active' : 
              ['liveness', 'otp', 'success'].includes(step) ? 'completed' : 'pending'
    },
    {
      step: 2,
      title: 'Liveness Detection',
      description: 'Blink, lip movement & head tracking',
      icon: <Eye className="w-4 h-4" />,
      status: step === 'liveness' ? 'active' :
              ['otp', 'success'].includes(step) ? 'completed' : 'pending'
    },
    {
      step: 3,
      title: 'OTP Verification',
      description: 'One-time password sent to your email',
      icon: <KeyRound className="w-4 h-4" />,
      status: step === 'otp' ? 'active' :
              step === 'success' ? 'completed' : 'pending'
    }
  ];

  // Load face-api models
  useEffect(() => {
    loadFaceApiModels()
      .then(() => setModelsLoaded(true))
      .catch((error) => {
        console.error('Failed to load models:', error);
        toast.error('Failed to load face recognition models');
      });

    return () => {
      runningRef.current = false;
    };
  }, []);

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown(prev => {
        if (prev <= 1) { clearInterval(timer); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!email.trim() || !password.trim()) {
      toast.error('Please enter email and password');
      return;
    }

    setIsLoading(true);

    try {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (authError) throw authError;

      if (authData.user) {
        setUserId(authData.user.id);
        userIdRef.current = authData.user.id;
        emailRef.current = email;

        // Check approval status
        const { data: profileData } = await supabase
          .from('profiles')
          .select('status')
          .eq('user_id', authData.user.id)
          .single();

        // if (profileData?.status === 'pending') {
        //   await supabase.auth.signOut();
        //   toast.error('Your account is pending admin approval. Please wait.');
        //   setIsLoading(false);
        //   return;
        // }

        if (profileData?.status === 'rejected') {
          await supabase.auth.signOut();
          toast.error('Your account has been rejected by the administrator.');
          setIsLoading(false);
          return;
        }

        // Check if user is admin - redirect to admin panel
        const { data: roleData } = await supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', authData.user.id)
          .eq('role', 'admin')
          .maybeSingle();

        if (roleData) {
          // Admin user - skip biometric checks, go straight to dashboard
          setStep('success');
          toast.success('Admin login successful!');
          setTimeout(() => navigate('/admin'), 1500);
          setIsLoading(false);
          return;
        }

        const { data: faceData, error: faceError } = await supabase
          .from('face_data')
          .select('face_descriptor')
          .eq('user_id', authData.user.id)
          .eq('is_active', true)
          .single();

        // Sign out - need all auth layers
        await supabase.auth.signOut();

        if (faceError || !faceData) {
          toast.error('No face data enrolled. Please register again.');
          setIsLoading(false);
          return;
        }

        const descriptorData = faceData.face_descriptor as unknown;
        if (Array.isArray(descriptorData)) {
          setStoredDescriptor(descriptorData as number[]);
        } else {
          toast.error('Invalid face data format');
          setIsLoading(false);
          return;
        }

        setStep('face-verify');
        setCameraActive(true);
      }
    } catch (error) {
      console.error('Login error:', error);
      toast.error(error instanceof Error ? error.message : 'Invalid credentials');
    } finally {
      setIsLoading(false);
    }
  };

  // Non-blocking sequential detection loop for face verification
  const runFaceVerificationLoop = useCallback(async () => {
    runningRef.current = true;

    while (runningRef.current && videoRef.current && storedDescriptor) {
      try {
        const detection = await detectFace(videoRef.current);

        if (!runningRef.current) break;

        if (detection) {
          setFaceDetected(true);
          
          const box = detection.detection.box;
          const videoWidth = videoRef.current!.videoWidth;
          const videoHeight = videoRef.current!.videoHeight;

          setFaceBox({
            x: (box.x / videoWidth) * 100,
            y: (box.y / videoHeight) * 100,
            width: (box.width / videoWidth) * 100,
            height: (box.height / videoHeight) * 100
          });

          // Check face match
          const isMatch = isFaceMatch(detection.descriptor, storedDescriptor);

          // Check skin texture
          const texture = analyzeTexture(videoRef.current!, detection.detection);

          if (isMatch && texture.isLikelyReal) {
            setFaceStatus('success');
            setFaceMessage('Face verified! Proceeding to liveness check...');
            setTextureOk(true);
            runningRef.current = false;

            setTimeout(() => {
              setStep('liveness');
              setCameraActive(true);
              startLivenessLoop();
            }, 800);
          } else if (isMatch && !texture.isLikelyReal) {
            setFaceStatus('error');
            setFaceMessage('Possible spoof detected. Move closer to camera.');
          } else {
            setFaceStatus('error');
            setFaceMessage('Face does not match. Please try again.');
          }
        } else {
          setFaceDetected(false);
          setFaceBox(null);
          setFaceMessage('Position your face in the frame');
        }
      } catch (error) {
        console.error('Detection error:', error);
      }

      // Small delay to prevent CPU hammering, but no stacking
      await new Promise(r => setTimeout(r, 50));
    }
  }, [storedDescriptor]);

  // Non-blocking sequential detection loop for liveness
  const startLivenessLoop = useCallback(async () => {
    runningRef.current = true;
    blinkCountRef.current = 0;
    wasBlinkingRef.current = false;
    mouthOpenCountRef.current = 0;
    wasMouthOpenRef.current = false;

    let challengeIdx = 0;

    while (runningRef.current && videoRef.current) {
      try {
        // Use fast detection (no descriptor needed) for liveness
        const detection = await detectFaceFast(videoRef.current);

        if (!runningRef.current) break;

        if (detection) {
          const blinkResult = detectBlink(detection.landmarks);
          const mouthResult = detectMouthOpen(detection.landmarks);
          const pose = calculateHeadPose(detection.landmarks);

          // Track blinks
          if (blinkResult.isBlinking && !wasBlinkingRef.current) {
            blinkCountRef.current++;
          }
          wasBlinkingRef.current = blinkResult.isBlinking;

          // Track mouth opens
          if (mouthResult.isOpen && !wasMouthOpenRef.current) {
            mouthOpenCountRef.current++;
          }
          wasMouthOpenRef.current = mouthResult.isOpen;

          const challenge = CHALLENGES[challengeIdx];
          let passed = false;
          let progress = 0;

          if (challenge === 'blink') {
            progress = (blinkCountRef.current / 2) * 100;
            passed = blinkCountRef.current >= 2;
          } else if (challenge === 'open_mouth') {
            progress = (mouthOpenCountRef.current / 2) * 100;
            passed = mouthOpenCountRef.current >= 2;
          } else if (challenge === 'turn_left') {
            progress = Math.min(100, (Math.abs(Math.min(0, pose.yaw)) / 20) * 100);
            passed = pose.yaw < -20;
          } else if (challenge === 'turn_right') {
            progress = Math.min(100, (Math.max(0, pose.yaw) / 20) * 100);
            passed = pose.yaw > 20;
          }

          setChallengeProgress(Math.min(100, progress));

          if (passed) {
            setCompletedChallenges(prev => {
              const n = new Set(prev);
              n.add(challenge);
              return n;
            });

            if (challengeIdx < CHALLENGES.length - 1) {
              challengeIdx++;
              setCurrentChallengeIndex(challengeIdx);
              setChallengeProgress(0);
              blinkCountRef.current = 0;
              mouthOpenCountRef.current = 0;
              // Brief pause between challenges
              await new Promise(r => setTimeout(r, 400));
            } else {
              // All done
              runningRef.current = false;
              setLivenessComplete(true);
              setCameraActive(false);
              handleLivenessComplete();
              break;
            }
          }
        }
      } catch (error) {
        console.error('Liveness detection error:', error);
      }

      await new Promise(r => setTimeout(r, 50));
    }
  }, []);

  const handleVideoReady = useCallback((video: HTMLVideoElement) => {
    videoRef.current = video;
    setFaceStatus('detecting');
    setFaceMessage('Looking for your face...');
    runFaceVerificationLoop();
  }, [runFaceVerificationLoop]);

  const handleLivenessComplete = async () => {
    setStep('otp');
    setIsLoading(true);

    try {
      const currentEmail = emailRef.current;
      console.log('Sending OTP to:', currentEmail);
      const response = await supabase.functions.invoke('send-otp', {
        body: { email: currentEmail, userId: userIdRef.current }
      });

      if (response.error) throw response.error;

      setOtpSent(true);
      setResendCooldown(60);
      toast.success('OTP sent to your email. Check your inbox!');
    } catch (error) {
      console.error('OTP error:', error);
      toast.error('Failed to send OTP. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOTP = async () => {
    if (resendCooldown > 0) return;
    setIsLoading(true);
    try {
      const response = await supabase.functions.invoke('send-otp', {
        body: { email: emailRef.current, userId: userIdRef.current }
      });
      if (response.error) throw response.error;
      setResendCooldown(60);
      toast.success('New OTP sent to your email!');
    } catch (error) {
      console.error('Resend OTP error:', error);
      toast.error('Failed to resend OTP.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOTPComplete = async (otp: string) => {
    setIsLoading(true);

    try {
      const response = await supabase.functions.invoke('verify-otp', {
        body: { email, code: otp }
      });

      if (response.error) throw response.error;

      if (response.data?.success) {
        setOtpVerified(true);
        
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password
        });

        if (signInError) throw signInError;

        setStep('success');
        toast.success('Authentication successful!');

        setTimeout(() => {
          navigate('/dashboard');
        }, 2000);
      } else {
        toast.error('Invalid OTP code');
      }
    } catch (error) {
      console.error('OTP verification error:', error);
      toast.error(error instanceof Error ? error.message : 'OTP verification failed');
    } finally {
      setIsLoading(false);
    }
  };

  const getChallengeInstruction = () => {
    switch (currentChallenge) {
      case 'blink':
        return 'Please blink your eyes twice';
      case 'open_mouth':
        return 'Open and close your mouth twice';
      case 'turn_left':
        return 'Turn your head to the left';
      case 'turn_right':
        return 'Turn your head to the right';
      default:
        return '';
    }
  };

  const getChallengeIcon = () => {
    switch (currentChallenge) {
      case 'blink':
        return <Eye className="w-8 h-8 text-primary" />;
      case 'open_mouth':
        return <Smile className="w-8 h-8 text-primary" />;
      case 'turn_left':
        return <RotateCcw className="w-8 h-8 text-primary" />;
      case 'turn_right':
        return <RotateCcw className="w-8 h-8 text-primary scale-x-[-1]" />;
      default:
        return <Eye className="w-8 h-8 text-primary" />;
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 cyber-grid">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-4xl"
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
          <h1 className="font-display text-3xl text-gradient mb-2">Secure Login</h1>
          <p className="text-muted-foreground">Multi-layer authentication required</p>
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          {/* Security Steps Panel */}
          <div className="glass-card p-6 lg:order-2">
            <h2 className="font-display text-lg text-foreground mb-6">Authentication Layers</h2>
            <div className="space-y-2">
              {getSecuritySteps().map((s, i) => (
                <SecurityStep
                  key={s.step}
                  step={s.step}
                  title={s.title}
                  description={s.description}
                  icon={s.icon}
                  status={s.status as 'pending' | 'active' | 'completed' | 'failed'}
                  isLast={i === getSecuritySteps().length - 1}
                />
              ))}
            </div>
          </div>

          {/* Main Auth Panel */}
          <div className="lg:order-1">
            <AnimatePresence mode="wait">
              {/* Step 1: Credentials */}
              {step === 'credentials' && (
                <motion.form
                  key="credentials"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  onSubmit={handleCredentialsSubmit}
                  className="glass-card p-8 space-y-6"
                >
                  <div className="space-y-4">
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
                  </div>

                  <Button
                    type="submit"
                    disabled={isLoading}
                    className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-display"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Verifying...
                      </>
                    ) : (
                      <>
                        Continue
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </>
                    )}
                  </Button>

                  <p className="text-center text-sm text-muted-foreground">
                    Don't have an account?{' '}
                    <button
                      type="button"
                      onClick={() => navigate('/register')}
                      className="text-primary hover:underline"
                    >
                      Sign up
                    </button>
                  </p>
                </motion.form>
              )}

              {/* Step 2 & 3: Face Verification + Liveness (shared camera) */}
              {(step === 'face-verify' || step === 'liveness') && (
                <motion.div
                  key="face-liveness"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="glass-card p-8 space-y-6"
                >
                  <div className="text-center mb-4">
                    {step === 'face-verify' ? (
                      <>
                        <Fingerprint className="w-8 h-8 text-primary mx-auto mb-2" />
                        <h2 className="font-display text-xl text-foreground">Face Verification</h2>
                        <p className="text-sm text-muted-foreground mt-1">
                          Face match + skin texture analysis
                        </p>
                      </>
                    ) : (
                      <>
                        <Eye className="w-8 h-8 text-primary mx-auto mb-2" />
                        <h2 className="font-display text-xl text-foreground">Liveness Detection</h2>
                        <p className="text-sm text-muted-foreground mt-1">
                          Eye blink, lip movement & head tracking
                        </p>
                      </>
                    )}
                  </div>

                  {!modelsLoaded ? (
                    <div className="h-64 flex flex-col items-center justify-center bg-secondary rounded-xl">
                      <Loader2 className="w-8 h-8 text-primary animate-spin mb-3" />
                      <p className="text-muted-foreground text-sm">Loading face recognition...</p>
                    </div>
                  ) : (
                    <WebcamCapture
                      isActive={cameraActive}
                      onVideoReady={handleVideoReady}
                      className="h-64"
                      showOverlay={step === 'face-verify'}
                    >
                      {step === 'face-verify' && (
                        <FaceDetectionOverlay
                          faceDetected={faceDetected}
                          faceBox={faceBox || undefined}
                          status={faceStatus}
                          message={faceMessage}
                        />
                      )}

                      {step === 'liveness' && (
                        <div className="absolute inset-0 bg-background/60 backdrop-blur-sm flex flex-col items-center justify-center p-4">
                          <div className="glass-card p-6 max-w-sm w-full text-center">
                            <div className="flex justify-center gap-2 mb-4">
                              {CHALLENGES.map((challenge) => (
                                <div
                                  key={challenge}
                                  className={`w-3 h-3 rounded-full transition-all duration-300 ${
                                    completedChallenges.has(challenge)
                                      ? 'bg-success shadow-success'
                                      : challenge === currentChallenge
                                      ? 'bg-primary animate-pulse shadow-cyber'
                                      : 'bg-muted'
                                  }`}
                                />
                              ))}
                            </div>

                            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-primary/20 flex items-center justify-center">
                              {getChallengeIcon()}
                            </div>

                            <p className="text-foreground font-medium mb-4">
                              {getChallengeInstruction()}
                            </p>

                            <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                              <motion.div
                                className="h-full bg-primary"
                                initial={{ width: 0 }}
                                animate={{ width: `${Math.min(100, challengeProgress)}%` }}
                                transition={{ duration: 0.3 }}
                              />
                            </div>

                            <p className="text-xs text-muted-foreground mt-3">
                              Challenge {currentChallengeIndex + 1} of {CHALLENGES.length}
                            </p>
                          </div>
                        </div>
                      )}
                    </WebcamCapture>
                  )}
                </motion.div>
              )}

              {/* Step 4: OTP Verification */}
              {step === 'otp' && (
                <motion.div
                  key="otp"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="glass-card p-8 space-y-6"
                >
                  <div className="text-center mb-6">
                    <KeyRound className="w-8 h-8 text-primary mx-auto mb-2" />
                    <h2 className="font-display text-xl text-foreground">OTP Verification</h2>
                    <p className="text-sm text-muted-foreground mt-1">
                      Enter the 6-digit code sent to {email}
                    </p>
                  </div>

                  {!otpSent ? (
                    <div className="flex justify-center">
                      <Loader2 className="w-8 h-8 text-primary animate-spin" />
                    </div>
                  ) : (
                    <>
                      <OTPInput
                        length={6}
                        onComplete={handleOTPComplete}
                        disabled={isLoading}
                      />

                      <div className="text-center mt-4 space-y-2">
                        <p className="text-xs text-muted-foreground">
                          Check your email inbox for the 6-digit code
                        </p>
                        <button
                          type="button"
                          onClick={handleResendOTP}
                          disabled={resendCooldown > 0 || isLoading}
                          className={`text-sm font-medium transition-colors ${
                            resendCooldown > 0 || isLoading
                              ? 'text-muted-foreground cursor-not-allowed'
                              : 'text-primary hover:text-primary/80 cursor-pointer'
                          }`}
                        >
                          {resendCooldown > 0
                            ? `Resend code in ${resendCooldown}s`
                            : 'Resend code'}
                        </button>
                      </div>

                      {isLoading && (
                        <div className="flex justify-center mt-4">
                          <Loader2 className="w-6 h-6 text-primary animate-spin" />
                        </div>
                      )}
                    </>
                  )}
                </motion.div>
              )}

              {/* Step 5: Success */}
              {step === 'success' && (
                <motion.div
                  key="success"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="glass-card p-8 text-center"
                >
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 200, delay: 0.2 }}
                    className="w-20 h-20 mx-auto mb-6 rounded-full bg-success/20 flex items-center justify-center cyber-glow-success"
                  >
                    <Shield className="w-10 h-10 text-success" />
                  </motion.div>
                  
                  <h2 className="font-display text-2xl text-foreground mb-2">
                    Access Granted
                  </h2>
                  <p className="text-muted-foreground mb-6">
                    All authentication layers verified successfully
                  </p>

                  <div className="flex justify-center">
                    <Loader2 className="w-6 h-6 text-primary animate-spin" />
                    <span className="ml-2 text-muted-foreground">Redirecting to dashboard...</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default Login;
