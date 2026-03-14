import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Shield, Fingerprint, Eye, KeyRound, ArrowRight, Lock, Zap, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

const Index = () => {
  const navigate = useNavigate();

  const features = [
    {
      icon: <Fingerprint className="w-8 h-8" />,
      title: 'Face Recognition',
      description: 'Advanced facial biometrics using 128-dimensional face descriptors for accurate identity verification.'
    },
    {
      icon: <Eye className="w-8 h-8" />,
      title: 'Liveness Detection',
      description: 'Anti-spoofing technology using eye blink detection and head movement tracking to prevent attacks.'
    },
    {
      icon: <KeyRound className="w-8 h-8" />,
      title: 'Dynamic OTP',
      description: 'Time-based one-time passwords delivered to your registered email for final verification.'
    }
  ];

  const securityFeatures = [
    'Prevents printed photo attacks',
    'Blocks screen replay attacks',
    'Detects 3D mask spoofing',
    'Real-time liveness verification',
    'Encrypted face data storage',
    'Session-based OTP validation'
  ];

  return (
    <div className="min-h-screen cyber-grid">
      {/* Hero Section */}
      <section className="relative min-h-screen flex items-center justify-center px-4 py-20">
        {/* Background effects */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent/10 rounded-full blur-3xl" />
        </div>

        <div className="relative z-10 max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            {/* Security badge */}
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/30 mb-8">
              <Lock className="w-4 h-4 text-primary" />
              <span className="text-sm text-primary font-medium">Enterprise-Grade Security</span>
            </div>

            {/* Main icon */}
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 200, delay: 0.3 }}
              className="w-28 h-28 mx-auto mb-8 rounded-full bg-primary/20 flex items-center justify-center cyber-glow"
            >
              <Shield className="w-14 h-14 text-primary" />
            </motion.div>

            {/* Heading */}
            <h1 className="font-display text-4xl md:text-6xl mb-6 leading-tight">
              <span className="text-gradient">Multi-Layer</span>
              <br />
              <span className="text-foreground">Authentication System</span>
            </h1>

            <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-10">
              Secure your applications with cutting-edge anti-spoof face recognition 
              and dynamic OTP validation. Three layers of protection for maximum security.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button
                onClick={() => navigate('/register')}
                size="lg"
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-display text-lg px-8"
              >
                Get Started
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
              <Button
                onClick={() => navigate('/login')}
                size="lg"
                variant="outline"
                className="border-primary/50 text-primary hover:bg-primary/10 font-display text-lg px-8"
              >
                Sign In
              </Button>
            </div>
          </motion.div>

          {/* Stats */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
            className="grid grid-cols-3 gap-4 mt-16 max-w-xl mx-auto"
          >
            <div className="text-center">
              <p className="font-display text-3xl text-primary">99.6%</p>
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Accuracy</p>
            </div>
            <div className="text-center">
              <p className="font-display text-3xl text-primary">3</p>
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Auth Layers</p>
            </div>
            <div className="text-center">
              <p className="font-display text-3xl text-primary">&lt;2s</p>
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Verification</p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="font-display text-3xl md:text-4xl text-foreground mb-4">
              Three Layers of <span className="text-gradient">Protection</span>
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Each authentication layer adds an additional security barrier, 
              making unauthorized access virtually impossible.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                className="glass-card p-8 text-center group hover:border-primary/50 transition-all duration-300"
              >
                <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-primary/10 flex items-center justify-center text-primary group-hover:bg-primary/20 group-hover:shadow-cyber transition-all duration-300">
                  {feature.icon}
                </div>
                <h3 className="font-display text-xl text-foreground mb-3">{feature.title}</h3>
                <p className="text-muted-foreground text-sm">{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Security Features Section */}
      <section className="py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
            >
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-success/10 border border-success/30 mb-6">
                <Zap className="w-4 h-4 text-success" />
                <span className="text-sm text-success font-medium">Anti-Spoofing Technology</span>
              </div>
              
              <h2 className="font-display text-3xl md:text-4xl text-foreground mb-6">
                Advanced Security <span className="text-gradient">Features</span>
              </h2>
              
              <p className="text-muted-foreground mb-8">
                Our multi-layer authentication system is designed to prevent all known 
                spoofing attacks while maintaining a seamless user experience.
              </p>

              <div className="grid sm:grid-cols-2 gap-3">
                {securityFeatures.map((feature, index) => (
                  <motion.div
                    key={feature}
                    initial={{ opacity: 0, x: -10 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: index * 0.05 }}
                    className="flex items-center gap-2"
                  >
                    <CheckCircle className="w-4 h-4 text-success shrink-0" />
                    <span className="text-sm text-foreground">{feature}</span>
                  </motion.div>
                ))}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="glass-card p-8"
            >
              <div className="space-y-6">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                    <span className="font-display text-primary">1</span>
                  </div>
                  <div>
                    <h4 className="font-display text-foreground mb-1">Enter Credentials</h4>
                    <p className="text-sm text-muted-foreground">Secure email and password verification</p>
                  </div>
                </div>

                <div className="w-px h-6 bg-primary/30 ml-5" />

                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                    <span className="font-display text-primary">2</span>
                  </div>
                  <div>
                    <h4 className="font-display text-foreground mb-1">Face Recognition</h4>
                    <p className="text-sm text-muted-foreground">Match face with enrolled biometrics</p>
                  </div>
                </div>

                <div className="w-px h-6 bg-primary/30 ml-5" />

                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                    <span className="font-display text-primary">3</span>
                  </div>
                  <div>
                    <h4 className="font-display text-foreground mb-1">Liveness Check</h4>
                    <p className="text-sm text-muted-foreground">Blink and movement verification</p>
                  </div>
                </div>

                <div className="w-px h-6 bg-primary/30 ml-5" />

                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-success/20 flex items-center justify-center shrink-0">
                    <CheckCircle className="w-5 h-5 text-success" />
                  </div>
                  <div>
                    <h4 className="font-display text-foreground mb-1">OTP Verification</h4>
                    <p className="text-sm text-muted-foreground">Final confirmation via email code</p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="max-w-4xl mx-auto text-center glass-card p-12"
        >
          <Shield className="w-16 h-16 text-primary mx-auto mb-6" />
          <h2 className="font-display text-3xl md:text-4xl text-foreground mb-4">
            Ready to Secure Your Account?
          </h2>
          <p className="text-muted-foreground max-w-xl mx-auto mb-8">
            Experience the next generation of authentication security. 
            Register now and protect your identity with multi-layer verification.
          </p>
          <Button
            onClick={() => navigate('/register')}
            size="lg"
            className="bg-primary hover:bg-primary/90 text-primary-foreground font-display text-lg px-10"
          >
            Create Secure Account
            <ArrowRight className="w-5 h-5 ml-2" />
          </Button>
        </motion.div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 border-t border-border">
        <div className="max-w-6xl mx-auto text-center">
          <p className="text-sm text-muted-foreground">
            Multi-Layer Authentication System • Built with Advanced Security
          </p>
        </div>
      </footer>
    </div>
  );
};

export default Index;
