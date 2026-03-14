import { useEffect, useState } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Shield, Users, Activity, AlertTriangle, CheckCircle, Clock, XCircle, LogOut } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAdminCheck } from '@/hooks/useAdminCheck';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { isAdmin, isLoading: adminLoading } = useAdminCheck();
  const [stats, setStats] = useState({
    totalUsers: 0,
    pendingApprovals: 0,
    approvedUsers: 0,
    rejectedUsers: 0,
    totalLogins: 0,
    failedLogins: 0,
    enrolledFaces: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!adminLoading && !isAdmin) {
      navigate('/dashboard');
      return;
    }
    if (!adminLoading && isAdmin) {
      fetchStats();
    }
  }, [adminLoading, isAdmin, navigate]);

  const fetchStats = async () => {
    const [profiles, loginAttempts, faceData] = await Promise.all([
      supabase.from('profiles').select('status'),
      supabase.from('login_attempts').select('success'),
      supabase.from('face_data').select('id'),
    ]);

    const profileList = profiles.data || [];
    const loginList = loginAttempts.data || [];
    const faceList = faceData.data || [];

    setStats({
      totalUsers: profileList.length,
      pendingApprovals: profileList.filter(p => p.status === 'pending').length,
      approvedUsers: profileList.filter(p => p.status === 'approved').length,
      rejectedUsers: profileList.filter(p => p.status === 'rejected').length,
      totalLogins: loginList.length,
      failedLogins: loginList.filter(l => !l.success).length,
      enrolledFaces: faceList.length,
    });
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

  const statCards = [
    { title: 'Total Users', value: stats.totalUsers, icon: Users, color: 'text-primary' },
    { title: 'Pending Approvals', value: stats.pendingApprovals, icon: Clock, color: 'text-warning' },
    { title: 'Approved Users', value: stats.approvedUsers, icon: CheckCircle, color: 'text-success' },
    { title: 'Rejected Users', value: stats.rejectedUsers, icon: XCircle, color: 'text-destructive' },
    { title: 'Total Login Attempts', value: stats.totalLogins, icon: Activity, color: 'text-primary' },
    { title: 'Failed Logins', value: stats.failedLogins, icon: AlertTriangle, color: 'text-destructive' },
  ];

  return (
    <div className="min-h-screen p-6 cyber-grid">
      <div className="max-w-6xl mx-auto">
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
              <h1 className="font-display text-2xl text-gradient">Admin Panel</h1>
              <p className="text-sm text-muted-foreground">System administration dashboard</p>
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

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          {statCards.map((stat, i) => (
            <motion.div key={stat.title} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <Card className="glass-card border-border/50">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">{stat.title}</CardTitle>
                  <stat.icon className={`w-5 h-5 ${stat.color}`} />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-display text-foreground">{stat.value}</div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Quick info */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="glass-card p-6">
          <h2 className="font-display text-lg text-foreground mb-4">System Overview</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-lg bg-secondary/50 border border-border">
              <p className="text-sm text-muted-foreground mb-1">Face Enrollments</p>
              <p className="text-2xl font-display text-foreground">{stats.enrolledFaces}</p>
            </div>
            <div className="p-4 rounded-lg bg-secondary/50 border border-border">
              <p className="text-sm text-muted-foreground mb-1">Login Success Rate</p>
              <p className="text-2xl font-display text-foreground">
                {stats.totalLogins > 0 ? Math.round(((stats.totalLogins - stats.failedLogins) / stats.totalLogins) * 100) : 0}%
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default AdminDashboard;
