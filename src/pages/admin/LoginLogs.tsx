import { useEffect, useState } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Shield, CheckCircle, XCircle, LogOut, Activity } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useAdminCheck } from '@/hooks/useAdminCheck';

interface LoginLog {
  id: string;
  email: string;
  created_at: string;
  face_verified: boolean;
  liveness_verified: boolean;
  otp_verified: boolean;
  success: boolean;
  ip_address: string | null;
  user_agent: string | null;
}

const LoginLogs = () => {
  const navigate = useNavigate();
  const { isAdmin, isLoading: adminLoading } = useAdminCheck();
  const [logs, setLogs] = useState<LoginLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!adminLoading && !isAdmin) {
      navigate('/dashboard');
      return;
    }
    if (!adminLoading && isAdmin) {
      fetchLogs();
    }
  }, [adminLoading, isAdmin, navigate]);

  const fetchLogs = async () => {
    const { data } = await supabase
      .from('login_attempts')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    setLogs(data || []);
    setIsLoading(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/login');
  };

  if (adminLoading || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center cyber-grid">
        <Shield className="w-12 h-12 text-primary animate-pulse" />
      </div>
    );
  }

  return (
    <div className="min-h-screen p-6 cyber-grid">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center cyber-glow">
              <Activity className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h1 className="font-display text-2xl text-gradient">Login Logs</h1>
              <p className="text-sm text-muted-foreground">Monitor all authentication attempts</p>
            </div>
          </div>
          <Button onClick={handleLogout} variant="outline" className="border-destructive/50 text-destructive hover:bg-destructive/10">
            <LogOut className="w-4 h-4 mr-2" /> Logout
          </Button>
        </motion.div>

        {/* Navigation */}
        <div className="flex gap-3 mb-8">
          <NavLink to="/admin" end className={({ isActive }) => `px-4 py-2 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'}`}>
            Dashboard
          </NavLink>
          <NavLink to="/admin/users" className={({ isActive }) => `px-4 py-2 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'}`}>
            User Management
          </NavLink>
          <NavLink to="/admin/logs" className={({ isActive }) => `px-4 py-2 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'}`}>
            Login Logs
          </NavLink>
        </div>

        {/* Logs Table */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass-card overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="border-border/50">
                <TableHead className="text-muted-foreground">Email</TableHead>
                <TableHead className="text-muted-foreground">Time</TableHead>
                <TableHead className="text-muted-foreground">Face</TableHead>
                <TableHead className="text-muted-foreground">Liveness</TableHead>
                <TableHead className="text-muted-foreground">OTP</TableHead>
                <TableHead className="text-muted-foreground">Result</TableHead>
                <TableHead className="text-muted-foreground">IP Address</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map(log => (
                <TableRow key={log.id} className="border-border/30">
                  <TableCell className="font-medium text-foreground">{log.email}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {new Date(log.created_at).toLocaleString()}
                  </TableCell>
                  <TableCell>
                    {log.face_verified ? <CheckCircle className="w-4 h-4 text-success" /> : <XCircle className="w-4 h-4 text-destructive" />}
                  </TableCell>
                  <TableCell>
                    {log.liveness_verified ? <CheckCircle className="w-4 h-4 text-success" /> : <XCircle className="w-4 h-4 text-destructive" />}
                  </TableCell>
                  <TableCell>
                    {log.otp_verified ? <CheckCircle className="w-4 h-4 text-success" /> : <XCircle className="w-4 h-4 text-destructive" />}
                  </TableCell>
                  <TableCell>
                    {log.success ? (
                      <Badge className="bg-success/20 text-success border-success/30">Success</Badge>
                    ) : (
                      <Badge variant="destructive">Failed</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">{log.ip_address || 'N/A'}</TableCell>
                </TableRow>
              ))}
              {logs.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                    No login attempts recorded
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </motion.div>
      </div>
    </div>
  );
};

export default LoginLogs;
