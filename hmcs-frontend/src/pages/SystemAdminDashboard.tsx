import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import Swal from 'sweetalert2';
import {
  LogOut, LayoutDashboard, Building, Plus, Edit, Trash2,
  CheckCircle, Server, Database, Clock, Shield, Key, Users, UserCheck, UserMinus,
  Settings, ChevronRight, ChevronDown, ChevronUp, Save, ArrowLeft, X, Eye, EyeOff, Percent, PiggyBank,
  Lock, Briefcase, Scale, AlertTriangle, FileText, Banknote, ClipboardList, MapPin, MessageSquare, Search, MoreVertical, ExternalLink, Activity, Smartphone, Mail, Layers
} from 'lucide-react';
import * as AuthService from '../services/auth.service';
import * as AccountService from '../services/account.service';
import * as LoanService from '../services/loan.service';
import * as BranchService from '../services/branch.service';
import { invalidateCache } from '../utils/requestCache';
import { useLanguage } from '../context/LanguageContext';
import AuditLogsView from '../components/AuditLogsView';
import SystemSecurityLogsView from '../components/SystemSecurityLogsView';
import logo from '../assets/logo.jpg';



// ROLES will be fetched from backend dynamically


const ROLE_COLORS: Record<string, string> = {
  AUDITOR:              'bg-slate-100 text-slate-700 border border-slate-200',
  BRANCH_MANAGER:       'bg-[#FDF2F8] text-[#880E4F] border border-[#EBDCE5]',
  BANK_SERVICE_MANAGER: 'bg-[#F4F3FF] text-[#343194] border border-[#343194]/20',
  LOAN_COMMITTEE:       'bg-amber-100 text-amber-700 border border-amber-200',
  FIELD_OFFICER:        'bg-green-100 text-green-700 border border-green-200',
  TELLER:               'bg-red-100 text-red-700 border border-red-200',
  VALUER:               'bg-yellow-100 text-yellow-700 border border-yellow-200',
  ORGANIZATION_ADMIN:   'bg-slate-100 text-slate-700 border border-slate-200',
  FED_ADMIN:            'bg-[#FDF2F8] text-[#880E4F] border border-[#EBDCE5]',
};

const ROLE_AVATARS: Record<string, string> = {
  AUDITOR:              'bg-gradient-to-tr from-slate-500 to-gray-500 text-white',
  BRANCH_MANAGER:       'coop-gradient-primary text-white',
  BANK_SERVICE_MANAGER: 'bg-gradient-to-tr from-[#343194] to-[#6C1D78] text-white',
  LOAN_COMMITTEE:       'bg-gradient-to-tr from-amber-500 to-orange-500 text-white',
  FIELD_OFFICER:        'bg-gradient-to-tr from-emerald-500 to-teal-500 text-white',
  TELLER:               'bg-gradient-to-tr from-[#880E4F] to-[#930C53] text-white',
  VALUER:               'bg-gradient-to-tr from-yellow-500 to-amber-500 text-white',
  ORGANIZATION_ADMIN:   'bg-gradient-to-tr from-[#780B46] to-[#4A062B] text-white',
  FED_ADMIN:            'coop-gradient-primary text-white',
};

const DEMO_USERS = [
  { id: 1, username: 'admin',       fullName: 'System Administrator', role: 'ORGANIZATION_ADMIN',      branchId: 1, status: 'ACTIVE' },
  { id: 3, username: 'mgr_hkw',     fullName: 'R.M. Silva',           role: 'BRANCH_MANAGER',    branchId: 1, status: 'ACTIVE' },
  { id: 4, username: 'teller_hkw',  fullName: 'K.D. Jayasinghe',      role: 'TELLER',            branchId: 1, status: 'ACTIVE' },
  { id: 5, username: 'valuer_hkw',  fullName: 'A.B. Bandara',         role: 'VALUER',            branchId: 1, status: 'ACTIVE' },
  { id: 6, username: 'mgr_dod',     fullName: 'S.M. Fernando',        role: 'BRANCH_MANAGER',    branchId: 2, status: 'ACTIVE' },
  { id: 7, username: 'teller_dod',  fullName: 'N.P. Karunaratne',     role: 'TELLER',            branchId: 2, status: 'ACTIVE' },
];

const BRANCH_GLOWS = [
  { glow: 'rgba(136, 14, 79, 0.22)',  badge: '#880E4F', border: '#E8A5C4', bg: 'linear-gradient(135deg, rgba(136, 14, 79, 0.08) 0%, rgba(147, 12, 83, 0.14) 100%)' },
  { glow: 'rgba(52, 49, 148, 0.22)',  badge: '#343194', border: '#B4B2EC', bg: 'linear-gradient(135deg, rgba(52, 49, 148, 0.08) 0%, rgba(79, 70, 229, 0.14) 100%)' },
  { glow: 'rgba(108, 29, 120, 0.22)', badge: '#6C1D78', border: '#D4B0DF', bg: 'linear-gradient(135deg, rgba(108, 29, 120, 0.08) 0%, rgba(147, 51, 234, 0.13) 100%)' },
  { glow: 'rgba(190, 24, 93, 0.22)',  badge: '#BE185D', border: '#F4A8C7', bg: 'linear-gradient(135deg, rgba(190, 24, 93, 0.08) 0%, rgba(236, 72, 153, 0.13) 100%)' },
  { glow: 'rgba(91, 33, 182, 0.22)',  badge: '#5B21B6', border: '#C4B5FD', bg: 'linear-gradient(135deg, rgba(91, 33, 182, 0.08) 0%, rgba(124, 58, 237, 0.13) 100%)' },
  { glow: 'rgba(120, 11, 70, 0.22)',  badge: '#780B46', border: '#DF9BBE', bg: 'linear-gradient(135deg, rgba(120, 11, 70, 0.09) 0%, rgba(136, 14, 79, 0.15) 100%)' },
  { glow: 'rgba(67, 56, 202, 0.22)',  badge: '#4338CA', border: '#A5B4FC', bg: 'linear-gradient(135deg, rgba(67, 56, 202, 0.08) 0%, rgba(99, 102, 241, 0.14) 100%)' },
  { glow: 'rgba(157, 23, 77, 0.22)',  badge: '#9D174D', border: '#F1A7C2', bg: 'linear-gradient(135deg, rgba(157, 23, 77, 0.08) 0%, rgba(219, 39, 119, 0.13) 100%)' },
];

import axios from 'axios';

// ── Reusable Society Users Panel (LOAN_COMMITTEE, ORGANIZATION_ADMIN, AUDITOR) ──
function SocietyUsersPanel({
  tenantId,
  tenantName,
  users,
  loading = false,
  onRefresh,
  title = 'Users',
}: {
  tenantId: number;
  tenantName: string;
  users: any[];
  loading?: boolean;
  onRefresh: () => void;
  title?: string;
}) {
  const [roles, setRoles] = useState<any[]>([]);
  const [showAddUser, setShowAddUser] = useState(false);
  const [showEditUser, setShowEditUser] = useState(false);
  const [showAddPassword, setShowAddPassword] = useState(false);
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [userForm, setUserForm] = useState({ fullName: '', username: '', password: '', role: '', branchId: '', email: '', mfaType: 'NONE' });
  const [editUserForm, setEditUserForm] = useState({ fullName: '', username: '', role: '', status: '', password: '', email: '', mfaType: 'NONE' });
  const [error, setError] = useState('');
  const [qrModal, setQrModal] = useState<{ show: boolean; username: string; secret: string }>({ show: false, username: '', secret: '' });

  useEffect(() => {
    AuthService.getRoles()
      .then(fetchedRoles => setRoles(Array.isArray(fetchedRoles) ? fetchedRoles : []))
      .catch(e => console.error('Failed to fetch roles', e));
  }, [tenantId]);

  const extractErr = (err: any, fallback: string) => {
    const respData = err.response?.data;
    if (typeof respData === 'string') return respData;
    if (respData && typeof respData === 'object') {
      const vals = Object.values(respData);
      return vals.length > 0 ? String(vals[0]) : JSON.stringify(respData);
    }
    return fallback;
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError('');
      const createdUser = await AuthService.createUser({
        fullName: userForm.fullName,
        username: userForm.username,
        password: userForm.password,
        role: userForm.role,
        branchId: userForm.branchId ? parseInt(userForm.branchId, 10) : (undefined as any),
        status: 'ACTIVE',
        email: userForm.email,
        mfaType: userForm.mfaType
      }, tenantId);
      setShowAddUser(false);
      setUserForm({ fullName: '', username: '', password: '', role: '', branchId: '', email: '', mfaType: 'NONE' });
      onRefresh();
      if (createdUser.totpSecret) {
        setQrModal({ show: true, username: createdUser.username, secret: createdUser.totpSecret });
      } else {
        Swal.fire({ title: 'Success!', text: 'User added successfully!', icon: 'success', confirmButtonColor: '#2563eb' });
      }
    } catch (err: any) {
      setError(extractErr(err, 'Failed to add user'));
    }
  };

  const handleEditClick = (user: any) => {
    setError('');
    setSelectedUser(user);
    setEditUserForm({
      fullName: user.fullName,
      username: user.username,
      role: user.role,
      status: user.status,
      password: '',
      email: user.email || '',
      mfaType: user.mfaType || 'NONE'
    });
    setShowEditUser(true);
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError('');
      const updatedUser = await AuthService.updateUser(selectedUser.userId, {
        ...selectedUser,
        fullName: editUserForm.fullName,
        username: editUserForm.username,
        role: editUserForm.role,
        status: editUserForm.status,
        password: editUserForm.password,
        email: editUserForm.email,
        mfaType: editUserForm.mfaType
      }, tenantId);
      setShowEditUser(false);
      onRefresh();
      if (updatedUser.totpSecret) {
        setQrModal({ show: true, username: updatedUser.username, secret: updatedUser.totpSecret });
      } else {
        Swal.fire({ title: 'Success!', text: 'User updated successfully!', icon: 'success', confirmButtonColor: '#2563eb' });
      }
    } catch (err: any) {
      setError(extractErr(err, 'Failed to update user'));
    }
  };

  const handleDeleteUser = async () => {
    const result = await Swal.fire({
      title: 'Are you sure?',
      text: "You won't be able to revert this!",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Yes, delete it!'
    });
    if (!result.isConfirmed) return;

    try {
      await AuthService.deleteUser(selectedUser.userId, tenantId);
      setShowEditUser(false);
      onRefresh();
      Swal.fire({ title: 'Deleted!', text: 'User has been deleted.', icon: 'success', confirmButtonColor: '#2563eb' });
    } catch (err: any) {
      setError(extractErr(err, 'Failed to delete user'));
    }
  };

  const societyUsers = users.filter(u => ['LOAN_COMMITTEE', 'ORGANIZATION_ADMIN', 'AUDITOR'].includes(u.role));
  const isAuditor = AuthService.getCurrentUser()?.role === 'AUDITOR';

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-[#EBDCE5]/60 p-6">
      <div className="flex justify-between items-center mb-4">
        <h3 className="font-bold text-slate-800 flex items-center gap-2">
          <Users size={18} className="text-[#880E4F]" />
          {title}
        </h3>
        {!isAuditor && (
          <button onClick={() => { setError(''); setShowAddUser(true); }} className="text-xs font-bold px-3 py-1.5 bg-[#FDF2F8] text-[#880E4F] hover:bg-[#FCE7F3] border border-[#EBDCE5] rounded-lg flex items-center gap-1 transition">
            <Plus size={14} /> Add User
          </button>
        )}
      </div>

      {loading ? <p className="text-slate-500 text-sm">Loading users...</p> : (
        <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
          {societyUsers.length === 0 && <p className="text-slate-400 text-sm italic">No users found.</p>}
          {societyUsers.map(u => (
            <div key={u.userId} onClick={() => { if (!isAuditor) handleEditClick(u); }} className={`flex justify-between items-center p-3 bg-slate-50 rounded-xl border border-slate-100 transition ${!isAuditor ? 'cursor-pointer hover:border-[#880E4F]/40' : ''}`}>
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${ROLE_AVATARS[u.role] || 'bg-slate-200 text-slate-600'}`}>
                  {(u.fullName || u.username || 'U').charAt(0)}
                </div>
                <div>
                  <p className="font-bold text-slate-700 text-sm">{u.fullName}</p>
                  <p className="text-xs font-mono text-slate-400">{u.username}</p>
                </div>
              </div>
              <div className="text-right flex flex-col items-end gap-1">
                <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${ROLE_COLORS[u.role] || 'bg-slate-100 text-slate-600'}`}>
                  {u.role.replace(/_/g, ' ')}
                </span>
                <span className="text-[10px] text-slate-400 font-medium truncate max-w-[140px]">
                  Head Office / All Branches
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {showAddUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl p-6 shadow-xl border border-slate-100 w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-slate-800">Add User to {tenantName}</h3>
              <button onClick={() => setShowAddUser(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            {error && <div className="text-red-500 text-sm mb-4 bg-red-50 p-3 rounded-lg border border-red-100">{error}</div>}
            <form onSubmit={handleAddUser} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Full Name</label>
                <input type="text" value={userForm.fullName} onChange={e => setUserForm({ ...userForm, fullName: e.target.value })} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-500" required pattern="^[a-zA-Z0-9._\s-]{3,100}$" title="Use 3-100 characters (letters, numbers, spaces, dots, hyphens, underscores)" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Username</label>
                  <input type="text" autoComplete="off" value={userForm.username} onChange={e => setUserForm({ ...userForm, username: e.target.value })} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-500" required />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Password</label>
                  <div className="relative">
                    <input type={showAddPassword ? 'text' : 'password'} autoComplete="new-password" value={userForm.password} onChange={e => setUserForm({ ...userForm, password: e.target.value })} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-500" required pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$#&*])[A-Za-z\d@$#&*]{8,}" title="Password must be at least 8 characters long, contain uppercase, lowercase, number, and special character (@$#&*)" />
                    <button type="button" onClick={() => setShowAddPassword(!showAddPassword)} className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600">
                      {showAddPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Role</label>
                  <select value={userForm.role} onChange={e => setUserForm({ ...userForm, role: e.target.value })} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 bg-white" required>
                    <option value="">Select Role</option>
                    {roles.filter(r => ['LOAN_COMMITTEE', 'ORGANIZATION_ADMIN', 'AUDITOR'].includes(r.roleName)).map(r => (
                      <option key={r.roleId} value={r.roleName}>{r.roleName.replace(/_/g, ' ')}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Email Address</label>
                  <input type="email" value={userForm.email} onChange={e => setUserForm({ ...userForm, email: e.target.value })} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-500" placeholder="Optional" />
                </div>
              </div>
              <div className="flex items-center gap-3 pt-1">
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    className="sr-only peer"
                    checked={userForm.mfaType !== 'NONE'}
                    onChange={e => setUserForm({ ...userForm, mfaType: e.target.checked ? 'ENABLED' : 'NONE' })}
                  />
                  <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#880E4F]"></div>
                </label>
                <div>
                  <p className="text-sm font-bold text-slate-700">Require Multi-Factor Authentication</p>
                  <p className="text-[10px] text-slate-500">If disabled, the user can log in with just their password.</p>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button type="button" onClick={() => setShowAddUser(false)} className="px-4 py-2 text-slate-500 font-semibold hover:bg-slate-100 rounded-xl transition">Cancel</button>
                <button type="submit" className="px-4 py-2 coop-gradient-primary text-white font-semibold rounded-xl shadow-sm transition">Add User</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEditUser && selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl p-6 shadow-xl border border-[#EBDCE5] w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <Edit size={18} className="text-[#880E4F]" />
                Edit User
              </h3>
              <button onClick={() => setShowEditUser(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            {error && <div className="text-red-500 text-sm mb-4 bg-red-50 p-3 rounded-lg border border-red-100">{error}</div>}
            <form onSubmit={handleUpdateUser} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Full Name</label>
                <input type="text" value={editUserForm.fullName} onChange={e => setEditUserForm({ ...editUserForm, fullName: e.target.value })} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 focus:border-[#880E4F]" required />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Username</label>
                  <input type="text" value={editUserForm.username} onChange={e => setEditUserForm({ ...editUserForm, username: e.target.value })} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 bg-slate-50" readOnly />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">New Password</label>
                  <div className="relative">
                    <input type={showEditPassword ? 'text' : 'password'} value={editUserForm.password} onChange={e => setEditUserForm({ ...editUserForm, password: e.target.value })} placeholder="Leave blank to keep current" className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 bg-white" pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$#&*])[A-Za-z\d@$#&*]{8,}" title="Password must be at least 8 characters long, contain uppercase, lowercase, number, and special character (@$#&*)" />
                    <button type="button" onClick={() => setShowEditPassword(!showEditPassword)} className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600">
                      {showEditPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Status</label>
                  <select value={editUserForm.status} onChange={e => setEditUserForm({ ...editUserForm, status: e.target.value })} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 bg-white" required>
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="INACTIVE">INACTIVE</option>
                    <option value="SUSPENDED">SUSPENDED</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Role</label>
                  <select value={editUserForm.role} onChange={e => setEditUserForm({ ...editUserForm, role: e.target.value })} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 bg-white" required>
                    {roles.filter(r => ['LOAN_COMMITTEE', 'ORGANIZATION_ADMIN', 'AUDITOR'].includes(r.roleName)).map(r => (
                      <option key={r.roleId} value={r.roleName}>{r.roleName.replace(/_/g, ' ')}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Email Address</label>
                <input type="email" value={editUserForm.email} onChange={e => setEditUserForm({ ...editUserForm, email: e.target.value })} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30" placeholder="Optional" />
              </div>
              <div className="flex items-center gap-3 pt-1">
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    className="sr-only peer"
                    checked={editUserForm.mfaType !== 'NONE'}
                    onChange={e => setEditUserForm({ ...editUserForm, mfaType: e.target.checked ? 'ENABLED' : 'NONE' })}
                  />
                  <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#880E4F]"></div>
                </label>
                <div>
                  <p className="text-sm font-bold text-slate-700">Require Multi-Factor Authentication</p>
                  <p className="text-[10px] text-slate-500">If disabled, the user can log in with just their password.</p>
                </div>
              </div>

              <div className="flex justify-between items-center pt-4 border-t border-slate-100">
                <button type="button" onClick={handleDeleteUser} className="px-3 py-2 text-red-500 hover:bg-red-50 font-semibold rounded-xl transition flex items-center gap-1">
                  <Trash2 size={16} /> Delete
                </button>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setShowEditUser(false)} className="px-4 py-2 text-slate-500 font-semibold hover:bg-slate-100 rounded-xl transition">Cancel</button>
                  <button type="submit" className="px-4 py-2 coop-gradient-primary text-white font-semibold rounded-xl shadow-sm transition">Save</button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {qrModal.show && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl p-8 shadow-xl border border-[#EBDCE5] w-full max-w-sm text-center">
            <div className="mb-4 text-center">
              <h3 className="font-bold text-slate-800 text-lg">Google Authenticator Setup</h3>
              <p className="text-slate-500 text-sm mt-1">Scan this QR Code using the Google Authenticator app for user <strong>{qrModal.username}</strong>.</p>
            </div>
            <div className="flex justify-center p-4 bg-white border border-slate-100 rounded-xl inline-block mx-auto mb-4 shadow-sm">
              <QRCodeSVG value={`otpauth://totp/HMCS:${qrModal.username}?secret=${qrModal.secret}&issuer=HMCS`} size={200} />
            </div>
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 mb-6 text-left">
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Manual Entry Secret</p>
              <p className="font-mono text-sm text-slate-800 select-all">{qrModal.secret}</p>
            </div>
            <button onClick={() => setQrModal({ show: false, username: '', secret: '' })} className="w-full px-4 py-3 coop-gradient-primary text-white font-bold rounded-xl shadow-sm transition">
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Tenant Insights View ────────────────────────────────────────────────────────
function TenantInsightsView({ tenantId, tenantName, onBack }: { tenantId: number, tenantName: string, onBack: () => void }) {
  const [branches, setBranches] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchInsights();
  }, [tenantId]);

  const fetchInsights = async () => {
    setLoading(true);
    try {
      const [fetchedBranches, fetchedUsers] = await Promise.all([
        BranchService.getBranches(tenantId),
        AuthService.getUsers(tenantId),
      ]);
      setBranches(fetchedBranches);
      setUsers(fetchedUsers);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 animate-fade-in">
      <div className="flex items-center gap-4 mb-8">
        <button onClick={onBack} className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition">
          <ArrowLeft size={20} />
        </button>
        <div>
          <h2 className="text-2xl font-bold text-slate-800 mb-1">{tenantName} - Insights</h2>
          <p className="text-slate-500 text-sm">View branches and users for this organization.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        {/* Branches */}
        <div className="bg-white rounded-2xl shadow-sm border border-[#EBDCE5]/60 p-6">
          <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
            <Building size={18} className="text-[#880E4F]" />
            Branches
          </h3>
          {loading ? <p className="text-slate-500 text-sm">Loading branches...</p> : (
            <div className="space-y-3">
              {branches.length === 0 && <p className="text-slate-400 text-sm italic">No branches found.</p>}
              {branches.map(b => (
                <div key={b.branchId} className="flex justify-between items-center p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <div>
                    <p className="font-bold text-slate-700 text-sm">{b.branchName}</p>
                    <p className="text-xs text-slate-500">{b.location}</p>
                  </div>
                  <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${b.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                    {b.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Users */}
        <SocietyUsersPanel
          tenantId={tenantId}
          tenantName={tenantName}
          users={users}
          loading={loading}
          onRefresh={fetchInsights}
        />
      </div>
    </div>
  );
}

// ── Reusable Register New Organization / Society Modal ─────────────────────────
function AddOrganizationModal({
  federations,
  fixedFederationId,
  onClose,
  onCreated,
}: {
  federations?: AuthService.FederationDTO[];
  fixedFederationId?: number | null;
  onClose: () => void;
  onCreated: () => void;
}) {
  const { t } = useLanguage();
  const [form, setForm] = useState({
    name: '',
    subdomain: '',
    branchName: '',
    adminUsername: '',
    adminPassword: '',
    federationId: fixedFederationId
      ? String(fixedFederationId)
      : String(((federations || []).find(f => f.code === 'main') || (federations || [])[0])?.federationId || ''),
  });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const pwd = form.adminPassword;
  const pwdChecks = [
    { ok: pwd.length >= 8, label: '8+ chars' },
    { ok: /[A-Z]/.test(pwd), label: 'A-Z' },
    { ok: /[a-z]/.test(pwd), label: 'a-z' },
    { ok: /\d/.test(pwd), label: '0-9' },
    { ok: /[@$#&*]/.test(pwd), label: '@$#&*' },
  ];
  const hasInvalidSymbol = pwd.length > 0 && !/^[A-Za-z\d@$#&*]*$/.test(pwd);
  const missingLabels = pwdChecks.filter(c => !c.ok).map(c => c.label);
  const isPwdValid = pwd.length > 0 && missingLabels.length === 0 && !hasInvalidSymbol;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.branchName || !form.adminUsername || !form.adminPassword) return;
    setSubmitting(true);
    try {
      setError('');
      const payload = {
        ...form,
        federationId: fixedFederationId ? String(fixedFederationId) : form.federationId,
      };
      const baseUrl = import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}/auth` : '/api/v1/auth';
      await axios.post(`${baseUrl}/organizations`, payload, {
        headers: AuthService.authHeader(0),
        withCredentials: true,
      });
      onCreated();
      onClose();
    } catch (err: any) {
      const errMsg = typeof err.response?.data === 'string'
        ? err.response.data
        : (err.response?.data?.message || 'Failed to create organization. Username might already exist.');
      setError(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl p-6 shadow-xl border border-slate-100 w-full max-w-lg">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-bold text-slate-800">{t('Register New Society / Organization')}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X size={20} />
          </button>
        </div>
        {error && <div className="text-red-500 text-sm mb-4 bg-red-50 p-3 rounded-lg border border-red-100">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          {!fixedFederationId && federations && federations.length > 0 && (
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">{t('Federation')}</label>
              <select value={form.federationId} onChange={e => setForm({ ...form, federationId: e.target.value })} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 focus:border-[#880E4F]" required>
                {federations.map(f => (
                  <option key={f.federationId} value={f.federationId}>{f.name} ({f.code})</option>
                ))}
              </select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">{t('Society Name')}</label>
              <input
                type="text"
                value={form.name}
                onChange={e => {
                  const val = e.target.value;
                  const autoSlug = val.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
                  setForm({ ...form, name: val, subdomain: val.trim() ? (autoSlug || 'society') : '' });
                }}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 focus:border-[#880E4F]"
                placeholder={t('e.g. Polonnaruwa Cooperative Bank')}
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">{t('Subdomain Code (Auto)')}</label>
              <input
                type="text"
                value={form.subdomain}
                readOnly
                tabIndex={-1}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm bg-slate-100 text-slate-500 cursor-not-allowed select-none"
                placeholder={t('Auto-filled from name')}
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <p className="text-[10px] font-bold text-[#880E4F] uppercase tracking-wider mb-3">{t('Initial Setup (Admin & Branch)')}</p>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">{t('Main Branch Name')}</label>
                <input type="text" value={form.branchName} onChange={e => setForm({ ...form, branchName: e.target.value })} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 focus:border-[#880E4F]" placeholder={t('e.g. Polonnaruwa Main Branch')} required />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">{t('Admin Username')}</label>
                <input type="text" autoComplete="off" value={form.adminUsername} onChange={e => setForm({ ...form, adminUsername: e.target.value })} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 focus:border-[#880E4F]" placeholder={t('e.g. admin_polo')} required />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">{t('Admin Password')}</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={form.adminPassword}
                    onChange={e => setForm({ ...form, adminPassword: e.target.value })}
                    className={`w-full border rounded-xl px-4 py-2.5 pr-10 text-sm focus:ring-2 focus:outline-none ${
                      !pwd
                        ? 'border-slate-200 focus:ring-[#880E4F]/30 focus:border-[#880E4F]'
                        : isPwdValid
                          ? 'border-emerald-400 focus:ring-emerald-500'
                          : 'border-red-300 focus:ring-red-400'
                    }`}
                    placeholder="••••••••"
                    required
                    pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$#&*])[A-Za-z\d@$#&*]{8,}"
                    title="8+ chars, uppercase, lowercase, number, and @$#&*"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(v => !v)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
            </div>
            {!pwd ? (
              <p className="text-[11px] text-slate-400 mt-1.5">Use 8+ chars with A-Z, a-z, 0-9, and @$#&*</p>
            ) : isPwdValid ? (
              <p className="text-[11px] font-medium text-emerald-600 mt-1.5">✓ Strong password</p>
            ) : (
              <p className="text-[11px] font-medium text-red-500 mt-1.5">
                {hasInvalidSymbol
                  ? 'Only @$#&* special characters are allowed'
                  : `Missing: ${missingLabels.join(', ')}`}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-slate-500 font-semibold hover:bg-slate-100 rounded-xl transition whitespace-nowrap">{t('Cancel')}</button>
            <button type="submit" disabled={submitting} className="px-5 py-2 coop-gradient-primary text-white font-semibold rounded-xl transition shadow-sm disabled:opacity-50 whitespace-nowrap">
              {submitting ? 'Creating...' : t('Create Society')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Tenants Tab ──────────────────────────────────────────────────────────────
function TenantsTab() {
  const { t } = useLanguage();
  const [tenants, setTenants] = useState<any[]>([]);
  const [federations, setFederations] = useState<AuthService.FederationDTO[]>([]);
  const [fedAdmins, setFedAdmins] = useState<AuthService.UserDTO[]>([]);
  const [selectedFederation, setSelectedFederation] = useState<AuthService.FederationDTO | null>(null);
  const [fedSubTab, setFedSubTab] = useState<'societies' | 'security_logs'>('societies');
  const [loading, setLoading] = useState(false);
  const [viewTenantId, setViewTenantId] = useState<number | null>(null);
  const [viewTenantName, setViewTenantName] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [showAddFed, setShowAddFed] = useState(false);
  const [newFedForm, setNewFedForm] = useState({ name: '', code: '' });
  const [newFedError, setNewFedError] = useState('');
  const [savingNewFed, setSavingNewFed] = useState(false);
  const [showAddFedAdmin, setShowAddFedAdmin] = useState(false);
  const [fedForm, setFedForm] = useState({ fullName: '', username: '', password: '', email: '', federationId: '' });
  const [fedError, setFedError] = useState('');
  const [savingFed, setSavingFed] = useState(false);

  const fetchFederations = async () => {
    setLoading(true);
    try {
      const feds = await AuthService.getFederations();
      const list = Array.isArray(feds) ? feds : [];
      setFederations(list);
    } catch (e) {
      console.error('Failed to fetch federations', e);
    } finally {
      setLoading(false);
    }
  };

  const fetchTenants = async () => {
    setLoading(true);
    try {
      const userStr = localStorage.getItem('user');
      const user = userStr ? JSON.parse(userStr) : null;
      const headers = user?.token ? { Authorization: 'Bearer ' + user.token } : {};
      const baseUrl = import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}/auth` : '/api/v1/auth';
      const res = await axios.get(`${baseUrl}/organizations`, { headers });
      setTenants(res.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchFedAdmins = async () => {
    try {
      const users = await AuthService.getUsers(0);
      setFedAdmins((Array.isArray(users) ? users : []).filter(u => u.role === 'FED_ADMIN'));
    } catch (e) {
      console.error('Failed to fetch federation admins', e);
    }
  };

  useEffect(() => {
    fetchFederations();
    fetchTenants();
    fetchFedAdmins();
  }, []);

  const handleCreateFederation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFedForm.name.trim()) return;
    setNewFedError('');
    setSavingNewFed(true);
    try {
      await AuthService.createFederation({
        name: newFedForm.name.trim(),
        code: newFedForm.code.trim() || undefined,
      });
      setNewFedForm({ name: '', code: '' });
      setShowAddFed(false);
      await fetchFederations();
      Swal.fire('Success', 'Federation created successfully!', 'success');
    } catch (err: any) {
      setNewFedError(typeof err?.response?.data === 'string' ? err.response.data : (err?.response?.data?.message || 'Failed to create federation'));
    } finally {
      setSavingNewFed(false);
    }
  };

  const toggleFederationStatus = async (fedId: number, currentStatus: string) => {
    try {
      const newStatus = currentStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      await AuthService.updateFederationStatus(fedId, newStatus);
      fetchFederations();
    } catch (err) {
      console.error('Error updating federation status', err);
    }
  };

  const toggleFedAdminStatus = async (admin: AuthService.UserDTO) => {
    if (!admin.userId) return;
    try {
      const nextStatus = admin.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      await AuthService.updateUser(admin.userId, { ...admin, password: '', status: nextStatus }, 0);
      fetchFedAdmins();
    } catch (err) {
      console.error('Error updating federation admin status', err);
      Swal.fire('Error', 'Failed to update admin status', 'error');
    }
  };

  const handleDeleteFedAdmin = async (admin: AuthService.UserDTO) => {
    if (!admin.userId) return;
    const confirm = await Swal.fire({
      title: 'Delete Federation Admin?',
      text: `${admin.fullName} (@${admin.username}) will be removed.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Delete',
    });
    if (!confirm.isConfirmed) return;
    try {
      await AuthService.deleteUser(admin.userId, 0);
      fetchFedAdmins();
      Swal.fire('Deleted', 'Federation Admin removed.', 'success');
    } catch (err) {
      console.error('Error deleting federation admin', err);
      Swal.fire('Error', 'Failed to delete Federation Admin', 'error');
    }
  };

  const filteredTenants = selectedFederation
    ? tenants.filter(org => org.federationId === selectedFederation.federationId)
    : tenants;

  const toggleStatus = async (id: number, currentStatus: string) => {
    try {
      const newStatus = currentStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      await AuthService.updateOrganizationStatus(id, newStatus);
      fetchTenants();
    } catch (err) {
      console.error('Error updating status', err);
    }
  };

  if (viewTenantId) {
    return <TenantInsightsView tenantId={viewTenantId} tenantName={viewTenantName} onBack={() => setViewTenantId(null)} />;
  }

  return (
    <div className="p-8">
      {!selectedFederation ? (
        <div className="flex flex-wrap justify-between items-end gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-800 mb-1">Federations (SaaS Hierarchy)</h2>
            <p className="text-slate-500 text-sm">Select a federation via View to manage its cooperative societies, admins, and security logs.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button onClick={() => { setNewFedError(''); setShowAddFed(true); }} className="coop-gradient-primary text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 transition shadow-sm text-sm">
              <Plus size={18} /> Add Federation
            </button>
          </div>
        </div>
      ) : (
        <div className="mb-6 space-y-4">
          <div className="flex flex-wrap justify-between items-end gap-4">
            <div>
              <button onClick={() => { setSelectedFederation(null); setFedSubTab('societies'); }} className="inline-flex items-center gap-1.5 text-xs font-bold text-[#880E4F] hover:text-[#66093B] mb-2">
                <ArrowLeft size={14} /> Back to Federations
              </button>
              <h2 className="text-2xl font-bold text-slate-800 mb-1">{selectedFederation.name} — Societies</h2>
              <p className="text-slate-500 text-sm">Cooperative societies, administrators, and security logs for this federation.</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button onClick={() => {
                setFedError('');
                setFedForm({ fullName: '', username: '', password: '', email: '', federationId: String(selectedFederation.federationId) });
                setShowAddFedAdmin(true);
              }} className="bg-[#343194] hover:bg-[#2a277a] text-white px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 transition shadow-sm text-sm">
                <Users size={16} /> Add Federation Admin
              </button>
              <button onClick={() => setShowAdd(true)} className="coop-gradient-primary text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 transition shadow-sm text-sm">
                <Plus size={18} /> Add Organization
              </button>
            </div>
          </div>

          <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-[#EBDCE5]">
            <button
              onClick={() => setFedSubTab('societies')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${fedSubTab === 'societies' ? 'bg-white text-[#880E4F] shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              <Building size={14} /> {t('Societies & Admins')}
            </button>
            <button
              onClick={() => setFedSubTab('security_logs')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${fedSubTab === 'security_logs' ? 'bg-white text-[#880E4F] shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              <Shield size={14} /> {t('Security Logs')}
            </button>
          </div>
        </div>
      )}

      {showAddFed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl p-6 shadow-xl border border-[#EBDCE5] w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-slate-800">Create Federation</h3>
              <button onClick={() => setShowAddFed(false)} className="text-slate-400 hover:text-slate-600"><X size={20} /></button>
            </div>
            {newFedError && <div className="text-red-500 text-sm mb-4 bg-red-50 p-3 rounded-lg border border-red-100">{newFedError}</div>}
            <form onSubmit={handleCreateFederation} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1 uppercase">Federation Name</label>
                <input type="text" value={newFedForm.name} onChange={e => setNewFedForm({ ...newFedForm, name: e.target.value })} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 focus:border-[#880E4F]" placeholder="e.g. Southern Province Cooperative Federation" required />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1 uppercase">Code (Optional Slug)</label>
                <input type="text" value={newFedForm.code} onChange={e => setNewFedForm({ ...newFedForm, code: e.target.value.toLowerCase() })} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 focus:border-[#880E4F]" placeholder="e.g. southern-prov" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAddFed(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600">Cancel</button>
                <button type="submit" disabled={savingNewFed} className="px-5 py-2 rounded-xl coop-gradient-primary text-white text-sm font-bold disabled:opacity-50 shadow-sm">{savingNewFed ? 'Creating...' : 'Create Federation'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAddFedAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl p-6 shadow-xl border border-slate-100 w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-slate-800">Register Federation Admin (FED_ADMIN)</h3>
              <button onClick={() => setShowAddFedAdmin(false)} className="text-slate-400 hover:text-slate-600"><X size={20} /></button>
            </div>
            {fedError && <div className="text-red-500 text-sm mb-4 bg-red-50 p-3 rounded-lg border border-red-100">{fedError}</div>}
            <form onSubmit={async (e) => {
              e.preventDefault();
              setFedError('');
              setSavingFed(true);
              try {
                await AuthService.createUser({
                  fullName: fedForm.fullName,
                  username: fedForm.username,
                  password: fedForm.password,
                  role: 'FED_ADMIN',
                  branchId: undefined as any,
                  federationId: selectedFederation ? selectedFederation.federationId : Number(fedForm.federationId),
                  status: 'ACTIVE',
                  email: fedForm.email,
                  mfaType: 'NONE',
                }, 0);
                setShowAddFedAdmin(false);
                setFedForm({ fullName: '', username: '', password: '', email: '', federationId: '' });
                fetchFedAdmins();
                Swal.fire('Success', 'Federation Admin created successfully!', 'success');
              } catch (err: any) {
                const data = err?.response?.data;
                const msg = typeof data === 'string'
                  ? data
                  : (data?.message || data?.error || (data && typeof data === 'object' ? Object.values(data).join(', ') : 'Failed to create Federation Admin'));
                setFedError(msg);
              } finally {
                setSavingFed(false);
              }
            }} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1 uppercase">Full Name</label>
                <input type="text" value={fedForm.fullName} onChange={e => setFedForm({ ...fedForm, fullName: e.target.value })} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm" placeholder="Federation Administrator" required pattern="^[a-zA-Z0-9._\s-]{3,100}$" title="Use 3-100 characters (letters, numbers, spaces, dots, hyphens, underscores)" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1 uppercase">Username</label>
                <input type="text" autoComplete="off" value={fedForm.username} onChange={e => setFedForm({ ...fedForm, username: e.target.value })} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm" placeholder="fed_admin" required />
              </div>
              {!selectedFederation && (
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1 uppercase">Federation</label>
                  <select value={fedForm.federationId} onChange={e => setFedForm({ ...fedForm, federationId: e.target.value })} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm bg-white" required>
                    <option value="" disabled>Select Federation...</option>
                    {federations.map(f => (
                      <option key={f.federationId} value={f.federationId}>{f.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1 uppercase">Password (8+ chars, upper, lower, number, @$#&*)</label>
                <input type="password" autoComplete="new-password" value={fedForm.password} onChange={e => setFedForm({ ...fedForm, password: e.target.value })} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm" required />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1 uppercase">Email (Optional)</label>
                <input type="email" value={fedForm.email} onChange={e => setFedForm({ ...fedForm, email: e.target.value })} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm" placeholder="fedadmin@hmcs.lk" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAddFedAdmin(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600">Cancel</button>
                <button type="submit" disabled={savingFed} className="px-5 py-2 rounded-xl coop-gradient-primary text-white text-sm font-bold disabled:opacity-50 shadow-sm">{savingFed ? 'Creating...' : 'Create FED_ADMIN'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAdd && (
        <AddOrganizationModal
          federations={federations}
          fixedFederationId={selectedFederation?.federationId ?? null}
          onClose={() => setShowAdd(false)}
          onCreated={() => {
            fetchTenants();
            fetchFederations();
          }}
        />
      )}



      {!selectedFederation ? (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="py-4 px-6 text-xs font-bold text-slate-400 uppercase tracking-wider">ID</th>
                <th className="py-4 px-6 text-xs font-bold text-slate-400 uppercase tracking-wider">Federation Name</th>
                <th className="py-4 px-6 text-xs font-bold text-slate-400 uppercase tracking-wider">Code</th>
                <th className="py-4 px-6 text-xs font-bold text-slate-400 uppercase tracking-wider">Federation Admins</th>
                <th className="py-4 px-6 text-xs font-bold text-slate-400 uppercase tracking-wider">Societies</th>
                <th className="py-4 px-6 text-xs font-bold text-slate-400 uppercase tracking-wider">Status</th>
                <th className="py-4 px-6 text-xs font-bold text-slate-400 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {loading && federations.length === 0 ? (
                <tr><td colSpan={7} className="py-8 text-center text-slate-500">Loading federations...</td></tr>
              ) : federations.length === 0 ? (
                <tr><td colSpan={7} className="py-8 text-center text-slate-500">No federations found.</td></tr>
              ) : (
                federations.map(fed => {
                  const societyCount = tenants.filter(org => org.federationId === fed.federationId).length || Number(fed.organizationCount || 0);
                  const adminsForFed = fedAdmins.filter(a => a.federationId === fed.federationId);
                  return (
                    <tr key={fed.federationId} className="border-b border-slate-50 hover:bg-slate-50/50">
                      <td className="py-4 px-6 font-semibold text-slate-400">#{fed.federationId}</td>
                      <td className="py-4 px-6 font-bold text-slate-800">{fed.name}</td>
                      <td className="py-4 px-6">
                        <span className="font-mono text-[#880E4F] bg-[#FDF2F8] border border-[#EBDCE5] px-2.5 py-1 rounded-md text-xs font-semibold">{fed.code}</span>
                      </td>
                      <td className="py-4 px-6">
                        {adminsForFed.length === 0 ? (
                          <span className="text-xs text-slate-400 italic">None</span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {adminsForFed.map(a => (
                              <span key={a.userId || a.username} className={`px-2 py-0.5 rounded-md text-xs font-semibold ${a.status === 'ACTIVE' ? 'bg-[#F4F3FF] text-[#343194] border border-[#343194]/20' : 'bg-slate-100 text-slate-500 line-through'}`}>
                                {a.username}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-6">
                        <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-700">{societyCount} {societyCount === 1 ? 'Society' : 'Societies'}</span>
                      </td>
                      <td className="py-4 px-6">
                        <span className={`px-2.5 py-1 rounded-lg text-xs font-bold ${fed.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                          {fed.status}
                        </span>
                      </td>
                      <td className="py-4 px-6 flex gap-2">
                        <button onClick={() => toggleFederationStatus(fed.federationId, fed.status)} className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition ${fed.status === 'ACTIVE' ? 'border-red-200 text-red-600 hover:bg-red-50' : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50'}`}>
                          {fed.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                        </button>
                        <button onClick={() => { setSelectedFederation(fed); setFedSubTab('societies'); }} className="text-xs font-bold px-3 py-1.5 rounded-lg border border-[#EBDCE5] text-[#880E4F] hover:bg-[#FDF2F8] transition flex items-center gap-1">
                          <Eye size={14} /> View
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ) : fedSubTab === 'security_logs' ? (
        <SystemSecurityLogsView
          key={`fed-logs-${selectedFederation.federationId}`}
          federationId={selectedFederation.federationId}
          federationName={selectedFederation.name}
        />
      ) : (
        <div className="space-y-6">
          {/* Federation Admins Section for Selected Federation */}
          <div className="bg-white rounded-2xl shadow-sm border border-[#EBDCE5]/60 overflow-hidden">
            <div className="px-6 py-3.5 coop-header-bar border-b border-[#EBDCE5] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users size={16} className="text-[#880E4F]" />
                <h3 className="text-sm font-bold text-slate-800">
                  Federation Administrators ({fedAdmins.filter(a => a.federationId === selectedFederation.federationId).length})
                </h3>
              </div>
              <span className="text-xs text-slate-500">{selectedFederation.name}</span>
            </div>
            {fedAdmins.filter(a => a.federationId === selectedFederation.federationId).length === 0 ? (
              <div className="px-6 py-4 text-xs text-slate-500">
                No Federation Admins assigned to {selectedFederation.name} yet. Click <span className="font-semibold text-[#880E4F]">Add Federation Admin</span> above to create one.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {fedAdmins
                  .filter(a => a.federationId === selectedFederation.federationId)
                  .map(admin => (
                    <div key={admin.userId || admin.username} className="px-6 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-[#FDF7FA]/60">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-[#FDF2F8] text-[#880E4F] border border-[#EBDCE5] font-bold text-xs flex items-center justify-center">
                          {(admin.fullName || admin.username || 'F').charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-slate-800">{admin.fullName}</span>
                            <span className="font-mono text-xs bg-[#F4F3FF] text-[#343194] px-2 py-0.5 rounded-md font-semibold">@{admin.username}</span>
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${admin.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                              {admin.status}
                            </span>
                          </div>
                          {admin.email && <p className="text-xs text-slate-400">{admin.email}</p>}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => toggleFedAdminStatus(admin)}
                          className={`text-xs font-bold px-3 py-1 rounded-lg border transition ${admin.status === 'ACTIVE' ? 'border-amber-200 text-amber-700 hover:bg-amber-50' : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50'}`}
                        >
                          {admin.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          onClick={() => handleDeleteFedAdmin(admin)}
                          className="text-xs font-bold px-3 py-1 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 transition"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-[#EBDCE5]/60 overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="py-4 px-6 text-xs font-bold text-slate-400 uppercase tracking-wider">ID</th>
                <th className="py-4 px-6 text-xs font-bold text-slate-400 uppercase tracking-wider">Organization Name</th>
                <th className="py-4 px-6 text-xs font-bold text-slate-400 uppercase tracking-wider">Subdomain</th>
                <th className="py-4 px-6 text-xs font-bold text-slate-400 uppercase tracking-wider">Status</th>
                <th className="py-4 px-6 text-xs font-bold text-slate-400 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {loading ? (
                <tr><td colSpan={5} className="py-8 text-center text-slate-500">Loading societies...</td></tr>
              ) : filteredTenants.length === 0 ? (
                <tr><td colSpan={5} className="py-8 text-center text-slate-500">No societies found in {selectedFederation.name}. Click "+ Add Organization" to create one.</td></tr>
              ) : (
                filteredTenants.map(org => (
                  <tr key={org.organizationId} className="border-b border-slate-50 hover:bg-[#FDF7FA]/60">
                    <td className="py-4 px-6 font-semibold text-slate-400">#{org.organizationId}</td>
                    <td className="py-4 px-6 font-bold text-slate-800">{org.name}</td>
                    <td className="py-4 px-6">
                      <span className="font-mono text-[#880E4F] bg-[#FDF2F8] border border-[#EBDCE5] px-2 py-1 rounded-md text-xs font-semibold">{org.subdomain}.cooperation.com</span>
                    </td>
                    <td className="py-4 px-6">
                      <span className={`px-2.5 py-1 rounded-lg text-xs font-bold ${org.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                        {org.status}
                      </span>
                    </td>
                    <td className="py-4 px-6 flex gap-2">
                      <button onClick={() => toggleStatus(org.organizationId, org.status)} className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition ${org.status === 'ACTIVE' ? 'border-red-200 text-red-600 hover:bg-red-50' : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50'}`}>
                        {org.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                      </button>
                      <button onClick={() => { setViewTenantId(org.organizationId); setViewTenantName(org.name); }} className="text-xs font-bold px-3 py-1.5 rounded-lg border border-[#EBDCE5] text-[#880E4F] hover:bg-[#FDF2F8] transition flex items-center gap-1">
                        <Eye size={14} /> View
                      </button>
                      {org.organizationId > 1 && (
                        <button
                          onClick={() => confirmAndDeleteOrganization(org, async () => { await Promise.all([fetchTenants(), fetchFederations()]); })}
                          className="text-xs font-bold px-2.5 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 transition flex items-center gap-1"
                          title="Delete Society"
                        >
                          <Trash2 size={14} /> Delete
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          </div>
        </div>
      )}


    </div>
  );
}

// ── Shared Organization Delete Confirmation Helper ────────────────────────────
async function confirmAndDeleteOrganization(org: any, onDeleted: () => Promise<any> | void) {
  const result = await Swal.fire({
    title: `Delete Society "${org.name}"?`,
    html: `
      <div style="text-align:left;font-size:13px;line-height:1.5;color:#475569;">
        <p style="margin-bottom:8px;">This will permanently remove <strong>${org.name}</strong> (<code>${org.subdomain}</code>), its branches, staff logins, and default settings.</p>
        <p style="margin-bottom:8px;color:#b45309;font-weight:600;">Only societies with zero members, accounts, loans, or pawning records can be deleted.</p>
        <p>Type <strong>${org.name}</strong> below to confirm:</p>
      </div>
    `,
    icon: 'warning',
    input: 'text',
    inputPlaceholder: org.name,
    showCancelButton: true,
    confirmButtonColor: '#dc2626',
    confirmButtonText: 'Permanently Delete',
    cancelButtonText: 'Cancel',
    inputValidator: (value) => {
      if (!value || value.trim() !== org.name.trim()) {
        return `Please type "${org.name}" exactly to confirm deletion.`;
      }
      return null;
    },
  });

  if (!result.isConfirmed) return;

  try {
    await AuthService.deleteOrganization(org.organizationId);
    await onDeleted();
    Swal.fire({
      title: 'Deleted',
      text: `${org.name} has been permanently deleted.`,
      icon: 'success',
      timer: 2000,
      showConfirmButton: false,
    });
  } catch (err: any) {
    const data = err?.response?.data;
    const msg = typeof data === 'string' ? data : (data?.message || 'Failed to delete society');
    Swal.fire('Cannot Delete Society', msg, 'error');
  }
}

// ── Shared Live System Status Helpers ─────────────────────────────────────────
function formatUptimeDuration(seconds?: number): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return '...';
  if (seconds < 60) return `${Math.floor(seconds)}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return `${h}h ${m}m`;
  }
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  return `${d}d ${h}h`;
}

function useLiveSystemStatus() {
  const [systemStatus, setSystemStatus] = useState<AuthService.SystemStatusDTO | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);

  useEffect(() => {
    let active = true;
    AuthService.getSystemStatus()
      .then(data => { if (active) setSystemStatus(data); })
      .catch(err => console.error('Failed to fetch system status', err))
      .finally(() => { if (active) setStatusLoading(false); });
    return () => { active = false; };
  }, []);

  return { systemStatus, statusLoading };
}

function buildUptimeCard(
  systemStatus: AuthService.SystemStatusDTO | null,
  statusLoading: boolean,
  t: (key: string) => string
) {
  if (statusLoading && !systemStatus) {
    return { icon: Server, label: t('System Uptime'), value: '...', sub: t('Checking services...'), color: 'text-purple-600', bg: 'bg-purple-50' };
  }
  if (!systemStatus || !systemStatus.dbConnected) {
    return { icon: Server, label: t('System Uptime'), value: t('Degraded'), sub: t('Database unreachable'), color: 'text-red-600', bg: 'bg-red-50' };
  }
  const allServicesUp = systemStatus.servicesUp === systemStatus.servicesTotal;
  return {
    icon: Server,
    label: t('System Uptime'),
    value: formatUptimeDuration(systemStatus.dbUptimeSeconds),
    sub: `${systemStatus.servicesUp}/${systemStatus.servicesTotal} ${t('services online')}`,
    color: allServicesUp ? 'text-purple-600' : 'text-amber-600',
    bg: allServicesUp ? 'bg-purple-50' : 'bg-amber-50',
  };
}

function buildBackupCard(
  systemStatus: AuthService.SystemStatusDTO | null,
  statusLoading: boolean,
  t: (key: string) => string
) {
  if (statusLoading && !systemStatus) {
    return { icon: Database, label: t('Daily Backup'), value: '...', sub: t('Checking backup status...'), color: 'text-emerald-600', bg: 'bg-emerald-50' };
  }
  const backup = systemStatus?.dailyBackup;
  if (!backup) {
    return { icon: Database, label: t('Daily Backup'), value: t('Pending'), sub: t('No backup recorded yet'), color: 'text-amber-600', bg: 'bg-amber-50' };
  }
  const isSuccess = backup.status === 'SUCCESS';
  const formattedTime = backup.executionTime
    ? new Date(backup.executionTime).toLocaleString('en-US', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      })
    : (backup.details || t('Backup recorded'));
  return {
    icon: Database,
    label: t('Daily Backup'),
    value: isSuccess ? t('Success') : backup.status,
    sub: formattedTime,
    color: isSuccess ? 'text-emerald-600' : 'text-red-600',
    bg: isSuccess ? 'bg-emerald-50' : 'bg-red-50',
  };
}

// ── Federation Overview Tab (Level 1: Federations -> Level 2: Societies) ────
function FederationOverviewTab({
  activeFederation,
  scopedFederationId,
  onSelectFederation,
  onClearFederation,
  onSelectTenant,
}: {
  activeFederation: AuthService.FederationDTO | null;
  scopedFederationId?: number | null;
  onSelectFederation: (fed: AuthService.FederationDTO) => void;
  onClearFederation: () => void;
  onSelectTenant: (org: any) => void;
}) {
  const { t } = useLanguage();
  const [federations, setFederations] = useState<AuthService.FederationDTO[]>([]);
  const [societies, setSocieties] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddSociety, setShowAddSociety] = useState(false);
  const { systemStatus, statusLoading } = useLiveSystemStatus();

  const effectiveFedId = scopedFederationId ?? activeFederation?.federationId ?? null;

  const loadSocieties = (fedId: number) => {
    setLoading(true);
    const baseUrl = import.meta.env.VITE_API_URL || '/api/v1';
    return axios.get(`${baseUrl}/auth/organizations`, {
      params: { federationId: fedId },
      headers: AuthService.authHeader(0),
      withCredentials: true,
    })
      .then(res => setSocieties(Array.isArray(res.data) ? res.data : []))
      .catch(err => console.error('Failed to load societies', err))
      .finally(() => setLoading(false));
  };

  const handleToggleSocietyStatus = async (org: any) => {
    if (!effectiveFedId) return;
    const isActive = org.status === 'ACTIVE';
    const nextStatus = isActive ? 'INACTIVE' : 'ACTIVE';
    const result = await Swal.fire({
      title: isActive ? `${t('Deactivate')} ${org.name}?` : `${t('Activate')} ${org.name}?`,
      text: isActive
        ? 'All users in this society will be logged out and blocked from logging in until reactivated.'
        : 'Users in this society will be able to log in again.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: isActive ? '#dc2626' : '#059669',
      confirmButtonText: isActive ? t('Deactivate') : t('Activate'),
    });
    if (!result.isConfirmed) return;
    try {
      await AuthService.updateOrganizationStatus(org.organizationId, nextStatus);
      await loadSocieties(effectiveFedId);
      Swal.fire({
        title: 'Success',
        text: `${org.name} is now ${nextStatus}.`,
        icon: 'success',
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (err: any) {
      const msg = err?.response?.data || 'Failed to update society status';
      Swal.fire('Error', typeof msg === 'string' ? msg : 'Failed to update society status', 'error');
    }
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    if (!effectiveFedId) {
      AuthService.getFederations()
        .then(data => { if (active) setFederations(Array.isArray(data) ? data : []); })
        .catch(err => console.error('Failed to load federations', err))
        .finally(() => { if (active) setLoading(false); });
    } else {
      loadSocieties(effectiveFedId);
    }
    return () => { active = false; };
  }, [effectiveFedId]);

  if (!effectiveFedId) {
    const activeFedCount = federations.filter(f => f.status === 'ACTIVE').length;
    const totalSocietyCount = federations.reduce((sum, f) => sum + Number(f.organizationCount || 0), 0);

    return (
      <div className="space-y-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: Layers,      label: t('Total Federations'),  value: loading ? '...' : federations.length.toString(), sub: t('Federations'), color: 'text-[#880E4F]', bg: 'bg-[#FDF2F8]' },
            { icon: CheckCircle, label: t('Active Federations'), value: loading ? '...' : `${activeFedCount} / ${federations.length}`, sub: t('All online'), color: 'text-emerald-600', bg: 'bg-emerald-50' },
            { icon: Building,    label: t('Total Societies'),    value: loading ? '...' : totalSocietyCount.toString(), sub: t('Cooperative Societies'), color: 'text-[#343194]', bg: 'bg-[#F4F3FF]' },
            buildUptimeCard(systemStatus, statusLoading, t),
          ].map(c => (
            <div key={c.label} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl ${c.bg} flex items-center justify-center shrink-0`}>
                <c.icon size={18} className={c.color} />
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-400 uppercase">{c.label}</p>
                <p className="text-xl font-bold text-slate-800">{c.value}</p>
                <p className="text-[11px] text-slate-400">{c.sub}</p>
              </div>
            </div>
          ))}
        </div>

        <div>
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-4">
            {t('Federations Network - Click to Manage')}
          </p>
          {loading ? (
            <div className="bg-white rounded-2xl p-12 text-center border border-slate-100 text-slate-400 text-sm">
              {t('Loading federations...')}
            </div>
          ) : federations.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center border border-slate-100 text-slate-400 text-sm">
              {t('No federations found.')}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {federations.map((fed, idx) => {
                const g = BRANCH_GLOWS[idx % BRANCH_GLOWS.length];
                const isActive = fed.status === 'ACTIVE';
                return (
                  <button
                    key={fed.federationId}
                    onClick={() => onSelectFederation(fed)}
                    style={{
                      background: g.bg,
                      border: `1.5px solid ${g.border}`,
                      boxShadow: `0 0 18px ${g.glow}, 0 4px 20px rgba(0,0,0,0.06)`,
                      transition: 'box-shadow 0.2s ease, transform 0.2s ease',
                      width: '100%',
                    }}
                    onMouseEnter={e => {
                      (e.currentTarget as HTMLElement).style.boxShadow = `0 0 32px ${g.glow}, 0 8px 32px rgba(0,0,0,0.12)`;
                      (e.currentTarget as HTMLElement).style.transform = 'translateY(-5px)';
                    }}
                    onMouseLeave={e => {
                      (e.currentTarget as HTMLElement).style.boxShadow = `0 0 18px ${g.glow}, 0 4px 20px rgba(0,0,0,0.06)`;
                      (e.currentTarget as HTMLElement).style.transform = 'translateY(0)';
                    }}
                    className="rounded-2xl p-6 text-left cursor-pointer"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div
                        className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-bold"
                        style={{ background: g.badge }}
                      >
                        F{fed.federationId}
                      </div>
                      <span className="flex items-center gap-1 text-xs font-bold" style={{ color: isActive ? g.badge : '#dc2626' }}>
                        <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: isActive ? g.badge : '#dc2626' }} />
                        {isActive ? t('Online') : fed.status}
                      </span>
                    </div>
                    <p className="font-bold text-slate-800 text-base mb-1">{t(fed.name)}</p>
                    <p className="text-xs text-slate-400 mb-4 font-mono">{fed.code}</p>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-white/80 text-slate-700">
                        {fed.organizationCount ?? 0} {t('Societies')}
                      </span>
                      <ChevronRight size={15} style={{ color: g.badge }} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  const activeCount = societies.filter(s => s.status === 'ACTIVE').length;

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { icon: Building, label: t('Total Societies'),  value: loading ? '...' : societies.length.toString(), sub: t('Cooperative Societies'), color: 'text-[#880E4F]',    bg: 'bg-[#FDF2F8]' },
          { icon: CheckCircle, label: t('Active Societies'), value: loading ? '...' : `${activeCount} / ${societies.length}`, sub: t('All online'), color: 'text-emerald-600',   bg: 'bg-emerald-50' },
          buildUptimeCard(systemStatus, statusLoading, t),
          buildBackupCard(systemStatus, statusLoading, t),
        ].map(c => (
          <div key={c.label} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl ${c.bg} flex items-center justify-center shrink-0`}>
              <c.icon size={18} className={c.color} />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase">{c.label}</p>
              <p className="text-xl font-bold text-slate-800">{c.value}</p>
              <p className="text-[11px] text-slate-400">{c.sub}</p>
            </div>
          </div>
        ))}
      </div>

      <div>
        <div className="flex items-center justify-between mb-4">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest">
            {activeFederation?.name ? `${activeFederation.name} — ` : ''}{t('Cooperative Societies Network - Click to Manage')}
          </p>
          {!scopedFederationId && (
            <button
              onClick={onClearFederation}
              className="flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 shadow-sm transition"
            >
              <ArrowLeft size={14} /> {t('Back to Federations')}
            </button>
          )}
        </div>
        {loading ? (
          <div className="bg-white rounded-2xl p-12 text-center border border-slate-100 text-slate-400 text-sm">
            {t('Loading societies...')}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {societies.map((org, idx) => {
              const g = BRANCH_GLOWS[idx % BRANCH_GLOWS.length];
              const isActive = org.status === 'ACTIVE';
              return (
                <div
                  key={org.organizationId}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectTenant(org)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectTenant(org);
                    }
                  }}
                  style={{
                    background: g.bg,
                    border: `1.5px solid ${g.border}`,
                    boxShadow: `0 0 18px ${g.glow}, 0 4px 20px rgba(0,0,0,0.06)`,
                    transition: 'box-shadow 0.2s ease, transform 0.2s ease',
                    width: '100%',
                  }}
                  onMouseEnter={e => {
                    (e.currentTarget as HTMLElement).style.boxShadow = `0 0 32px ${g.glow}, 0 8px 32px rgba(0,0,0,0.12)`;
                    (e.currentTarget as HTMLElement).style.transform = 'translateY(-5px)';
                  }}
                  onMouseLeave={e => {
                    (e.currentTarget as HTMLElement).style.boxShadow = `0 0 18px ${g.glow}, 0 4px 20px rgba(0,0,0,0.06)`;
                    (e.currentTarget as HTMLElement).style.transform = 'translateY(0)';
                  }}
                  className="rounded-2xl p-5 text-left cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold"
                      style={{ background: g.badge }}
                    >
                      S{org.organizationId}
                    </div>
                    <span className="flex items-center gap-1 text-xs font-bold" style={{ color: isActive ? g.badge : '#dc2626' }}>
                      <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: isActive ? g.badge : '#dc2626' }} />
                      {isActive ? t('Online') : org.status}
                    </span>
                  </div>
                  <p className="font-semibold text-slate-800 text-sm mb-0.5">{t(org.name)}</p>
                  <p className="text-xs text-slate-400 mb-3 font-mono">{org.subdomain}</p>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold px-2 py-1 rounded-lg bg-white/70 text-slate-600">
                      {t('Society Admin')}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          handleToggleSocietyStatus(org);
                        }}
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border bg-white/85 transition ${
                          isActive
                            ? 'border-red-200 text-red-600 hover:bg-red-50'
                            : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50'
                        }`}
                      >
                        {isActive ? t('Deactivate') : t('Activate')}
                      </button>
                      {org.organizationId > 1 && effectiveFedId && (
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            confirmAndDeleteOrganization(org, () => loadSocieties(effectiveFedId));
                          }}
                          className="p-1.5 rounded-lg border border-red-200 text-red-600 bg-white/85 hover:bg-red-50 transition"
                          title={t('Delete')}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                      <ChevronRight size={14} style={{ color: g.badge }} />
                    </div>
                  </div>
                </div>
              );
            })}
            <button
              onClick={() => setShowAddSociety(true)}
              style={{
                background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)',
                border: '1.5px dashed #cbd5e1',
                boxShadow: '0 0 18px rgba(148, 163, 184, 0.2), 0 4px 20px rgba(0,0,0,0.04)',
                transition: 'box-shadow 0.2s ease, transform 0.2s ease, border-color 0.2s ease, background 0.2s ease',
              }}
              onMouseEnter={e => {
                (e.currentTarget as HTMLElement).style.boxShadow = '0 0 32px rgba(148, 163, 184, 0.4), 0 8px 32px rgba(0,0,0,0.08)';
                (e.currentTarget as HTMLElement).style.transform = 'translateY(-5px)';
                (e.currentTarget as HTMLElement).style.borderColor = '#94a3b8';
                (e.currentTarget as HTMLElement).style.background = 'linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%)';
              }}
              onMouseLeave={e => {
                (e.currentTarget as HTMLElement).style.boxShadow = '0 0 18px rgba(148, 163, 184, 0.2), 0 4px 20px rgba(0,0,0,0.04)';
                (e.currentTarget as HTMLElement).style.transform = 'translateY(0)';
                (e.currentTarget as HTMLElement).style.borderColor = '#cbd5e1';
                (e.currentTarget as HTMLElement).style.background = 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)';
              }}
              className="rounded-2xl p-5 text-center cursor-pointer flex flex-col items-center justify-center group min-h-[146px]"
            >
              <div className="w-12 h-12 rounded-full bg-slate-200 text-slate-500 group-hover:bg-slate-300 group-hover:text-slate-700 flex items-center justify-center mb-3 transition-colors">
                <Plus size={24} />
              </div>
              <p className="font-semibold text-slate-600 group-hover:text-slate-800 transition-colors">{t('Add Society')}</p>
            </button>
          </div>
        )}
      </div>

      {showAddSociety && effectiveFedId && (
        <AddOrganizationModal
          fixedFederationId={effectiveFedId}
          onClose={() => setShowAddSociety(false)}
          onCreated={() => loadSocieties(effectiveFedId)}
        />
      )}
    </div>
  );
}

// ── Overview Tab ──────────────────────────────────────────────────────────────
function OverviewTab({ allUsers, onSelectBranch, branches, onAddBranch, activities, user, effectiveTenantId, tenantName, onRefreshUsers }: {
  allUsers: AuthService.UserDTO[];
  onSelectBranch: (b: BranchService.BranchDTO) => void;
  branches: BranchService.BranchDTO[];
  onAddBranch: () => void;
  onDeleteBranch?: (b: BranchService.BranchDTO) => void;
  activities: any[];
  user: any;
  effectiveTenantId?: number | null;
  tenantName?: string;
  onRefreshUsers?: () => void;
}) {
  const { t } = useLanguage();
  const [schedulerStatus, setSchedulerStatus] = useState<Record<string, AccountService.SchedulerLog> | null>(null);
  const [memberCount, setMemberCount] = useState<number | null>(null);
  const { systemStatus, statusLoading } = useLiveSystemStatus();
  const resolvedTenantId = effectiveTenantId ?? user?.tenantId;
  const branchStaffCount = allUsers.filter(
    u => u.role !== 'ORGANIZATION_ADMIN' && u.role !== 'AUDITOR' && u.role !== 'FED_ADMIN' && u.role !== 'PLATFORM_ADMIN'
  ).length;

  useEffect(() => {
    let active = true;
    if (resolvedTenantId && resolvedTenantId !== 0) {
      setMemberCount(null);
      AccountService.getSchedulerStatus()
        .then(res => {
          if (active && res.data) setSchedulerStatus(res.data);
        })
        .catch(err => console.error("Failed to fetch scheduler status", err));
      AccountService.getMemberCount(resolvedTenantId)
        .then(total => {
          if (active) setMemberCount(total);
        })
        .catch(err => console.error("Failed to fetch member count", err));
    }
    return () => { active = false; };
  }, [resolvedTenantId]);

  const formatDateTime = (dateStr: string) => {
    return new Date(dateStr).toLocaleString('en-US', { 
      year: 'numeric', month: 'short', day: '2-digit', 
      hour: '2-digit', minute: '2-digit', hour12: true 
    });
  };

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { icon: Users,    label: t('Branch Staff'),       value: branchStaffCount.toString(), sub: t('Across all branches'), color: 'text-[#880E4F]', bg: 'bg-[#FDF2F8]' },
          ...(resolvedTenantId && resolvedTenantId !== 0 ? [{
            icon: UserCheck, label: t('Total Members'), value: memberCount !== null ? memberCount.toString() : '...', sub: t('Registered customers'), color: 'text-[#343194]', bg: 'bg-[#F4F3FF]'
          }] : []),
          { icon: Building, label: t('Active Branches'),    value: `${branches.filter(b => b.status === 'ACTIVE').length} / ${branches.length}`,   sub: t('All online'),           color: 'text-green-600',   bg: 'bg-green-50' },
          buildUptimeCard(systemStatus, statusLoading, t),
          buildBackupCard(systemStatus, statusLoading, t),
          ...(resolvedTenantId && resolvedTenantId !== 0 ? [{ 
            icon: Clock, 
            label: 'Savings EOD', 
            value: schedulerStatus?.['EOD_SAVINGS'] ? schedulerStatus['EOD_SAVINGS'].status : 'Pending', 
            sub: schedulerStatus?.['EOD_SAVINGS'] ? (
              <span className="flex flex-col gap-0.5 mt-1">
                <span><span className="font-semibold text-slate-500">Last:</span> {formatDateTime(schedulerStatus['EOD_SAVINGS'].executionTime)}</span>
                <span><span className="font-semibold text-slate-500">Next:</span> Today 11:59 PM</span>
              </span>
            ) : 'Next: Today 11:59 PM', 
            color: schedulerStatus?.['EOD_SAVINGS']?.status === 'SUCCESS' ? 'text-green-600' : 'text-orange-600', 
            bg: schedulerStatus?.['EOD_SAVINGS']?.status === 'SUCCESS' ? 'bg-green-50' : 'bg-orange-50' 
          }, { 
            icon: Clock, 
            label: 'Fixed Deposit EOD', 
            value: schedulerStatus?.['EOD_FD'] ? schedulerStatus['EOD_FD'].status : 'Pending', 
            sub: schedulerStatus?.['EOD_FD'] ? (
              <span className="flex flex-col gap-0.5 mt-1">
                <span><span className="font-semibold text-slate-500">Last:</span> {formatDateTime(schedulerStatus['EOD_FD'].executionTime)}</span>
                <span><span className="font-semibold text-slate-500">Next:</span> Today 11:59 PM</span>
              </span>
            ) : 'Next: Today 11:59 PM', 
            color: schedulerStatus?.['EOD_FD']?.status === 'SUCCESS' ? 'text-green-600' : 'text-orange-600', 
            bg: schedulerStatus?.['EOD_FD']?.status === 'SUCCESS' ? 'bg-green-50' : 'bg-orange-50' 
          }] : []),
        ].map(({ icon: Icon, label, value, sub, color, bg }) => (
          <div key={label} className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex items-center gap-4">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${bg}`}>
              <Icon size={22} className={color} />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">{label}</p>
              <p className="text-2xl font-bold text-slate-800">{value}</p>
              <div className="text-xs text-slate-400 mt-0.5">{sub}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Glowing Branch Tiles */}
      <div>
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-4">Live Branch Network - Click to Manage</p>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
          {branches.map((branch, idx) => {
            const g = BRANCH_GLOWS[idx % BRANCH_GLOWS.length];
            const count = allUsers.filter(u => u.branchId === branch.branchId && u.role !== 'ORGANIZATION_ADMIN' && u.role !== 'AUDITOR').length;
            return (
              <div key={branch.branchId} className="relative group/card">
                <button onClick={() => onSelectBranch(branch)}
                  style={{
                    background: g.bg,
                    border: `1.5px solid ${g.border}`,
                    boxShadow: `0 0 18px ${g.glow}, 0 4px 20px rgba(0,0,0,0.06)`,
                    transition: 'box-shadow 0.2s ease, transform 0.2s ease',
                    width: '100%',
                  }}
                  onMouseEnter={e => {
                    (e.currentTarget as HTMLElement).style.boxShadow = `0 0 32px ${g.glow}, 0 8px 32px rgba(0,0,0,0.12)`;
                    (e.currentTarget as HTMLElement).style.transform = 'translateY(-5px)';
                  }}
                  onMouseLeave={e => {
                    (e.currentTarget as HTMLElement).style.boxShadow = `0 0 18px ${g.glow}, 0 4px 20px rgba(0,0,0,0.06)`;
                    (e.currentTarget as HTMLElement).style.transform = 'translateY(0)';
                  }}
                  className="rounded-2xl p-5 text-left cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold"
                      style={{ background: g.badge }}>B{branch.branchId}</div>
                    <span className="flex items-center gap-1 text-xs font-bold" style={{ color: g.badge }}>
                      <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: g.badge }} /> {t('Online')}
                    </span>
                  </div>
                  <p className="font-semibold text-slate-800 text-sm mb-0.5">{t(branch.branchName)}</p>
                  <p className="text-xs text-slate-400 mb-3">{t(branch.location)}</p>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold px-2 py-1 rounded-lg bg-white/70 text-slate-600">
                      {count} {count === 1 ? t('user') : t('users')}
                    </span>
                    <ChevronRight size={14} style={{ color: g.badge }} />
                  </div>
                </button>
                {/* Delete button ΓÇö visible on card hover, non-AUDITOR only */}
                {AuthService.getCurrentUser()?.role !== 'AUDITOR' && (
                  <button
                    onClick={e => { e.stopPropagation(); onDeleteBranch(branch); }}
                    title={t('Delete Branch')}
                    className="absolute top-2 right-2 opacity-0 group-hover/card:opacity-100 transition-all duration-200 w-7 h-7 rounded-lg bg-red-500 hover:bg-red-600 text-white flex items-center justify-center shadow-md shadow-red-500/30 hover:scale-110"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            );
          })}
          {AuthService.getCurrentUser()?.role !== 'AUDITOR' && (
            <button onClick={onAddBranch}
            style={{
              background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)',
              border: `1.5px dashed #cbd5e1`,
              boxShadow: `0 0 18px rgba(148, 163, 184, 0.2), 0 4px 20px rgba(0,0,0,0.04)`,
              transition: 'box-shadow 0.2s ease, transform 0.2s ease, border-color 0.2s ease, background 0.2s ease',
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLElement).style.boxShadow = `0 0 32px rgba(148, 163, 184, 0.4), 0 8px 32px rgba(0,0,0,0.08)`;
              (e.currentTarget as HTMLElement).style.transform = 'translateY(-5px)';
              (e.currentTarget as HTMLElement).style.borderColor = '#94a3b8';
              (e.currentTarget as HTMLElement).style.background = 'linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%)';
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLElement).style.boxShadow = `0 0 18px rgba(148, 163, 184, 0.2), 0 4px 20px rgba(0,0,0,0.04)`;
              (e.currentTarget as HTMLElement).style.transform = 'translateY(0)';
              (e.currentTarget as HTMLElement).style.borderColor = '#cbd5e1';
              (e.currentTarget as HTMLElement).style.background = 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)';
            }}
            className="rounded-2xl p-5 text-center cursor-pointer flex flex-col items-center justify-center group"
          >
            <div className="w-12 h-12 rounded-full bg-slate-200 text-slate-500 group-hover:bg-slate-300 group-hover:text-slate-700 flex items-center justify-center mb-3 transition-colors">
              <Plus size={24} />
            </div>
            <p className="font-semibold text-slate-600 group-hover:text-slate-800 transition-colors">{t('Add Branch')}</p>
          </button>
          )}
        </div>
      </div>

      {/* Society-Wide Users (Organization Admin, Loan Committee, Auditor) */}
      {resolvedTenantId && resolvedTenantId !== 0 && onRefreshUsers && (
        <SocietyUsersPanel
          tenantId={resolvedTenantId}
          tenantName={tenantName || user?.organizationName || 'Society'}
          users={allUsers}
          onRefresh={onRefreshUsers}
          title={t('Society Users (Head Office / All Branches)')}
        />
      )}

      {/* Activity Log */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
        <h3 className="font-semibold text-slate-800 mb-5 flex items-center gap-2"><Clock size={16} className="text-orange-500" /> {t('System Activity Log')}</h3>
        <div className="space-y-2">
          {activities.length === 0 ? (
            <div className="text-center py-4 text-slate-500 text-sm">No recent activities found</div>
          ) : activities.slice(0, 10).map((act, i) => {
            const time = new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            let typeLabel = 'INFO';
            let msg = `${act.type} `;
            if (act.type === 'DEPOSIT') { msg = `Deposit processed — Rs. ${act.amount}`; typeLabel = 'SUCCESS'; }
            if (act.type === 'WITHDRAWAL') { msg = `Withdrawal processed — Rs. ${act.amount}`; typeLabel = 'INFO'; }
            if (act.type === 'NEW_SAVINGS') { msg = `New savings account opened (${act.reference})`; typeLabel = 'SUCCESS'; }
            if (act.type === 'NEW_FD') { msg = `New fixed deposit opened (${act.reference})`; typeLabel = 'SUCCESS'; }
            if (act.type === 'PAWN_TICKET') { msg = `Pawn ticket issued (${act.reference})`; typeLabel = 'INFO'; }
            if (act.type === 'LOAN_APPROVAL') { msg = `Loan approved (${act.reference})`; typeLabel = 'SUCCESS'; }

            return (
              <div key={i} className="flex items-center gap-3 text-xs border-b border-slate-50 py-2 last:border-0">
                <span className="text-slate-400 w-16 shrink-0">{time}</span>
                <span className={`px-1.5 py-0.5 rounded text-xs font-bold shrink-0 ${typeLabel === 'SUCCESS' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>{typeLabel}</span>
                <span className="text-slate-600">{msg}</span>
              </div>
            );
          })}
        </div>
      </div>


    </div>
  );
}

// ── Branch Detail (Users + Settings inside a branch) ──────────────────────────
function BranchDetail({ branch, allUsers, onRefresh, onBack, innerTab, navigate }: {
  branch: BranchService.BranchDTO;
  allUsers: AuthService.UserDTO[];
  onRefresh: () => void;
  onBack: () => void;
  innerTab: string;
  navigate: any;
}) {
  const { t, language } = useLanguage();
  const [showForm, setShowForm] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [editingUser, setEditingUser] = useState<AuthService.UserDTO | null>(null);
  const [form, setForm] = useState({ username: '', fullName: '', password: '', role: 'BRANCH_MANAGER', email: '', mfaType: 'NONE' });
  const [qrModal, setQrModal] = useState<{show: boolean, username: string, secret: string}>({show: false, username: '', secret: ''});
  const [error, setError] = useState('');
  const [roles, setRoles] = useState<string[]>([]);
  const [config, setConfig] = useState({ name: branch.branchName, location: branch.location || '', status: branch.status });
  const [savingConfig, setSavingConfig] = useState(false);

  const availableBranchRoles = roles.filter(
    r => !['PLATFORM_ADMIN', 'FED_ADMIN', 'ORGANIZATION_ADMIN', 'AUDITOR', 'BANK_SERVICE_MANAGER', 'LOAN_COMMITTEE', 'TELLER', 'VALUER'].includes(r)
  );

  const handleSaveConfig = async () => {
    try {
      setSavingConfig(true);
      await BranchService.updateBranch(branch.branchId!, {
        branchName: config.name,
        location: config.location,
        status: config.status
      });
      onRefresh(); // Refresh branches to get updated info
      Swal.fire('Success', 'Configuration updated successfully', 'success');
    } catch (e) {
      console.error(e);
      Swal.fire('Error', 'Failed to update configuration', 'error');
    } finally {
      setSavingConfig(false);
    }
  };

  useEffect(() => {
    AuthService.getRoles()
      .then(data => setRoles(data.map(r => r.roleName)))
      .catch(() => setRoles(['AUDITOR','BRANCH_MANAGER','BANK_SERVICE_MANAGER','LOAN_COMMITTEE','FIELD_OFFICER','TELLER','VALUER','SENIOR_OFFICER']));
  }, []);

  const branchUsers = allUsers.filter(u => u.branchId === branch.branchId && u.role !== 'ORGANIZATION_ADMIN' && u.role !== 'AUDITOR');

  const resetUserForm = () => {
    setForm({
      username: '',
      fullName: '',
      password: '',
      role: availableBranchRoles[0] || 'BRANCH_MANAGER',
      email: '',
      mfaType: 'NONE',
    });
    setEditingUser(null);
    setShowPassword(false);
    setError('');
  };

  const startEdit = (u: AuthService.UserDTO) => {
    setError('');
    setEditingUser(u);
    setForm({ username: u.username, fullName: u.fullName, password: '', role: u.role, email: u.email || '', mfaType: u.mfaType || 'NONE' });
    setShowPassword(false);
    setShowForm(true);
  };

  const handleSubmit = async () => {
    if (!form.username || !form.fullName) return;
    try {
      setError('');
      let returnedUser: any;
      if (editingUser) {
        if (form.password) {
          const result = await Swal.fire({
            title: 'Change Password?',
            text: 'Are you sure you want to change the password for this user?',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#3085d6',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, change it!'
          });
          if (!result.isConfirmed) {
            return;
          }
        }
        returnedUser = await AuthService.updateUser(editingUser.userId!, {
          username: form.username,
          fullName: form.fullName,
          password: form.password || undefined,
          role: form.role,
          branchId: branch.branchId,
          status: editingUser.status,
          email: form.email,
          mfaType: form.mfaType
        });
      } else {
        if (!form.password) { setError('Password is required'); return; }
        returnedUser = await AuthService.createUser({
          username: form.username,
          fullName: form.fullName,
          password: form.password,
          role: form.role,
          branchId: branch.branchId,
          status: 'ACTIVE',
          email: form.email,
          mfaType: form.mfaType
        });
      }
      resetUserForm();
      setShowForm(false);
      onRefresh();
      
      if (returnedUser?.totpSecret) {
         setQrModal({ show: true, username: returnedUser.username, secret: returnedUser.totpSecret });
      } else {
         Swal.fire({ title: 'Success', text: editingUser ? 'User updated successfully!' : 'User created successfully!', icon: 'success' });
      }
    } catch (err: any) {
      let msg = 'Operation failed';
      if (err.response?.data) {
        if (typeof err.response.data === 'string') {
          msg = err.response.data;
        } else if (err.response.data.message) {
          msg = err.response.data.message;
        } else if (err.response.data.error) {
          msg = err.response.data.error;
        } else if (err.response.data.errors) {
          msg = err.response.data.errors.map((e: any) => e.defaultMessage || e.message).join(', ');
        }
      } else if (err.message) {
        msg = err.message;
      }
      setError(msg);
    }
  };

  const handleDelete = async (userId: string) => {
    const result = await Swal.fire({
      title: 'Are you sure?',
      text: "You won't be able to revert this!",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Yes, delete it!'
    });
    if (result.isConfirmed) {
      try {
        await AuthService.deleteUser(userId);
        Swal.fire('Deleted!', 'User deleted successfully!', 'success');
        onRefresh();
      } catch (err) {
        Swal.fire('Error', 'Failed to delete user', 'error');
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm">
        <button onClick={onBack} className="flex items-center gap-1 text-slate-500 hover:text-slate-800 font-medium transition">
          <ArrowLeft size={14} /> {t('Overview')}
        </button>
        <ChevronRight size={14} className="text-slate-300" />
        <span className="font-semibold text-slate-800">{t(branch.branchName)}</span>
      </div>

      {/* Branch Header */}
      <div className="coop-hero-banner rounded-2xl p-5 border shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl coop-gradient-primary flex items-center justify-center text-white font-bold text-xl shadow-sm">B{branch.branchId}</div>
          <div>
            <h2 className="text-xl font-bold text-slate-800">{t(branch.branchName)}</h2>
            <p className="text-sm text-slate-500">{t(branch.location)} · {branchUsers.length} {t('staff accounts')}</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-2 text-sm font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-4 py-2 rounded-xl">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" /> {t('Active')}
          </span>
        </div>
      </div>



      {/* ── Users Tab ── */}
      {innerTab === 'users' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={() => { resetUserForm(); setShowForm(true); }} className="flex items-center gap-2 coop-gradient-primary text-white px-4 py-2.5 rounded-xl font-semibold text-sm shadow-sm transition">
              <Plus size={16} /> {t('Add User')}
            </button>
          </div>

          {showForm && (
            <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl p-6 shadow-2xl border border-slate-100 max-w-lg w-full transform transition-all animate-in fade-in zoom-in-95 duration-200">
                <div className="flex justify-between items-center mb-6">
                  <h4 className="font-bold text-slate-800 text-lg flex items-center gap-2">
                    <Key className="text-slate-700" size={20} /> 
                    {editingUser ? t('Edit User Profile') : `${t('New User —')} ${t(branch.branchName)}`}
                  </h4>
                  <button onClick={() => { setShowForm(false); resetUserForm(); }} className="text-slate-400 hover:text-slate-600 p-1.5 hover:bg-slate-50 rounded-lg transition">
                    <X size={18} />
                  </button>
                </div>
                {error && <div className="text-red-600 text-xs mb-4 bg-red-50 border border-red-100 rounded-xl px-3 py-2.5 font-semibold flex items-center gap-2">⚠️ {error}</div>}
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">{t('Full Name')}</label>
                    <input type="text" autoComplete="off" value={form.fullName} onChange={e => setForm(p => ({ ...p, fullName: e.target.value }))}
                      placeholder="e.g. D.P. Perera" className="w-full border border-slate-200 rounded-xl px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-slate-800 transition" />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">{t('Username')}</label>
                    <input type="text" autoComplete="off" value={form.username} onChange={e => setForm(p => ({ ...p, username: e.target.value }))}
                      disabled={!!editingUser}
                      placeholder="e.g. teller_hkw" className="w-full border border-slate-200 rounded-xl px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-slate-800 transition disabled:bg-slate-50 disabled:text-slate-400" />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">
                      {editingUser ? t('New Password (leave blank to keep)') : t('Temporary Password')}
                    </label>
                    <div className="relative">
                      <input 
                        type={showPassword ? 'text' : 'password'} 
                        autoComplete="new-password"
                        value={form.password} 
                        onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
                        placeholder={editingUser ? t('Leave empty to keep existing') : t('Set password')} 
                        className="w-full border border-slate-200 rounded-xl pl-3.5 pr-10 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-slate-800 transition" 
                      />
                      <button 
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition"
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    {form.password.length > 0 && (
                      <div className="mt-3 bg-slate-50 border border-slate-100 rounded-xl p-3.5 animate-in fade-in slide-in-from-top-1">
                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2.5">Password Requirements</p>
                        <ul className="space-y-2">
                          {[
                            { label: 'At least 8 characters long', met: form.password.length >= 8 },
                            { label: 'Contains an uppercase letter', met: /[A-Z]/.test(form.password) },
                            { label: 'Contains a lowercase letter', met: /[a-z]/.test(form.password) },
                            { label: 'Contains a number', met: /[0-9]/.test(form.password) },
                            { label: 'Contains a special character (@$!%*?&)', met: /[@$!%*?&#]/.test(form.password) }
                          ].map((req, i) => (
                            <li key={i} className="flex items-center text-xs">
                              {req.met ? (
                                <CheckCircle size={14} className="text-emerald-500 mr-2 shrink-0" />
                              ) : (
                                <X size={14} className="text-slate-300 mr-2 shrink-0" />
                              )}
                              <span className={req.met ? 'text-slate-700 font-medium' : 'text-slate-500'}>{req.label}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">{t('Role')}</label>
                    <select value={form.role} onChange={e => setForm(p => ({ ...p, role: e.target.value }))}
                      className="w-full border border-slate-200 rounded-xl px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-slate-800 transition">
                      {roles.length === 0 ? (
                        <option disabled>Loading roles...</option>
                      ) : (
                        <>
                          {form.role && !availableBranchRoles.includes(form.role) && (
                            <option value={form.role}>{form.role.replace(/_/g, ' ')} (Current)</option>
                          )}
                          {availableBranchRoles.map(r => {
                            let label = r.replace(/_/g, ' ');
                            if (r === 'BRANCH_MANAGER') label = 'BRANCH MANAGER (ශාඛා කළමනාකරු)';
                            if (r === 'SENIOR_OFFICER') label = 'SENIOR OFFICER (ලිපිකරු)';
                            return <option key={r} value={r}>{label}</option>;
                          })}
                        </>
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">{t('Email Address')}</label>
                    <input type="email" autoComplete="new-password" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
                      placeholder="e.g. teller@hikkaduwa.lk" className="w-full border border-slate-200 rounded-xl px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-slate-800 transition" />
                  </div>

                  <div className="flex flex-col gap-3 pt-3">
                    <div className="flex items-center gap-3">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input 
                          type="checkbox" 
                          className="sr-only peer" 
                          checked={form.mfaType !== 'NONE'}
                          onChange={e => setForm(p => ({ ...p, mfaType: e.target.checked ? 'TOTP' : 'NONE' }))}
                        />
                        <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#880E4F]"></div>
                      </label>
                      <div>
                        <p className="text-sm font-bold text-slate-700">{t('Require Multi-Factor Authentication')}</p>
                        <p className="text-[10px] text-slate-500">{t('If disabled, the user can log in with just their password.')}</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-3 px-6 py-4 border-t border-slate-100 shrink-0 bg-white rounded-b-2xl">
                  <button onClick={() => { setShowForm(false); resetUserForm(); }} className="px-5 py-2.5 bg-slate-100 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-200 transition">{t('Cancel')}</button>
                  <button onClick={handleSubmit} className="px-5 py-2.5 coop-gradient-primary text-white rounded-xl text-sm font-semibold shadow-sm transition">
                    {editingUser ? t('Save Changes') : t('Create User')}
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="bg-white rounded-2xl shadow-sm border border-[#EBDCE5]/60 overflow-hidden">
            {branchUsers.length === 0 ? (
              <div className="text-center py-16 text-slate-400">
                <Users size={40} className="mx-auto mb-3 opacity-30" />
                <p className="font-medium">{t('No staff accounts yet.')}</p>
                <p className="text-sm mt-1">{t('Click "Add User" to create the first account for this branch.')}</p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-100">
                  <tr>{['Full Name', 'Username', 'Role', 'Status', 'Actions'].map(h => (
                    <th key={h} className="text-left px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">{t(h)}</th>
                  ))}</tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {branchUsers.map(u => (
                    <tr key={u.userId || u.username} className="hover:bg-[#FDF7FA]/60 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm shadow-sm ${ROLE_AVATARS[u.role] || 'bg-slate-200 text-slate-600'}`}>
                            {u.fullName.charAt(0).toUpperCase()}
                          </div>
                          <span className="font-semibold text-slate-800">{u.fullName}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-slate-500 font-mono text-xs">{u.username}</td>
                      <td className="px-6 py-4">
                        <span className={`px-3 py-1 rounded-full text-xs font-semibold tracking-wide uppercase ${ROLE_COLORS[u.role] || 'bg-slate-100 text-slate-600'}`}>
                          {t(u.role.replace(/_/g, ' ').replace(/\w\S*/g, (w) => (w.replace(/^\w/, (c) => c.toUpperCase()))))}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                          {t('Active')}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <button onClick={() => startEdit(u)} className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg shadow-sm transition">
                            <Edit size={12} className="text-slate-500" /> {t('Edit')}
                          </button>
                          <button onClick={() => handleDelete(u.userId!)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-rose-600 bg-rose-50/50 hover:bg-rose-50 border border-rose-100 rounded-lg transition">
                            <Trash2 size={12} /> {t('Delete')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* ── Branch Config Tab ── */}
      {innerTab === 'config' && (
        <div className="space-y-5 max-w-2xl">
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#EBDCE5]/60">
            <h3 className="font-semibold text-slate-800 mb-5 flex items-center gap-2"><Building size={16} className="text-[#880E4F]" /> {t('Branch Information')}</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">{t('Branch Name')}</label>
                <input value={config.name} onChange={e => setConfig({...config, name: e.target.value})} className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 focus:border-[#880E4F]" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">{t('Location')}</label>
                <input value={config.location} onChange={e => setConfig({...config, location: e.target.value})} className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 focus:border-[#880E4F]" />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#EBDCE5]/60">
            <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2"><Shield size={16} className="text-[#880E4F]" /> {t('Branch Status')}</h3>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-700">{t('Mark branch as Active / Inactive')}</p>
                <p className="text-xs text-slate-400 mt-0.5">{t('Inactive branches cannot process transactions.')}</p>
              </div>
              <select value={config.status} onChange={e => setConfig({...config, status: e.target.value})} className="border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30">
                <option value="ACTIVE">{t('Active')}</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end">
            <button onClick={handleSaveConfig} disabled={savingConfig} className="flex items-center gap-2 coop-gradient-primary text-white px-6 py-2.5 rounded-xl font-semibold text-sm shadow-sm transition">
              <Save size={16} /> {savingConfig ? t('Saving...') : t('Save Config')}
            </button>
          </div>
        </div>
      )}
      {/* QR Code Modal for Branch Detail View */}
      {qrModal.show && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl p-8 shadow-xl border border-[#EBDCE5] w-full max-w-sm text-center transform transition-all animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2">
                <Smartphone className="text-[#880E4F]" size={20} /> Two-Factor Auth
              </h3>
              <button onClick={() => setQrModal({show: false, username: '', secret: ''})} className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg">
                <X size={18} />
              </button>
            </div>
            <p className="text-slate-500 text-sm mb-4">Scan this QR Code using Google Authenticator for user <strong>{qrModal.username}</strong>.</p>
            <div className="flex justify-center p-4 bg-white border border-slate-100 rounded-xl mx-auto mb-4 shadow-sm">
              <QRCodeSVG value={`otpauth://totp/HMCS:${qrModal.username}?secret=${qrModal.secret}&issuer=HMCS`} size={200} />
            </div>
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 mb-6 text-left">
              <p className="text-[10px] uppercase font-bold text-slate-400 mb-1">Secret Key:</p>
              <p className="font-mono text-sm text-slate-800 select-all">{qrModal.secret}</p>
            </div>
            <button onClick={() => setQrModal({show: false, username: '', secret: ''})} className="w-full px-4 py-3 coop-gradient-primary text-white font-bold rounded-xl transition shadow-sm">
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}


import GlobalSettings from '../components/GlobalSettings';
import BranchDashboard from './BranchDashboard';
import AuditCommentModal from '../components/AuditCommentModal';
import AuditorCommentsView from '../components/AuditorCommentsView';

export default function SystemAdminDashboard() {
  const [showCommentModal, setShowCommentModal] = useState(false);
  const navigate  = useNavigate();
  const user      = AuthService.getCurrentUser();
  const isFedAdmin = user?.role === 'FED_ADMIN';
  const scopedFederationId: number | null = user?.federationId ?? null;
  const isPlatformAdmin = user?.tenantId === 0 && !isFedAdmin;
  const [activeFederation, setActiveFederation] = useState<AuthService.FederationDTO | null>(() => {
    try {
      const saved = sessionStorage.getItem('sa_activeFederation');
      return saved ? JSON.parse(saved) : null;
    } catch { return null; }
  });
  const [activeTenant, setActiveTenant] = useState<any | null>(() => {
    try {
      const saved = sessionStorage.getItem('sa_activeTenant');
      return saved ? JSON.parse(saved) : null;
    } catch { return null; }
  });
  const effectiveTenantId = isFedAdmin ? (activeTenant?.organizationId ?? null) : (user?.tenantId !== 0 ? user?.tenantId : null);

  const [mainTab, setMainTab] = useState<'overview' | 'rates' | 'account_types' | 'settings' | 'tenants' | 'auditor_comments' | 'audit_logs'>(() => {
      const saved = sessionStorage.getItem('sa_mainTab');
      if (saved) return saved as any;
      const u = AuthService.getCurrentUser();
      return (u && u.tenantId === 0 && u.role !== 'FED_ADMIN') ? 'tenants' : 'overview';
    }
  );
  const { t, language, setLanguage } = useLanguage();
  const [allUsers, setAllUsers] = useState<AuthService.UserDTO[]>([]);
  const [branches, setBranches] = useState<BranchService.BranchDTO[]>([]);
  const [showAddBranch, setShowAddBranch] = useState(false);
  const [addBranchForm, setAddBranchForm] = useState({ branchName: '', location: '', status: 'ACTIVE' });
  const [addingBranch, setAddingBranch] = useState(false);
  const [activities, setActivities] = useState<any[]>([]);
  const [pendingAuditorCommentsCount, setPendingAuditorCommentsCount] = useState(0);

  const handleCreateBranch = async () => {
    if(!addBranchForm.branchName) return;
    try {
      setAddingBranch(true);
      await BranchService.createBranch(addBranchForm);
      setShowAddBranch(false);
      setAddBranchForm({ branchName: '', location: '', status: 'ACTIVE' });
      Swal.fire('Success', 'Branch created successfully!', 'success');
      fetchBranches();
    } catch(e) {
      console.error(e);
      Swal.fire('Error', 'Failed to create branch', 'error');
    } finally {
      setAddingBranch(false);
    }
  };

  const handleDeleteBranch = async (branch: BranchService.BranchDTO) => {
    const result = await Swal.fire({
      title: t('Delete Branch?'),
      html: `<b>${branch.branchName}</b> ${t('α╖üα╖Åα╢¢α╖Åα╖Ç α╢Üα╖èΓÇìα╢╗α╖Æα╢║α╖Åα╖Çα╖Æα╢╗α╖äα╖Æα╢¡ (Inactive) α╢Üα╢╗α╢▒α╖Çα╖Åα╢»?')}<br/><small style="color:#94a3b8">${t('α╖üα╖Åα╢¢α╖Åα╖Çα╖Ü α╢£α╖Æα╢½α╖öα╢╕α╖è α╖âα╖ä α╢»α╢¡α╖èα╢¡ α╢åα╢╗α╢Üα╖èα╖éα╖Æα╢¡α╖Ç α╢┤α╖Çα╢¡α╖Æα╢▒α╖ö α╢çα╢¡.')}</small>`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#64748b',
      confirmButtonText: t('α╢öα╖Çα╖è, α╢╕α╢Üα╢▒α╖èα╢▒'),
      cancelButtonText: t('α╢àα╖Çα╢╜α╢éα╢£α╖ö α╢Üα╢╗α╢▒α╖èα╢▒'),
    });
    if (!result.isConfirmed) return;
    try {
      await BranchService.deleteBranch(branch.branchId!);
      Swal.fire({
        title: t('α╖âα╖Åα╢╗α╖èα╢«α╢Üα╢║α╖Æ!'),
        text: `${branch.branchName} ${t('α╖üα╖Åα╢¢α╖Åα╖Ç Inactive α╢Üα╢╗α╢▒ α╢╜α╢»α╖ô.')}`,
        icon: 'success',
        timer: 2000,
        showConfirmButton: false,
      });
      fetchBranches();
    } catch (e) {
      console.error(e);
      Swal.fire('α╢»α╖¥α╖éα╢║', 'α╖üα╖Åα╢¢α╖Åα╖Ç α╢╕α╢Üα╖Å α╢»α╖Éα╢╕α╖ôα╢╕α╢º α╢▒α╖£α╖äα╖Éα╢Üα╖Æ α╖Çα╖Æα╢║.', 'error');
    }
  };

  const fetchBranches = async () => {
    try {
      const data = await BranchService.getBranches();
      const mapped = data.map(b => ({
        ...b,
        id: b.branchId!,
        name: b.branchName
      }));
      setBranches(mapped);
    } catch (e) {
      console.error('Failed to fetch branches', e);
    }
  };

  useEffect(() => {
    let intervalId: any;
    if (user && effectiveTenantId && effectiveTenantId !== 0) {
      fetchBranches();
      AccountService.getBranchActivities().then(setActivities).catch(console.error);
      
      const fetchAudits = () => {
        import('../services/audit.service').then(m => {
          m.default.getComments().then(comments => {
            setPendingAuditorCommentsCount(comments.filter((c: any) => c.status !== 'RESOLVED').length);
          }).catch(() => {});
        });
      };
      
      fetchAudits(); // Initial fetch
      intervalId = setInterval(fetchAudits, 30000); // Poll every 30 seconds
    } else {
      setBranches([]);
      setActivities([]);
      setPendingAuditorCommentsCount(0);
    }
    
    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [effectiveTenantId]);
  const [activeBranch, setActiveBranch] = useState<BranchService.BranchDTO | null>(() => {
    const saved = sessionStorage.getItem('sa_activeBranch');
    if (saved) {
      const parsed = JSON.parse(saved);
      localStorage.setItem('overrideBranchId', parsed.id.toString());
      return parsed;
    }
    return null;
  });
  const [activeTab, setActiveTab] = useState(() => sessionStorage.getItem('sa_activeTab') || 'overview');

  useEffect(() => { sessionStorage.setItem('sa_mainTab', mainTab); }, [mainTab]);
  useEffect(() => { sessionStorage.setItem('sa_activeTab', activeTab); }, [activeTab]);

  const handleSelectBranch = (branch: BranchService.BranchDTO) => {
    sessionStorage.setItem('sa_activeBranch', JSON.stringify(branch));
    localStorage.setItem('overrideBranchId', branch.branchId.toString());
    setActiveBranch(branch);
    setActiveTab('overview');
  };

  const handleClearBranch = () => {
    sessionStorage.removeItem('sa_activeBranch');
    localStorage.removeItem('overrideBranchId');
    setActiveBranch(null);
  };

  const handleSelectFederation = (fed: AuthService.FederationDTO) => {
    sessionStorage.setItem('sa_activeFederation', JSON.stringify(fed));
    setActiveFederation(fed);
  };

  const handleClearFederation = () => {
    sessionStorage.removeItem('sa_activeFederation');
    sessionStorage.removeItem('sa_activeTenant');
    sessionStorage.removeItem('sa_activeBranch');
    localStorage.removeItem('overrideBranchId');
    invalidateCache();
    setActiveFederation(null);
    setActiveTenant(null);
    setActiveBranch(null);
    setBranches([]);
    setAllUsers([]);
    setActivities([]);
    setPendingAuditorCommentsCount(0);
    setMainTab('overview');
  };

  const handleSelectTenant = (org: any) => {
    sessionStorage.setItem('sa_activeTenant', JSON.stringify(org));
    sessionStorage.removeItem('sa_activeBranch');
    localStorage.removeItem('overrideBranchId');
    invalidateCache();
    setActiveBranch(null);
    setActiveTenant(org);
    setMainTab('overview');
  };

  const handleClearTenant = () => {
    sessionStorage.removeItem('sa_activeTenant');
    sessionStorage.removeItem('sa_activeBranch');
    localStorage.removeItem('overrideBranchId');
    invalidateCache();
    setActiveBranch(null);
    setActiveTenant(null);
    setBranches([]);
    setAllUsers([]);
    setActivities([]);
    setPendingAuditorCommentsCount(0);
    setMainTab('overview');
  };

  const fetchUsers = async () => {
    try {
      const data = await AuthService.getUsers();
      setAllUsers(data);
    } catch (err) {
      console.error("Failed to fetch users:", err);
    }
  };

  useEffect(() => {
    if (!user) {
      navigate('/login');
    } else {
      if (isPlatformAdmin) {
        // SaaS Platform Admin should not be trapped in a society's branch view
        sessionStorage.removeItem('sa_activeBranch');
        localStorage.removeItem('overrideBranchId');
        setActiveBranch(null);
        setMainTab('tenants');
      } else if (effectiveTenantId) {
        fetchUsers();
      } else {
        setAllUsers([]);
      }
    }
  }, [isPlatformAdmin, effectiveTenantId]);

  if (!user) { navigate('/login'); return null; }

  return (
    <div className="min-h-screen bg-[#F8F7FA] flex">
      {/* Sidebar */}
      <aside className="w-64 coop-gradient-sidebar flex flex-col fixed h-full z-10 border-r border-[#5A0734] text-white shadow-xl">
        <div className="h-20 flex items-center px-6 border-b border-white/10">
          <img src={logo} alt="HMCS" className="w-9 h-9 rounded-full object-cover mr-3 shadow-sm bg-white p-0.5 border border-white/25" />
          <div className="min-w-0">
            <p className="font-bold text-white text-sm tracking-wide truncate">
              {activeTenant
                ? activeTenant.name
                : (isPlatformAdmin
                  ? t('HMCS SaaS Platform')
                  : (isFedAdmin
                    ? (activeFederation?.name || user?.federationName || t('Federation Admin'))
                    : (user?.organizationName || t('HMCS Bank'))))}
            </p>
            <p className="text-white/70 text-[10px] uppercase tracking-widest mt-0.5 truncate">
              {isPlatformAdmin
                ? t('Global Administration')
                : (isFedAdmin && !activeTenant
                  ? ((activeFederation || scopedFederationId) ? t('All Cooperative Societies') : t('All Cooperative Federations'))
                  : t('System Administration'))}
            </p>
          </div>
        </div>

        <nav className="flex-1 flex flex-col px-3 py-3 space-y-1 overflow-hidden">
          {/* Main System Tabs */}
          {!activeBranch && (
            <div className="space-y-1.5">
              {isPlatformAdmin ? (
                // Platform Admin Tabs (Tenant 0)
                <>
                  <button onClick={() => { handleClearBranch(); setMainTab('tenants'); }}
                    className={`flex items-center w-full px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${mainTab === 'tenants' ? 'bg-white text-[#780B46] shadow-sm font-semibold' : 'text-white/85 hover:bg-white/10 hover:text-white'}`}>
                    <Building size={18} className={`mr-3 ${mainTab === 'tenants' ? 'text-[#880E4F]' : 'text-white/75'}`} />{t('Organizations (SaaS)')}
                  </button>
                  <a href="http://localhost:3000" target="_blank" rel="noopener noreferrer"
                    className="flex items-center w-full px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all text-white/85 hover:bg-white/10 hover:text-white">
                    <ExternalLink size={18} className="mr-3 text-amber-300" />
                    <span className="text-amber-200 font-semibold">{t('Grafana Dashboard')}</span>
                  </a>
                </>
              ) : (isFedAdmin && !activeTenant) ? (
                // Federation Admin Top-Level Tabs (Level 1: Federations -> Level 2: Societies)
                <>
                  {(!activeFederation && !scopedFederationId) ? (
                    <button onClick={() => { handleClearBranch(); setMainTab('overview'); }}
                      className="flex items-center w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all bg-white text-[#780B46] shadow-sm">
                      <Layers size={18} className="mr-3 text-[#880E4F]" />{t('Federations')}
                    </button>
                  ) : (
                    <>
                      <button onClick={() => { handleClearBranch(); setMainTab('overview'); }}
                        className={`flex items-center w-full px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${mainTab !== 'audit_logs' ? 'bg-white text-[#780B46] shadow-sm font-semibold' : 'text-white/85 hover:bg-white/10 hover:text-white'}`}>
                        <Building size={18} className={`mr-3 ${mainTab !== 'audit_logs' ? 'text-[#880E4F]' : 'text-white/75'}`} />{t('Societies')}
                      </button>
                      <button onClick={() => { handleClearBranch(); setMainTab('audit_logs'); }}
                        className={`flex items-center w-full px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${mainTab === 'audit_logs' ? 'bg-white text-[#780B46] shadow-sm font-semibold' : 'text-white/85 hover:bg-white/10 hover:text-white'}`}>
                        <Shield size={18} className={`mr-3 ${mainTab === 'audit_logs' ? 'text-[#880E4F]' : 'text-white/75'}`} />{t('Security Logs')}
                      </button>
                      {!scopedFederationId && (
                        <div className="pt-3 mt-3 border-t border-white/15">
                          <button onClick={handleClearFederation}
                            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-[13px] font-semibold transition shadow-sm border border-white/20 group">
                            <ArrowLeft size={15} className="group-hover:-translate-x-1 transition-transform" /> {t('Back to Federations')}
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </>
              ) : (
                // Society Admin Tabs (e.g. Tenant 1, or FED_ADMIN drilled into a Society)
                <>
                  <button onClick={() => { setActiveBranch(null); setMainTab('overview'); }}
                    className={`flex items-center w-full px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${mainTab === 'overview' && !activeBranch ? 'bg-white text-[#780B46] shadow-sm font-semibold' : 'text-white/85 hover:bg-white/10 hover:text-white'}`}>
                    <LayoutDashboard size={18} className={`mr-3 ${mainTab === 'overview' && !activeBranch ? 'text-[#880E4F]' : 'text-white/75'}`} />{t('Overview')}
                  </button>
                  <button onClick={() => { handleClearBranch(); setMainTab('rates'); }}
                    className={`flex items-center w-full px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${mainTab === 'rates' ? 'bg-white text-[#780B46] shadow-sm font-semibold' : 'text-white/85 hover:bg-white/10 hover:text-white'}`}>
                    <Percent size={18} className={`mr-3 ${mainTab === 'rates' ? 'text-[#880E4F]' : 'text-white/75'}`} />{t('Interest Rates')}
                  </button>
                  <button onClick={() => { handleClearBranch(); setMainTab('account_types'); }}
                    className={`flex items-center w-full px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${mainTab === 'account_types' ? 'bg-white text-[#780B46] shadow-sm font-semibold' : 'text-white/85 hover:bg-white/10 hover:text-white'}`}>
                    <PiggyBank size={18} className={`mr-3 ${mainTab === 'account_types' ? 'text-[#880E4F]' : 'text-white/75'}`} />{t('Account Types')}
                  </button>
                  <button onClick={() => { handleClearBranch(); setMainTab('settings'); }}
                    className={`flex items-center w-full px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${mainTab === 'settings' ? 'bg-white text-[#780B46] shadow-sm font-semibold' : 'text-white/85 hover:bg-white/10 hover:text-white'}`}>
                    <Settings size={18} className={`mr-3 ${mainTab === 'settings' ? 'text-[#880E4F]' : 'text-white/75'}`} />{t('Settings')}
                  </button>
                  <button onClick={() => { handleClearBranch(); setMainTab('auditor_comments'); }}
                    className={`flex items-center w-full px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${mainTab === 'auditor_comments' ? 'bg-white text-[#780B46] shadow-sm font-semibold' : 'text-white/85 hover:bg-white/10 hover:text-white'}`}>
                    <MessageSquare size={18} className={`mr-3 ${mainTab === 'auditor_comments' ? 'text-[#880E4F]' : 'text-white/75'}`} />{t('Auditor Comments')}
                    {pendingAuditorCommentsCount > 0 && (
                      <span className="ml-auto bg-rose-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm">
                        {pendingAuditorCommentsCount}
                      </span>
                    )}
                  </button>
                  {isFedAdmin && activeTenant && (
                    <div className="pt-3 mt-3 border-t border-white/15">
                      <button onClick={handleClearTenant}
                        className="w-full flex items-center justify-center gap-2 px-3 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-[13px] font-semibold transition shadow-sm border border-white/20 group">
                        <ArrowLeft size={15} className="group-hover:-translate-x-1 transition-transform" /> {t('Back to Societies')}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
          
          {activeBranch && (
            <div className="mt-1 mb-1 flex flex-col flex-1 h-full overflow-hidden">
              <div className="px-3 mb-2 flex items-center gap-2 bg-white/10 py-2 rounded-xl border border-white/15 shrink-0">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)] animate-pulse shrink-0"></div>
                <p className="text-[11px] font-bold text-white uppercase tracking-wider line-clamp-1">{t(activeBranch.branchName)}</p>
              </div>
              <div className="flex flex-col flex-1 px-1 gap-1 overflow-y-auto pb-2">
                {[
                  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
                  { key: 'members', label: 'Members', icon: Users },
                  { key: 'savings', label: 'Savings', icon: PiggyBank },
                  { key: 'fds', label: 'Fixed Deposits', icon: Lock },
                  { key: 'loans', label: 'Loans', icon: Briefcase },
                  { key: 'pawning', label: 'Pawning', icon: Scale },
                  { key: 'insurance', label: 'Insurance Report', icon: Shield },
                  { isSection: true, label: 'Daily Operations' },
                  { key: 'handovers', label: 'ක්ෂේත්‍ර නිලධාරී මුදල් භාරගැනීම්', icon: Briefcase },
                  { key: 'summary-ledger', label: 'Summary Ledger', icon: ClipboardList },
                  { key: 'vault-cash', label: 'Cash Balances', icon: Banknote },
                  { key: 'activity_logs', label: 'Activity Logs', icon: Activity },
                  { key: 'audit_logs', label: 'Audit Logs', icon: Shield },
                  { key: 'staff', label: 'Branch Staff', icon: Users },
                  { key: 'config', label: 'Branch Config', icon: Settings }
                ].map(item => (
                  item.isSection ? (
                    <p key={item.label} className="text-[10px] font-bold text-white/55 uppercase tracking-wider mt-2 mb-0.5 px-3 shrink-0">
                      {t(item.label)}
                    </p>
                  ) : (
                  <button key={item.key} onClick={() => setActiveTab(item.key!)}
                    className={`w-full flex items-center px-3 py-2 rounded-xl text-[13px] font-semibold transition-all border shrink-0 ${
                      activeTab === item.key 
                        ? 'bg-white border-white text-[#780B46] shadow-sm' 
                        : 'bg-white/5 border-white/10 text-white/85 hover:text-white hover:bg-white/15 hover:border-white/25'
                    }`}>
                    <item.icon size={16} className={`mr-2.5 shrink-0 ${activeTab === item.key ? 'text-[#880E4F]' : 'text-white/75'}`} />
                    <span className="flex-1 text-left tracking-wide whitespace-normal break-words leading-tight">{t(item.label)}</span>
                  </button>
                  )
                ))}
              </div>
              <div className="px-2 mt-3 pt-3 border-t border-white/15 shrink-0">
                <button onClick={() => { handleClearBranch(); setMainTab('overview'); }}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-[14px] font-semibold transition shadow-sm border border-white/20 group">
                  <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform" /> {t('Back')}
                </button>
              </div>
            </div>
          )}
        </nav>

        <div className="p-4 border-t border-white/10">
          <div className="bg-white/10 rounded-xl p-3 flex items-center justify-between group border border-white/15">
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="w-9 h-9 shrink-0 rounded-full bg-white text-[#880E4F] flex items-center justify-center font-bold shadow-sm">
                {user.username?.charAt(0).toUpperCase()}
              </div>
              <div className="truncate">
                <p className="text-white text-sm font-semibold truncate leading-tight">{user.username}</p>
                <p className="text-white/70 text-[10px] uppercase tracking-wider truncate mt-0.5">
                  {user?.role === 'AUDITOR' ? t('Internal Auditor') : (user?.role === 'FED_ADMIN' ? t('Federation Admin') : (user?.tenantId === 0 ? t('SaaS Platform Admin') : t('Society Admin')))}
                </p>
              </div>
            </div>
            <button onClick={() => { AuthService.logout(); navigate('/login'); }}
              className="text-white/80 hover:text-white p-2 rounded-lg hover:bg-white/15 transition" title={t('Sign Out')}>
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className={`flex-1 md:ml-64 flex flex-col ${mainTab === 'auditor_comments' ? 'h-screen' : 'min-h-screen'}`}>
        <header className="h-16 shrink-0 coop-header-bar border-b flex items-center justify-between px-8 sticky top-0 z-10 shadow-sm">
          <div>
            <h1 className="text-lg font-bold text-slate-800">
              {activeBranch
                ? t(activeBranch.branchName)
                : (isPlatformAdmin
                  ? t('SaaS Administration Panel')
                  : (isFedAdmin && !activeTenant
                    ? (activeFederation?.name || user?.federationName || t('Federation Administration Panel'))
                    : `${activeTenant?.name || user?.organizationName || t('HMCS Bank')} - ${t('System Administration Panel')}`))}
            </h1>
            <p className="text-xs text-slate-500">
              {isPlatformAdmin
                ? t('Managing All Organizations')
                : (isFedAdmin && !activeTenant
                  ? ((activeFederation || scopedFederationId) ? t('Select a Society to Manage') : t('Select a Federation to Manage'))
                  : `${activeTenant?.name || user?.organizationName || t('HMCS Bank')} · ${t('All')} ${branches.length} ${t('Branches')}`)}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center bg-white/85 border border-[#EBDCE5] rounded-lg p-1 shadow-sm">
              <button onClick={() => setLanguage('en')} className={`px-2.5 py-1 text-xs font-bold rounded-md transition ${language === 'en' ? 'text-[#880E4F] bg-[#FCE7F3]/75 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>EN</button>
              <div className="w-px h-3.5 bg-slate-300 mx-0.5"></div>
              <button onClick={() => setLanguage('si')} className={`px-2.5 py-1 text-xs font-bold rounded-md transition ${language === 'si' ? 'text-[#880E4F] bg-[#FCE7F3]/75 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>{t(`සිංහල`)}</button>
              <div className="w-px h-3.5 bg-slate-300 mx-0.5"></div>
              <button onClick={() => setLanguage('ta')} className={`px-2.5 py-1 text-xs font-bold rounded-md transition ${language === 'ta' ? 'text-[#880E4F] bg-[#FCE7F3]/75 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>தமிழ்</button>
            </div>
            {user?.role !== 'AUDITOR' && !isPlatformAdmin && (!isFedAdmin || activeTenant) && (
              <span className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1.5 rounded-full font-semibold flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" /> {`${branches.filter(b => b.status === 'ACTIVE').length} / ${branches.length} ${t('Branches')} ${t('Online')}`}
              </span>
            )}
            {user?.role === 'AUDITOR' && (
              <button
                onClick={() => setShowCommentModal(true)}
                className="text-sm coop-gradient-primary text-white px-5 py-2 rounded-full font-bold flex items-center gap-2 transition-all shadow-md hover:-translate-y-0.5 border border-white/20"
                title={t('Add Audit Comment')}
              >
                <MessageSquare size={16} className="animate-pulse" /> {t('විගණක අදහස් එක් කරන්න')}
              </button>
            )}
            <button
              onClick={() => { AuthService.logout(); navigate('/login'); }}
              className="p-2 text-slate-500 hover:text-[#880E4F] rounded-lg hover:bg-[#FDF2F8] transition-colors flex items-center justify-center gap-1.5"
              title={t('Sign Out')}
            >
              <LogOut size={18} />
            </button>
          </div>
        </header>

        <div className="flex-1 flex flex-col min-h-0 px-8 pt-8 pb-6">
          {(isFedAdmin && !activeTenant) ? (
            mainTab === 'audit_logs' && (activeFederation || scopedFederationId) ? (
              <SystemSecurityLogsView
                key={`fed-logs-${activeFederation?.federationId ?? scopedFederationId}`}
                federationId={activeFederation?.federationId ?? scopedFederationId}
                federationName={activeFederation?.name || user?.federationName}
              />
            ) : (
              <FederationOverviewTab
                activeFederation={activeFederation}
                scopedFederationId={scopedFederationId}
                onSelectFederation={handleSelectFederation}
                onClearFederation={handleClearFederation}
                onSelectTenant={handleSelectTenant}
              />
            )
          ) : (
            <>
              {mainTab === 'tenants' && <TenantsTab />}
              {mainTab === 'rates' && <GlobalSettings key={`rates-${effectiveTenantId || '0'}`} currentTab='rates' />}
              {mainTab === 'account_types' && <GlobalSettings key={`types-${effectiveTenantId || '0'}`} currentTab='account_types' />}
              {mainTab === 'settings' && <GlobalSettings key={`settings-${effectiveTenantId || '0'}`} currentTab='settings' />}
              {mainTab === 'auditor_comments' && <AuditorCommentsView key={`audits-${effectiveTenantId || '0'}`} />}
              {mainTab === 'audit_logs' && <div className="p-8"><SystemSecurityLogsView key={`seclogs-${effectiveTenantId || '0'}`} /></div>}
              {mainTab === 'overview' && (
                activeBranch ? (
                  (activeTab === 'staff' || activeTab === 'config') ? (
                    <BranchDetail branch={activeBranch} allUsers={allUsers} onRefresh={fetchUsers} onBack={() => handleClearBranch()} innerTab={activeTab === 'staff' ? 'users' : 'config'} navigate={navigate} />
                  ) : (
                    <div className="bg-white rounded-2xl shadow-sm border border-[#EBDCE5]/70 flex-1 flex flex-col">
                      <div className="flex-1 flex flex-col">
                        <BranchDashboard key={`${effectiveTenantId || '0'}-${activeBranch.branchId}`} overrideActiveTab={activeTab} hideSidebar={true} overrideRole="SENIOR_OFFICER" readOnly={true} />
                      </div>
                    </div>
                  )
                ) : (
                  <OverviewTab allUsers={allUsers} onSelectBranch={handleSelectBranch} branches={branches} onAddBranch={() => setShowAddBranch(true)} onDeleteBranch={handleDeleteBranch} activities={activities} user={user} effectiveTenantId={effectiveTenantId} tenantName={activeTenant?.name || user?.organizationName} onRefreshUsers={fetchUsers} />
                )
              )}
            </>
          )}
        </div>
      {showAddBranch && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden border border-[#EBDCE5]">
            <div className="px-6 py-5 border-b border-[#EBDCE5] flex items-center justify-between coop-header-bar">
              <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-[#FDF2F8] text-[#880E4F] flex items-center justify-center border border-[#EBDCE5]">
                  <Building size={16} />
                </div>
                {t('Add New Branch')}
              </h3>
              <button onClick={() => setShowAddBranch(false)} className="text-slate-400 hover:text-[#880E4F] hover:bg-[#FDF2F8] p-2 rounded-full transition-colors">
                <X size={20} />
              </button>
            </div>
            <div className="p-6 space-y-5">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">{t('Branch Name')}</label>
                <input type="text" value={addBranchForm.branchName} onChange={e => setAddBranchForm({ ...addBranchForm, branchName: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/20 focus:border-[#880E4F] transition-all placeholder:text-slate-400" placeholder={t('e.g. Colombo Main Branch')} autoFocus />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">{t('Location')}</label>
                <input type="text" value={addBranchForm.location} onChange={e => setAddBranchForm({ ...addBranchForm, location: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/20 focus:border-[#880E4F] transition-all placeholder:text-slate-400" placeholder={t('e.g. Colombo 03')} />
              </div>
            </div>
            <div className="px-6 py-5 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
              <button onClick={() => setShowAddBranch(false)} className="px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-200/50 transition-colors">
                {t('Cancel')}
              </button>
              <button onClick={handleCreateBranch} disabled={!addBranchForm.branchName || addingBranch}
                className="px-6 py-2.5 coop-gradient-primary disabled:opacity-50 text-white text-sm font-bold rounded-xl shadow-sm hover:shadow transition-all flex items-center gap-2">
                {addingBranch ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Plus size={16} />}
                {t('Create Branch')}
              </button>
            </div>
          </div>
        </div>
      )}
      
      {showCommentModal && (
        <AuditCommentModal 
          branchName={activeBranch?.branchName}
          branchId={activeBranch?.branchId}
          onClose={() => setShowCommentModal(false)}
          onSuccess={() => {
            setShowCommentModal(false);
          }}
        />
      )}
      </main>
    </div>
  );
}
