import { useEffect, useState } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Shield, CheckCircle, XCircle, Trash2, Users, Clock, LogOut, Fingerprint } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useAdminCheck } from '@/hooks/useAdminCheck';
import { toast } from 'sonner';

interface UserProfile {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  status: string;
  created_at: string;
  has_face_data?: boolean;
}

const UserManagement = () => {
  const navigate = useNavigate();
  const { isAdmin, isLoading: adminLoading } = useAdminCheck();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');

  useEffect(() => {
    if (!adminLoading && !isAdmin) {
      navigate('/dashboard');
      return;
    }
    if (!adminLoading && isAdmin) {
      fetchUsers();
    }
  }, [adminLoading, isAdmin, navigate]);

  const fetchUsers = async () => {
    const [profilesRes, faceDataRes] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('face_data').select('user_id'),
    ]);

    const faceUserIds = new Set((faceDataRes.data || []).map(f => f.user_id));
    const profileList = (profilesRes.data || []).map(p => ({
      ...p,
      has_face_data: faceUserIds.has(p.user_id),
    }));

    setUsers(profileList);
    setIsLoading(false);
  };

  const updateUserStatus = async (profileId: string, status: string) => {
    const { error } = await supabase
      .from('profiles')
      .update({ status })
      .eq('id', profileId);

    if (error) {
      toast.error('Failed to update user status');
      return;
    }

    toast.success(`User ${status === 'approved' ? 'approved' : 'rejected'} successfully`);
    setUsers(prev => prev.map(u => u.id === profileId ? { ...u, status } : u));
  };

  const deleteUser = async (profileId: string, userId: string) => {
    // Delete face data first
    await supabase.from('face_data').delete().eq('user_id', userId);
    // Delete profile
    const { error } = await supabase.from('profiles').delete().eq('id', profileId);

    if (error) {
      toast.error('Failed to delete user');
      return;
    }

    toast.success('User deleted successfully');
    setUsers(prev => prev.filter(u => u.id !== profileId));
  };

  const filteredUsers = filter === 'all' ? users : users.filter(u => u.status === filter);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return <Badge className="bg-success/20 text-success border-success/30">Approved</Badge>;
      case 'rejected':
        return <Badge variant="destructive">Rejected</Badge>;
      default:
        return <Badge className="bg-warning/20 text-warning border-warning/30">Pending</Badge>;
    }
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
              <Shield className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h1 className="font-display text-2xl text-gradient">User Management</h1>
              <p className="text-sm text-muted-foreground">Approve, reject, or delete user accounts</p>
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

        {/* Filters */}
        <div className="flex gap-2 mb-6">
          {(['all', 'pending', 'approved', 'rejected'] as const).map(f => (
            <Button
              key={f}
              variant={filter === f ? 'default' : 'outline'}
              size="sm"
              onClick={() => setFilter(f)}
              className={filter === f ? '' : 'border-border'}
            >
              {f === 'all' ? <Users className="w-3 h-3 mr-1" /> : f === 'pending' ? <Clock className="w-3 h-3 mr-1" /> : f === 'approved' ? <CheckCircle className="w-3 h-3 mr-1" /> : <XCircle className="w-3 h-3 mr-1" />}
              {f.charAt(0).toUpperCase() + f.slice(1)} ({f === 'all' ? users.length : users.filter(u => u.status === f).length})
            </Button>
          ))}
        </div>

        {/* Users Table */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass-card overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="border-border/50">
                <TableHead className="text-muted-foreground">Name</TableHead>
                <TableHead className="text-muted-foreground">Email</TableHead>
                <TableHead className="text-muted-foreground">Status</TableHead>
                <TableHead className="text-muted-foreground">Face Data</TableHead>
                <TableHead className="text-muted-foreground">Registered</TableHead>
                <TableHead className="text-muted-foreground text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredUsers.map(user => (
                <TableRow key={user.id} className="border-border/30">
                  <TableCell className="font-medium text-foreground">{user.full_name}</TableCell>
                  <TableCell className="text-muted-foreground">{user.email}</TableCell>
                  <TableCell>{getStatusBadge(user.status)}</TableCell>
                  <TableCell>
                    {user.has_face_data ? (
                      <Fingerprint className="w-4 h-4 text-success" />
                    ) : (
                      <span className="text-xs text-muted-foreground">None</span>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {new Date(user.created_at).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex gap-2 justify-end">
                      {user.status !== 'approved' && (
                        <Button size="sm" variant="outline" className="border-success/50 text-success hover:bg-success/10 h-8" onClick={() => updateUserStatus(user.id, 'approved')}>
                          <CheckCircle className="w-3 h-3 mr-1" /> Approve
                        </Button>
                      )}
                      {user.status !== 'rejected' && (
                        <Button size="sm" variant="outline" className="border-warning/50 text-warning hover:bg-warning/10 h-8" onClick={() => updateUserStatus(user.id, 'rejected')}>
                          <XCircle className="w-3 h-3 mr-1" /> Reject
                        </Button>
                      )}
                      <Button size="sm" variant="outline" className="border-destructive/50 text-destructive hover:bg-destructive/10 h-8" onClick={() => deleteUser(user.id, user.user_id)}>
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {filteredUsers.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                    No users found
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

export default UserManagement;
