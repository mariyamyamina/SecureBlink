import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Shield, LogOut, User, Fingerprint, KeyRound, Clock, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface Profile {
  full_name: string;
  email: string;
}

interface LoginAttempt {
  id: string;
  created_at: string;
  face_verified: boolean;
  liveness_verified: boolean;
  otp_verified: boolean;
  success: boolean;
}

const Dashboard = () => {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loginAttempts, setLoginAttempts] = useState<LoginAttempt[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        navigate('/login');
        return;
      }

      // Fetch profile
      const { data: profileData } = await supabase
        .from('profiles')
        .select('full_name, email')
        .eq('user_id', user.id)
        .single();

      if (profileData) {
        setProfile(profileData);
      }

      // Fetch recent login attempts
      const { data: attempts } = await supabase
        .from('login_attempts')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(5);

      if (attempts) {
        setLoginAttempts(attempts);
      }

      setIsLoading(false);
    };

    fetchData();

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session) {
        navigate('/login');
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast.success('Logged out successfully');
    navigate('/');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center cyber-grid">
        <div className="text-center">
          <Shield className="w-12 h-12 text-primary animate-pulse mx-auto mb-4" />
          <p className="text-muted-foreground">Loading secure session...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-6 cyber-grid">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between mb-8"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center cyber-glow">
              <Shield className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h1 className="font-display text-2xl text-gradient">Secure Dashboard</h1>
              <p className="text-sm text-muted-foreground">Multi-layer authentication verified</p>
            </div>
          </div>
          
          <Button
            onClick={handleLogout}
            variant="outline"
            className="border-destructive/50 text-destructive hover:bg-destructive/10"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Logout
          </Button>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Profile Card */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className="glass-card p-6"
          >
            <div className="flex items-center gap-3 mb-4">
              <User className="w-5 h-5 text-primary" />
              <h2 className="font-display text-lg text-foreground">Profile</h2>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Full Name</p>
                <p className="text-foreground font-medium">{profile?.full_name || 'N/A'}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Email</p>
                <p className="text-foreground font-medium">{profile?.email || 'N/A'}</p>
              </div>
            </div>
          </motion.div>

          {/* Security Status Card */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            className="glass-card p-6"
          >
            <div className="flex items-center gap-3 mb-4">
              <Shield className="w-5 h-5 text-success" />
              <h2 className="font-display text-lg text-foreground">Security Status</h2>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <CheckCircle className="w-4 h-4 text-success" />
                <span className="text-sm text-foreground">Face biometrics enrolled</span>
              </div>
              <div className="flex items-center gap-3">
                <CheckCircle className="w-4 h-4 text-success" />
                <span className="text-sm text-foreground">Liveness detection active</span>
              </div>
              <div className="flex items-center gap-3">
                <CheckCircle className="w-4 h-4 text-success" />
                <span className="text-sm text-foreground">OTP verification enabled</span>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-border">
              <div className="security-badge">
                <Shield className="w-3 h-3" />
                Protected by 3-layer authentication
              </div>
            </div>
          </motion.div>

          {/* Authentication Layers Info */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="glass-card p-6 md:col-span-2"
          >
            <h2 className="font-display text-lg text-foreground mb-4">Authentication Layers</h2>
            
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-lg bg-secondary/50 border border-border">
                <Fingerprint className="w-8 h-8 text-primary mb-3" />
                <h3 className="font-display text-sm text-foreground mb-1">Face Recognition</h3>
                <p className="text-xs text-muted-foreground">
                  128-dimensional face embeddings with 99.6% accuracy
                </p>
              </div>

              <div className="p-4 rounded-lg bg-secondary/50 border border-border">
                <Fingerprint className="w-8 h-8 text-primary mb-3" />
                <h3 className="font-display text-sm text-foreground mb-1">Liveness Detection</h3>
                <p className="text-xs text-muted-foreground">
                  Eye blink and head movement anti-spoofing
                </p>
              </div>

              <div className="p-4 rounded-lg bg-secondary/50 border border-border">
                <KeyRound className="w-8 h-8 text-primary mb-3" />
                <h3 className="font-display text-sm text-foreground mb-1">OTP Verification</h3>
                <p className="text-xs text-muted-foreground">
                  Time-based 6-digit one-time password
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
