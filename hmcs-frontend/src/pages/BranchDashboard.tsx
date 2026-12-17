import React, { useState, useEffect, useRef, useMemo } from 'react';
import { invalidateCache } from '../utils/requestCache';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import {
  LogOut, LayoutDashboard, Users, CreditCard, FileText,
  Gem, ClipboardList, TrendingUp, AlertTriangle, CheckCircle,
  Clock, DollarSign, UserPlus, Scale, Banknote, ArrowDownLeft,
  ArrowUpRight, Shield, Bell, ChevronRight, ChevronDown, Calculator, Award, X, Search, PiggyBank, Lock, MapPin, FileImage, Eye, BookOpen, Percent, Activity, Trash2, Loader2, User, Printer, XCircle, Power, Briefcase, Plus, Calendar, AlertCircle, List, Edit3, Save, MessageSquare, Building, Home, Upload
} from 'lucide-react';
import GlobalSettings from '../components/GlobalSettings';
import * as AuthService from '../services/auth.service';
import * as AccountService from '../services/account.service';
import * as LoanService from '../services/loan.service';
import * as PawningService from '../services/pawning.service';
import * as LedgerService from '../services/ledger.service';
import * as BranchService from '../services/branch.service';
import PawningApprovalsView from '../components/PawningApprovalsView';
import AuditorCommentsView from '../components/AuditorCommentsView';
import { printAccountStatement, printLoanAgreement, printDisbursementReceipt, printPawnTicket } from '../utils/print';
import logo from '../assets/logo.jpg';
import { useLanguage } from '../context/LanguageContext';
import { FdViewModal } from '../components/FdViewModal';
import AuditLogsView from '../components/AuditLogsView';
import SystemSecurityLogsView from '../components/SystemSecurityLogsView';
import FdMonitorModal from '../components/FdMonitorModal';
import OpenAccountForm from '../components/OpenAccountForm';
import OpenFixedDepositForm from '../components/OpenFixedDepositForm';
import RenewFixedDepositModal from '../components/RenewFixedDepositModal';
import ViewAccountModal from '../components/ViewAccountModal';
import LoanApplicationModal from '../components/LoanApplicationModal';
import LoanDetailModal from '../components/LoanDetailModal';
import FieldOfficerEvalDetailsModal from '../components/FieldOfficerEvalDetailsModal';
import GlobalLoanSearchModal from '../components/GlobalLoanSearchModal';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import InsuranceReport from '../components/InsuranceReport';
import BranchOverviewView from '../components/BranchOverviewView';

import TransactionModal, { type TransactionAction } from '../components/TransactionModal';
import PawningModule from '../components/PawningModule';
import ConfirmDialog from '../components/ConfirmDialog';

export const formatDescriptionBilingual = (desc?: string) => {
  if (!desc) return '-';
  let formatted = desc.split(/—|\|/)[0].trim();
  if (formatted.includes('Loan Repayment (Cash In)')) {
    return 'ණය වාරිකය අයකර ගැනීම (Loan Repayment - Cash In)';
  } else if (formatted.includes('Loan Repayment')) {
    return 'ණය වාරිකය අයකර ගැනීම (Loan Repayment)';
  }
  if (formatted.includes('Loan Principal Deduction')) {
    return 'ණය මූලික මුදල් අඩුකිරීම (Loan Principal Deduction)';
  }
  if (formatted.includes('Loan Interest Income')) {
    return 'ණය පොලී ආදායම (Loan Interest Income)';
  }
  if (formatted.includes('Loan Disbursement')) {
    return 'ණය මුදല නිකුත් කිරීම (Loan Disbursement)';
  }
  if (formatted.includes('Cash Deposit')) {
    return 'මුදල් තැන්පතුවක් (Cash Deposit)';
  }
  if (formatted.includes('Cash Withdrawal')) {
    return 'මුදල් ආපසු ගැනීමක් (Cash Withdrawal)';
  }
  if (formatted.includes('Savings Deposit')) {
    return 'ඉතිරිකිරීම් තැන්පතුවක් (Savings Deposit)';
  }
  if (formatted.includes('Savings Withdrawal')) {
    return 'ඉතිරිකිරීම් ආපසු ගැනීමක් (Savings Withdrawal)';
  }
  if (formatted.includes('Pawning Advance')) {
    return 'උකස් අත්තිකාරම් නිකුතුවක් (Pawning Advance)';
  }
  if (formatted.includes('Pawning Repayment') || formatted.includes('Pawning Installment')) {
    return 'උකස් වාරිකය අයකර ගැනීම (Pawning Repayment)';
  }
  if (formatted.includes('Pawning Redemption')) {
    return 'උකස් බේරා ගැනීමක් (Pawning Redemption)';
  }
  if (formatted.includes('Fixed Deposit Open')) {
    return 'නව ස්ථාවර තැන්පතුවක් (Fixed Deposit Open)';
  }
  if (formatted.includes('Field Cash Handover')) {
    return 'ක්ෂේත්‍ර මුදල් භාරදීමක් (Field Cash Handover)';
  }
  return formatted;
};

export const extractAccountRef = (refVal?: string, desc?: string) => {
  const description = desc || '';
  const labelMatch = description.match(/(?:Ticket|Acc|Account|FD|Loan|Ref):\s*([A-Za-z0-9._-]+)/i);
  if (labelMatch) return labelMatch[1];

  const codeMatch = description.match(/\b(PW\d+|ACC-?[A-Za-z0-9-]+|LN-?[A-Za-z0-9-]+|FD-?[A-Za-z0-9-]+|RCPT-?[A-Za-z0-9-]+)\b/i);
  if (codeMatch) return codeMatch[1];

  const ref = refVal || '-';
  if (/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}/.test(ref) || ref.length > 25) {
    const anyMatch = description.match(/([A-Z]{2,4}-[A-Z0-9-]+)/);
    return anyMatch ? anyMatch[1] : ref.slice(0, 8) + '...';
  }
  return ref;
};

export const getBranchName = (branchId: number) => {
  const { t } = useLanguage();
  const branchMap: Record<number, string> = {
    1: 'Hikkaduwa Branch',
    2: 'Dodanduwa Branch',
    3: 'Rathgama Branch',
    4: 'Seenigama Branch',
    5: 'Thiranagama Branch',
    6: 'Peraliya Branch',
    7: 'Kalupe Branch',
    8: 'Gonapinuwala Branch',
    9: 'Baddegama Main Branch',
    10: 'සන්දරවල ශාඛාව',
    11: 'Galle Main Branch',
    12: 'දොඩංගොඩ ශාඛාව',
    13: 'Balapitiya Branch',
  };
  return branchMap[branchId] || `Branch ${branchId}`;
};

const ROLE_CONFIG: Record<string, { label: string; color: string; bg: string; gradient: string }> = {
  BRANCH_MANAGER:       { label: 'Branch Manager',       color: 'text-[#880E4F]',  bg: 'bg-[#880E4F]',  gradient: 'from-[#780B46] via-[#66093B] to-[#4A062B]' },
  BANK_SERVICE_MANAGER: { label: 'Bank Service Manager', color: 'text-[#6C1D78]',  bg: 'bg-[#6C1D78]',  gradient: 'from-[#780B46] via-[#66093B] to-[#4A062B]' },
  LOAN_COMMITTEE:       { label: 'Loan Committee',       color: 'text-[#880E4F]',  bg: 'bg-[#880E4F]',  gradient: 'from-[#780B46] via-[#66093B] to-[#4A062B]' },
  SENIOR_OFFICER:       { label: 'Senior Officer',       color: 'text-[#343194]',  bg: 'bg-[#343194]',  gradient: 'from-[#780B46] via-[#66093B] to-[#4A062B]' },
  FIELD_OFFICER:        { label: 'Field Officer',        color: 'text-[#66093B]',  bg: 'bg-[#66093B]',  gradient: 'from-[#780B46] via-[#66093B] to-[#4A062B]' },
  TELLER:               { label: 'Teller',               color: 'text-[#930C53]',  bg: 'bg-[#930C53]',  gradient: 'from-[#780B46] via-[#66093B] to-[#4A062B]' },
  VALUER:               { label: 'Valuer',               color: 'text-[#343194]',  bg: 'bg-[#343194]',  gradient: 'from-[#780B46] via-[#66093B] to-[#4A062B]' },
};

const BRANCH_THEMES: Record<number, { bg: string; gradient: string; color: string; logoBg: string }> = {
  1: { color: 'text-[#880E4F]', bg: 'bg-[#880E4F]', gradient: 'from-[#780B46] via-[#66093B] to-[#4A062B]', logoBg: 'bg-[#66093B]' },
  2: { color: 'text-[#880E4F]', bg: 'bg-[#880E4F]', gradient: 'from-[#780B46] via-[#66093B] to-[#4A062B]', logoBg: 'bg-[#66093B]' },
  3: { color: 'text-[#880E4F]', bg: 'bg-[#880E4F]', gradient: 'from-[#780B46] via-[#66093B] to-[#4A062B]', logoBg: 'bg-[#66093B]' },
  4: { color: 'text-[#880E4F]', bg: 'bg-[#880E4F]', gradient: 'from-[#780B46] via-[#66093B] to-[#4A062B]', logoBg: 'bg-[#66093B]' },
  5: { color: 'text-[#880E4F]', bg: 'bg-[#880E4F]', gradient: 'from-[#780B46] via-[#66093B] to-[#4A062B]', logoBg: 'bg-[#66093B]' },
  6: { color: 'text-[#880E4F]', bg: 'bg-[#880E4F]', gradient: 'from-[#780B46] via-[#66093B] to-[#4A062B]', logoBg: 'bg-[#66093B]' },
  7: { color: 'text-[#880E4F]', bg: 'bg-[#880E4F]', gradient: 'from-[#780B46] via-[#66093B] to-[#4A062B]', logoBg: 'bg-[#66093B]' },
  8: { color: 'text-[#880E4F]', bg: 'bg-[#880E4F]', gradient: 'from-[#780B46] via-[#66093B] to-[#4A062B]', logoBg: 'bg-[#66093B]' },
};

const ROLE_NAV: Record<string, { icon?: any; label: string; key?: string; isSection?: boolean; subItems?: { icon?: any; label: string; key: string }[] }[]> = {
  BRANCH_MANAGER:       [
    { icon: LayoutDashboard, label: 'Overview', key: 'overview' }, 
    { isSection: true, label: 'Manager Operations' },
    { icon: FileText, label: 'කළමනාකාර අනුමැතිය', key: 'loans' },
    { icon: CheckCircle, label: 'කමිටුව අනුමත කළ ණය', key: 'committee-approved' },
    { icon: Briefcase, label: 'Pawning Approvals', key: 'pawning_approvals' },
    { icon: MessageSquare, label: 'Auditor Comments', key: 'auditor-comments' },
    { isSection: true, label: 'Customer Relations' },
    { icon: UserPlus, label: 'Members', key: 'members' },
    { isSection: true, label: 'Core Banking Facilities' },
    { icon: PiggyBank, label: 'Savings Accounts', key: 'savings' },
    { icon: Lock, label: 'Fixed Deposits', key: 'fds' },
    { icon: FileText, label: 'Loan Accounts', key: 'customer-loans' },
    { icon: Scale, label: 'Pawning (Gold Loans)', key: 'pawning' },
    { icon: Shield, label: 'Insurance Report', key: 'insurance' },
    { isSection: true, label: 'Daily Operations' },
    // { icon: Banknote, label: 'Cash Transactions', key: 'transactions' },
    // { icon: BookOpen, label: 'General Ledger', key: 'gl' },
    { icon: ClipboardList, label: 'Summary Ledger', key: 'summary-ledger' },
    { icon: Banknote, label: 'Cash Balances', key: 'vault-cash' },
    { isSection: true, label: 'Information' },
    { icon: Percent, label: 'Interest Rates', key: 'rates' }
  ],
  BANK_SERVICE_MANAGER: [
    { icon: LayoutDashboard, label: 'Overview', key: 'overview' }, 
    { isSection: true, label: 'Compliance' },
    { icon: Shield, label: 'Audit Logs', key: 'loans' }
  ],
  LOAN_COMMITTEE:       [
    { icon: LayoutDashboard, label: 'Overview', key: 'overview' }, 
    { isSection: true, label: 'Approvals' },
    { icon: Scale, label: 'Vote on Loans', key: 'loans' }
  ],
  SENIOR_OFFICER:       [
    { icon: LayoutDashboard, label: 'Overview', key: 'overview' },
    { isSection: true, label: 'Customer Relations' },
    { icon: UserPlus, label: 'Members', key: 'members' },
    { isSection: true, label: 'Core Banking Facilities' },
    { icon: PiggyBank, label: 'Savings Accounts', key: 'savings' },
    { icon: Lock, label: 'Fixed Deposits', key: 'fds' },
    { icon: FileText, label: 'Loan Accounts', key: 'loans' },
    { icon: Scale, label: 'Pawning (Gold Loans)', key: 'pawning' },
    { icon: Shield, label: 'Insurance Report', key: 'insurance' },
    { isSection: true, label: 'Daily Operations' },
    { icon: Briefcase, label: 'ක්ෂේත්‍ර නිලධාරී මුදල් භාරගැනීම්', key: 'handovers' },
    // { icon: Banknote, label: 'Cash Transactions', key: 'transactions' },
    // { icon: BookOpen, label: 'General Ledger', key: 'gl' },
    { icon: ClipboardList, label: 'Summary Ledger', key: 'summary-ledger' },
    { icon: Banknote, label: 'Cash Balances', key: 'vault-cash' },
    { isSection: true, label: 'Information' },
    { icon: Percent, label: 'Interest Rates', key: 'rates' }
  ],
  FIELD_OFFICER:        [
    { icon: LayoutDashboard, label: 'දළ විශ්ලේෂණය', key: 'overview' }, 
    { isSection: true, label: 'ක්ෂේත්‍ර රාජකාරි' },
    { icon: FileText, label: 'ණය පරීක්ෂණ', key: 'evaluations' },
    { icon: ClipboardList, label: 'මුදල් එකතු කිරීම', key: 'collection' }
  ],

  TELLER:               [
    { icon: LayoutDashboard, label: 'Overview', key: 'overview' }, 
    { isSection: true, label: 'Transactions' },
    { icon: ArrowDownLeft, label: 'Deposit', key: 'deposit' }, 
    { icon: ArrowUpRight, label: 'Withdraw', key: 'withdraw' }
  ],
  VALUER:               [
    { icon: LayoutDashboard, label: 'Overview', key: 'overview' }, 
    { isSection: true, label: 'Appraisals' },
    { icon: Gem, label: 'New Pawn Ticket', key: 'pawn' }
  ],
};

// ── Stat Card ─────────────────────────────────────────────────────────────────
function StatCard({ icon: Icon, label, value, sub, color }: any) {
  return (
    <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex items-center gap-4 hover:shadow-md transition-shadow">
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${color} bg-opacity-10`}>
        <Icon size={22} className={color} />
      </div>
      <div>
        <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">{label}</p>
        <p className="text-2xl font-bold text-slate-800">{value}</p>
        {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

// ── Loan Outstanding Cell ──────────────────────────────────────────────────────
function LoanOutstandingCell({ loan }: { loan: any }) {
  const { t } = useLanguage();
  const [outstanding, setOutstanding] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (loan.status === 'ACTIVE' || loan.status === 'COMPLETED' || loan.currentStage === 'DISBURSED') {
      setLoading(true);
      LoanService.getRepayments(loan.loanId)
        .then((repayments: any[]) => {
          if (!repayments || repayments.length === 0) {
            setOutstanding(loan.requestedAmount);
          } else {

            const totalPrincipalPaid = repayments.reduce((sum: number, r: any) => sum + Number(r.principalPortion || 0), 0);
            const bal = Number(loan.requestedAmount) - totalPrincipalPaid;
            setOutstanding(bal < 0 ? 0 : bal);
          }
        })
        .catch(() => setOutstanding(loan.requestedAmount))
        .finally(() => setLoading(false));
    } else {
      setOutstanding(loan.requestedAmount);
    }
  }, [loan.loanId, loan.status, loan.requestedAmount, loan.currentStage]);

  if (loading) return <span className="animate-pulse text-slate-300">...</span>;
  if (outstanding === null) return <span>-</span>;
  
  return (
    <div className="flex flex-col items-end">
      <span className="font-mono font-black text-rose-600 text-sm">
        Rs. {outstanding.toLocaleString('en-US', { minimumFractionDigits: 2 })}
      </span>
      {outstanding === 0 && (
        <span className="text-[9px] text-emerald-600 font-bold uppercase mt-0.5">{t(`පියවා ඇත`)}</span>
      )}
    </div>
  );
}

// ── Queue Row ──────────────────────────────────────────────────────────────────
function QueueRow({ name, amount, status, date, onAction, actionLabel, actionColor }: any) {
  const { t } = useLanguage();
  const statusColors: Record<string, string> = {
    PENDING:  'bg-amber-100 text-amber-700',
    APPROVED: 'bg-green-100 text-green-700',
    REJECTED: 'bg-red-100 text-red-700',
  };
  return (
    <div className="flex items-center justify-between py-3 border-b border-slate-100 last:border-0">
      <div>
        <p className="text-sm font-semibold text-slate-800">{name}</p>
        <p className="text-xs text-slate-400">{date} · Rs. {amount?.toLocaleString()}</p>
      </div>
      <div className="flex items-center gap-3">
        <span className={`text-xs px-2 py-1 rounded-full font-medium ${statusColors[status] || 'bg-slate-100 text-slate-600'}`}>{status}</span>
        {onAction && <button onClick={onAction} className={`text-xs px-3 py-1.5 rounded-lg font-semibold text-white ${actionColor || 'coop-gradient-primary'} hover:opacity-90 transition`}>{actionLabel}</button>}
      </div>
    </div>
  );
}

// ── Role Views ─────────────────────────────────────────────────────────────────
// ── Loan Review Modal ─────────────────────────────────────────────────────────
function LoanReviewModal({ loan, onClose, onAction }: { loan: LoanService.Loan; onClose: () => void; onAction: (action?: any) => void }) {
  const { t } = useLanguage();
  const user = AuthService.getCurrentUser();
  const canApprove = loan.status === 'PENDING' && (
    (user?.role?.includes('BRANCH_MANAGER') && loan.currentStage === 'STAGE_1_MANAGER_APPROVAL') ||
    (user?.role?.includes('LOAN_COMMITTEE') && loan.currentStage === 'STAGE_2_LOAN_COMMITTEE_APPROVAL')
  );
  const [comments, setComments] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<{ isOpen: boolean; title: string; message: string; onConfirm: () => void; variant?: 'danger' | 'warning' | 'info' }>({ isOpen: false, title: '', message: '', onConfirm: () => {} });
  const [fullLoan, setFullLoan] = useState<LoanService.Loan>(loan);
  useEffect(() => {
    setFullLoan(loan);
    if (loan?.loanId) {
      LoanService.getLoanById(loan.loanId).then(setFullLoan).catch(() => {});
    }
  }, [loan?.loanId]);
  const ad = fullLoan.applicationData || {};

  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // Payment method state
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'SAVINGS_TRANSFER'>('CASH');
  const [memberAccounts, setMemberAccounts] = useState<any[]>([]);
  const [selectedSavingsAcc, setSelectedSavingsAcc] = useState('');
  const [fetchingAccounts, setFetchingAccounts] = useState(false);
  const [loanAccountNumber, setLoanAccountNumber] = useState('');

  useEffect(() => {
    if (paymentMethod === 'SAVINGS_TRANSFER' && loan.memberId) {
      setFetchingAccounts(true);
      LoanService.getMemberSavingsAccounts(loan.memberId)
        .then(accs => {
          setMemberAccounts(accs);
          if (accs.length > 0) setSelectedSavingsAcc(accs[0].accountNumber);
        })
        .catch(() => setMemberAccounts([]))
        .finally(() => setFetchingAccounts(false));
    }
  }, [paymentMethod, loan.memberId]);

  
  // Field Officer Assignment
  const [fieldOfficers, setFieldOfficers] = useState<any[]>([]);
  const [selectedFo, setSelectedFo] = useState('');
  const [assigningFo, setAssigningFo] = useState(false);
  const [debugMsg, setDebugMsg] = useState<string>('');
  useEffect(() => {
    const currentUser = AuthService.getCurrentUser();
    const userRole = currentUser?.role?.replace('ROLE_', '') || 'BRANCH_MANAGER';
    if (['ADMIN', 'MANAGER', 'BRANCH_MANAGER', 'ORGANIZATION_ADMIN', 'FED_ADMIN', 'PLATFORM_ADMIN'].includes(userRole)) {
      setDebugMsg('Fetching users...');
      import('../services/auth.service').then(Auth => {
        Auth.getUsers().then(users => {
          console.log('Fetched users:', users);
          setDebugMsg(`Fetched ${users?.length} users. `);
          const targetBranchId = loan.branchId || currentUser?.branchId;
          const filtered = users.filter(u => {
             const roleStr = (u.role || '').toUpperCase();
             const isFO = roleStr === 'ROLE_FIELD_OFFICER' || roleStr === 'FIELD_OFFICER' || roleStr.includes('FIELD') || roleStr.includes('FEILD');
             const uBranchId = u.branchId !== undefined ? u.branchId : (u as any).registeredBranchId;
             return isFO && (!targetBranchId || Number(uBranchId) === Number(targetBranchId));
          });
          console.log('Filtered FOs:', filtered);
          setDebugMsg(prev => prev + `Filtered FOs: ${filtered?.length}.`);
          setFieldOfficers(filtered);
        }).catch((e) => { 
          console.error('Error fetching users:', e); 
          setDebugMsg(`Error fetching users: ${e.message || 'Unknown error'}`);
        });
      });
    } else {
      setDebugMsg(`User role ${userRole} not authorized to fetch users.`);
    }
  }, []);

  const handleAssignFo = async () => {
    if (!selectedFo) {
      (window as any).showToast('කරුණාකර ක්ෂේත්‍ර නිලධාරියෙකු තෝරන්න.');
      return;
    }
    setAssigningFo(true);
    try {
      await LoanService.assignEvaluator(loan.loanId, selectedFo);
      (window as any).showToast('සාර්ථකව පැවරුවා!');
      loan.evaluatorId = selectedFo;
      loan.evaluationStatus = 'ASSIGNED';
      onAction('assign');
    } catch (e: any) {
      (window as any).showToast('පැවරීමේ දෝෂයකි.');
    } finally {
      setAssigningFo(false);
    }
  };

  const handle = async (action: 'approve' | 'reject') => {
    setLoading(true);
    try {
      const role = user?.role?.replace('ROLE_', '') || 'BRANCH_MANAGER';
      if (action === 'approve') {
        await LoanService.advanceLoanStage(loan.loanId, user?.username || '', role, comments || `Approved/Recommended by ${role}`);
      } else {
        await LoanService.rejectLoan(loan.loanId, user?.username || '', role, comments || `Rejected by ${role}`);
      }
      onAction(action);
      onClose();
    } catch { (window as any).showToast('Action failed. Please try again.'); }
    finally { setLoading(false); }
  };

  const handleDisburse = async () => {
    if (paymentMethod === 'SAVINGS_TRANSFER' && !selectedSavingsAcc) {
      (window as any).showToast('කරුණාකර ඉතුරුම් ගිණුමක් තෝරන්න. (Please select a savings account.)');
      return;
    }
    if (!loanAccountNumber.trim()) {
      (window as any).showToast('කරුණාකර ණය ගිණුම් අංකය ඇතුළත් කරන්න. (Please enter the loan account number.)');
      return;
    }
    if (!await new Promise<boolean>(resolve => {
      setConfirmDialog({
        isOpen: true,
        title: 'ණය නිකුත් කිරීම',
        message: `ණය මුදල ${paymentMethod === 'CASH' ? 'අතින් (Cash)' : 'ඉතුරුම් ගිණුමට'} නිකුත කරන්නද?`,
        variant: 'info',
        onConfirm: () => { setConfirmDialog(d => ({ ...d, isOpen: false })); resolve(true); }
      });
      setTimeout(() => resolve(false), 30000);
    })) return;
    setLoading(true);
    try {
      const disbursed = await LoanService.disburseLoan(
        loan.loanId,
        loan.requestedAmount,
        user?.username || 'system',
        paymentMethod,
        paymentMethod === 'SAVINGS_TRANSFER' ? selectedSavingsAcc : undefined,
        loanAccountNumber
      );
      // printDisbursementReceipt(disbursed, ad, user?.username || 'system');
      onAction();
      onClose();
    } catch (e: any) {
      (window as any).showToast('ණය මුදල නිකුත කිරීමේ දෝෂයකි: ' + (e?.response?.data || e?.message || 'Unknown error'));
    } finally {
      setLoading(false);
    }
  };

  const handlePrintAgreement = () => {
  const { t } = useLanguage();
    printLoanAgreement(fullLoan, ad);
  };

  const Field = ({ label, value }: { label: string; value?: string | number }) => (
    <div className="py-2 border-b border-slate-100 last:border-0">
      <p className="text-xs text-slate-500 font-medium">{label}</p>
      <p className="text-sm font-semibold text-slate-800 mt-0.5">{value || '—'}</p>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="coop-gradient-primary text-white p-5 rounded-t-2xl flex justify-between items-start shrink-0">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <p className="text-xs text-white/80 font-medium uppercase tracking-wider">
                {t(`ණය ඉල්ලීම් සමාලෝචනය | Loan Application Review`)}</p>
              {(loan as any).applicationNumber && (
                <span className="bg-white/20 text-white text-xs font-mono font-bold px-2.5 py-0.5 rounded shadow-sm border border-white/10 tracking-widest">
                  #{(loan as any).applicationNumber}
                </span>
              )}
            </div>
            <h2 className="text-xl font-bold">{ad.applicantName || ad.name || 'Applicant'}</h2>
            <p className="text-white/80 text-sm mt-1">Rs. {loan.requestedAmount?.toLocaleString()} · {t(loan.loanType?.name || '')} · {loan.termMonths} {t('මාස (Months)')}</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <span className={`text-xs px-3 py-1 rounded-full font-semibold ${
              loan.status === 'PENDING' ? 'bg-amber-100 text-amber-700' :
              loan.status === 'APPROVED' ? 'bg-green-100 text-green-700' :
              'bg-red-100 text-red-700'
            }`}>{loan.currentStage?.replace(/_/g, ' ')}</span>
            <button onClick={onClose} className="p-1 hover:bg-white/15 rounded-lg transition"><X size={18}/></button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Applicant Info */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-x-6 bg-[#FDF7FA]/50 rounded-xl p-4 border border-[#EBDCE5]">
            <h3 className="col-span-full text-sm font-bold text-[#880E4F] mb-2 pb-2 border-b border-[#EBDCE5]">{t(`① අයදුම්කරුගේ තොරතුරු`)}</h3>
            <Field label={t(`සම්පූර්ණ නම`)} value={ad.applicantName || ad.name} />
            <Field label={t(`ජා.හැ.ප. අංකය`)} value={ad.nic} />
            <Field label={t(`සාමාජික අංකය`)} value={ad.memberNo || ad.officeMemberNo} />
            <Field label={t(`ලිපිනය`)} value={ad.addressLine1 || ad.address} />
            <Field label={t(`ජංගම දූරකථනය`)} value={ad.phone} />
            <Field label={t(`ඉල්ලූ ණය මුදල`)} value={`Rs. ${loan.requestedAmount?.toLocaleString()}`} />
            <Field label={t(`ණය අරමුණ`)} value={ad.loanPurpose} />
            <Field label={t(`ණය ගෙවීමේ කාලය`)} value={`${loan.termMonths} months`} />
            <Field label={t(`වාර්ෂික පොලී අනුපාතය`)} value={loan.interestRate ? `${loan.interestRate}%` : '—'} />
            <Field label={t(`ණය ප්‍රමාණය (ද්‍රව්‍ය)`)} value={ad.requiredLoanGoods} />
          </div>

          {/* Assets */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-x-6 bg-[#FDF7FA]/50 rounded-xl p-4 border border-[#EBDCE5]">
            <h3 className="col-span-full text-sm font-bold text-[#880E4F] mb-2 pb-2 border-b border-[#EBDCE5]">{t(`② වත්කම් විස්තර`)}</h3>
            <Field label={t(`ගොඩ ඉඩම`)} value={ad.assets?.landGoda ? `Rs. ${ad.assets.landGoda}` : undefined} />
            <Field label={t(`මඩ ඉඩම`)} value={ad.assets?.landMada ? `Rs. ${ad.assets.landMada}` : undefined} />
            <Field label={t(`වාහන`)} value={ad.assets?.vehicles ? `Rs. ${ad.assets.vehicles}` : undefined} />
            <Field label={t(`සතුන්`)} value={ad.assets?.animals ? `Rs. ${ad.assets.animals}` : undefined} />
            <Field label={t(`වාර්ෂික ප්‍රාථමික ආදායම`)} value={ad.annualIncomePrimary ? `Rs. ${ad.annualIncomePrimary}` : undefined} />
            <Field label={t(`වාර්ෂික වියදම`)} value={ad.annualExpense ? `Rs. ${ad.annualExpense}` : undefined} />
          </div>

          {/* Guarantors */}
          {(ad.guarantor1 || ad.guarantor1Name) && (
            <div className="bg-[#FDF7FA]/50 rounded-xl p-4 border border-[#EBDCE5]">
              <h3 className="text-sm font-bold text-[#880E4F] mb-3 pb-2 border-b border-[#EBDCE5]">{t(`③ ඇපකරුවන්ගේ විස්තර`)}</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[ad.guarantor1 || { name: ad.guarantor1Name, address: ad.guarantor1Address }, ad.guarantor2 || { name: ad.guarantor2Name, address: ad.guarantor2Address }].map((g: any, i) => g?.name && (
                  <div key={i} className="bg-white rounded-lg p-3 border border-[#EBDCE5]">
                    <p className="text-xs font-bold text-[#880E4F] mb-2">{i === 0 ? 'පළමු' : 'දෙවන'} ඇපකරු</p>
                    <Field label={t(`නම`)} value={g.name} />
                    <Field label={t(`ලිපිනය`)} value={g.address} />
                    <Field label="NIC" value={g.nic} />
                    {g.digitalSignatureUrl ? (
                      <div className="mb-2">
                        <span className="text-xs text-slate-500 block">{t(`ඩිජිටල් අත්සන`)}</span>
                        <img src={g.digitalSignatureUrl} alt="Signature" className="h-12 w-auto mt-1 border border-slate-200 rounded object-contain bg-white" />
                      </div>
                    ) : (
                      <Field label={t(`ඩිජිටල් අත්සන`)} value="—" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Supporting Docs */}
          {ad.supportingDocuments?.length > 0 && (
            <div className="bg-[#FDF7FA]/50 rounded-xl p-4 border border-[#EBDCE5]">
              <h3 className="text-sm font-bold text-[#880E4F] mb-2">{t(`④ ඇමිණුම් ලියකියවිලි`)}</h3>
              {ad.supportingDocuments.map((d: string, i: number) => (
                <a key={i} href={d} target="_blank" rel="noreferrer" className="text-[#880E4F] underline text-sm block">{d}</a>
              ))}
            </div>
          )}


          {/* Field Officer Evaluation */}
          {loan.evaluatorId && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
              <h3 className="text-sm font-bold text-emerald-800 mb-2">{t(`🔍 ක්ෂේත්‍ර නිලධාරී වාර්තාව (Field Officer Evaluation)`)}</h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs text-emerald-600 font-semibold mb-1">{t(`තත්ත්වය (Status)`)}</p>
                  <span className={`px-2 py-1 rounded font-bold text-xs ${loan.evaluationStatus === 'RECOMMENDED' ? 'bg-emerald-200 text-emerald-800' : loan.evaluationStatus === 'NOT_RECOMMENDED' ? 'bg-red-200 text-red-800' : 'bg-amber-200 text-amber-800'}`}>
                    {loan.evaluationStatus}
                  </span>
                </div>
                {loan.evaluationNotes && (
                  <div className="col-span-2 mt-2">
                    <p className="text-xs text-emerald-600 font-semibold mb-1">{t(`සටහන් (Notes)`)}</p>
                    {(() => {
                      try {
                        const parsed = JSON.parse(loan.evaluationNotes);
                        return (
                          <div className="space-y-3">
                            <p className="p-3 bg-white border border-emerald-200 rounded-lg text-slate-700 whitespace-pre-wrap">{parsed.text}</p>
                            {parsed.documents && parsed.documents.length > 0 && (
                              <div className="flex gap-2 flex-wrap">
                                {parsed.documents.map((d: string, i: number) => (
                                  <img key={i} src={d} alt="Report Doc" className="h-32 w-auto max-w-[200px] rounded-lg border border-slate-200 object-contain bg-white shadow-sm cursor-pointer hover:scale-105 transition" onClick={() => setPreviewImage(d)} />
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      } catch {
                        return <p className="p-3 bg-white border border-emerald-200 rounded-lg text-slate-700">{loan.evaluationNotes}</p>;
                      }
                    })()}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Decision */}
          {canApprove && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
              <h3 className="text-sm font-bold text-amber-800 mb-2">{t(`⑤ අදහස් / Comments`)}</h3>
              <textarea
                value={comments}
                onChange={e => setComments(e.target.value)}
                placeholder={t(`ඔබගේ අදහස් හෝ ප්‍රතික්ෂේප කිරීමේ හේතුව ලියන්න...`)}
                rows={3}
                className="w-full border border-amber-300 rounded-lg p-3 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white"
              />
            </div>
          )}

          {/* Field Officer Assignment */}
          {user?.role?.includes('BRANCH_MANAGER') && loan.currentStage === 'STAGE_1_MANAGER_APPROVAL' && (
            <div className="bg-[#FDF7FA] border border-[#EBDCE5] rounded-xl p-4 mt-4">
              <h4 className="text-sm font-bold text-[#880E4F] mb-2">{t(`ක්ෂේත්‍ර නිලධාරීවරයෙකුට පවරන්න (Assign to Field Officer)`)}</h4>
              <div className="flex gap-2">
                <select value={selectedFo} onChange={e => setSelectedFo(e.target.value)} className="flex-1 border border-[#EBDCE5] rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 focus:border-[#880E4F]">
                  <option value="">{t(`-- නිලධාරියා තෝරන්න --`)}</option>
                  {fieldOfficers.map(fo => <option key={fo.userId} value={fo.userId}>{fo.fullName || fo.username}</option>)}
                </select>
                <button type="button" onClick={handleAssignFo} disabled={assigningFo || !selectedFo} className="px-4 py-2 coop-gradient-primary hover:opacity-95 text-white rounded-lg text-sm font-semibold transition disabled:opacity-50">
                  {assigningFo ? '...' : t('පවරන්න (Assign)')}
                </button>
              </div>
              <p className="mt-1 text-[10px] text-slate-400">Debug: {debugMsg}</p>
              {loan.evaluatorId && (
                 <p className="mt-2 text-xs font-semibold text-green-700">{t('✓ දැනටමත් පවරා ඇත (Status: ')}{loan.evaluationStatus})</p>
              )}
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="shrink-0 border-t border-slate-200">
          {/* Disbursement Information - shown for DISBURSED loans */}
          {(loan.currentStage === 'DISBURSED' || loan.status === 'ACTIVE' || loan.status === 'COMPLETED') && ad.disbursementMethod && (
            <div className="px-5 py-4 bg-white border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg shadow-sm ${ad.disbursementMethod === 'CASH' ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600'}`}>
                  {ad.disbursementMethod === 'CASH' ? '💵' : '🏦'}
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">{t(`ණය ගෙවූ ක්‍රමය (Disbursement Method)`)}</p>
                  <p className="text-sm font-bold text-slate-800">
                    {ad.disbursementMethod === 'CASH' ? 'අතින් මුදල් (Cash)' : 'ඉතුරුම් ගිණුමට (Savings Transfer)'}
                    {ad.disbursementMethod === 'SAVINGS_TRANSFER' && ad.disbursementSavingsAccount && (
                      <span className="text-emerald-700 ml-2 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-md text-xs">
                        ගිණුම: {ad.disbursementSavingsAccount}
                      </span>
                    )}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Disbursement Method Panel - shown for APPROVED loans */}
          {(loan.status === 'APPROVED' || loan.currentStage === 'STAGE_3_APPROVED') && (
            <div className="px-5 pt-4 pb-2 bg-[#FDF7FA] border-b border-[#EBDCE5]">
              <p className="text-xs font-bold text-[#880E4F] uppercase tracking-wider mb-2">{t(`💳 ණය ගෙවීමේ ක්‍රමය (Disbursement Method)`)}</p>
              <div className="flex rounded-xl overflow-hidden border border-[#EBDCE5] mb-3">
                <button
                  onClick={() => setPaymentMethod('CASH')}
                  className={`flex-1 py-2 text-sm font-bold transition ${paymentMethod === 'CASH' ? 'coop-gradient-primary text-white' : 'bg-white text-[#880E4F] hover:bg-[#FDF2F8]'}`}>
                  {t(`💵 අතින් මුදල් (Cash)`)}</button>
                <button
                  onClick={() => setPaymentMethod('SAVINGS_TRANSFER')}
                  className={`flex-1 py-2 text-sm font-bold transition ${paymentMethod === 'SAVINGS_TRANSFER' ? 'coop-gradient-primary text-white' : 'bg-white text-[#880E4F] hover:bg-[#FDF2F8]'}`}>
                  {t(`🏦 ඉතුරුම් ගිණුමට (Savings Transfer)`)}</button>
              </div>
              {paymentMethod === 'SAVINGS_TRANSFER' && (
                <div className="mb-3">
                  <label className="block text-xs font-semibold text-[#880E4F] mb-1">{t(`බැර කළ යුතු ඉතුරුම් ගිණුම (Savings Account)`)}</label>
                  {fetchingAccounts ? (
                    <p className="text-xs text-slate-500 animate-pulse">Fetching accounts...</p>
                  ) : memberAccounts.length > 0 ? (
                    <select
                      value={selectedSavingsAcc}
                      onChange={e => setSelectedSavingsAcc(e.target.value)}
                      className="w-full border border-[#EBDCE5] rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 focus:border-[#880E4F]"
                    >
                      {memberAccounts.map(acc => (
                        <option key={acc.accountNumber} value={acc.accountNumber}>
                          {acc.accountNumber} — Rs. {Number(acc.balance).toLocaleString()} ({acc.accountType})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <p className="text-xs text-red-600 font-medium">{t(`⚠ මෙම සාමාජිකයාට සක්‍රීය ඉතුරුම් ගිණුමක් නොමැත. (No active savings accounts found.)`)}</p>
                  )}
                </div>
              )}
              <div className="mb-3 bg-emerald-50 border border-emerald-200 p-3 rounded-lg flex items-center justify-between">
                <span className="text-sm font-bold text-emerald-800">{t(`මුදා හරින මුදල (Amount to Disburse):`)}</span>
                <span className="text-lg font-black text-emerald-700">Rs. {Number(loan.approvedAmount || loan.requestedAmount || 0).toLocaleString()}</span>
              </div>
              <div className="mb-2">
                <label className="block text-xs font-semibold text-[#880E4F] mb-1">{t(`ණය ගිණුම් අංකය (Loan Account Number)`)}<span className="text-red-500">*</span></label>
                <input
                  type="text"
                  value={loanAccountNumber}
                  onChange={e => setLoanAccountNumber(e.target.value)}
                  placeholder="e.g. LN-12345"
                  className="w-full border border-[#EBDCE5] rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 focus:border-[#880E4F]"
                />
              </div>
            </div>
          )}

          <div className="p-5 flex justify-between items-center gap-3">
            <button onClick={onClose} className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-600 font-medium text-sm hover:bg-slate-50 transition">
              {t(`වසන්න (Close)`)}</button>
            {canApprove && (
              <div className="flex gap-3">
                <button onClick={() => handle('reject')} disabled={loading}
                  className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm shadow transition disabled:opacity-60">
                  {loading ? '...' : t('✗ ප්‍රතික්ෂේප කරන්න (Reject)')}
                </button>
                <button onClick={() => handle('approve')} disabled={loading}
                  className="px-5 py-2.5 rounded-xl bg-green-600 hover:bg-green-700 text-white font-bold text-sm shadow transition disabled:opacity-60">
                  {loading ? '...' : (
                    LoanService.requiresLoanCommittee(loan) && loan.currentStage === 'STAGE_1_MANAGER_APPROVAL'
                      ? t('ණය කමිටුවට වෙත යවන්න (Send to Loan Committee)')
                      : t('✓ අනුමත කරන්න (Approve)')
                  )}
                </button>
              </div>
            )}
            {(loan.status === 'APPROVED' || loan.currentStage === 'STAGE_3_APPROVED') && (
              <div className="flex gap-3">
                <button onClick={handlePrintAgreement}
                  className="px-5 py-2.5 rounded-xl border border-[#EBDCE5] text-[#880E4F] bg-[#FDF2F8] hover:bg-[#FCE7F3] font-bold text-sm shadow-sm transition">
                  {t(`🖨 ගිවිසුම මුද්‍රණය (Print Agreement)`)}</button>
                <button onClick={handleDisburse} disabled={loading || (paymentMethod === 'SAVINGS_TRANSFER' && memberAccounts.length === 0) || !loanAccountNumber.trim()}
                  className="px-5 py-2.5 rounded-xl coop-gradient-primary hover:opacity-95 text-white font-bold text-sm shadow transition disabled:opacity-60">
                  {loading ? '⏳ Processing...' : '💰 ණය මුදා හරින්න (Disburse)'}
                </button>
              </div>
            )}
            {(loan.currentStage === 'DISBURSED' || loan.status === 'ACTIVE' || loan.status === 'COMPLETED') && (
              <div className="flex gap-3">
                <button onClick={() => printDisbursementReceipt(loan, ad, user?.username || 'system')}
                  className="px-5 py-2.5 rounded-xl border border-[#EBDCE5] text-[#880E4F] bg-[#FDF2F8] hover:bg-[#FCE7F3] font-bold text-sm shadow-sm transition">
                  {t(`🖨 රිසිට් පත මුද්‍රණය (Print Receipt)`)}</button>
              </div>
            )}
          </div>
        </div>
      </div>
      
      {/* Full Screen Image Preview Overlay */}
      {previewImage && (
        <div className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-4 cursor-pointer" onClick={() => setPreviewImage(null)}>
          <button className="absolute top-4 right-4 text-white hover:text-red-500 bg-black/50 rounded-full p-2 transition-colors" onClick={() => setPreviewImage(null)}>
            <X size={24} />
          </button>
          <img src={previewImage} alt="Preview" className="max-w-full max-h-[95vh] object-contain rounded-lg cursor-default shadow-2xl" onClick={e => e.stopPropagation()} />
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        variant={confirmDialog.variant}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog(d => ({ ...d, isOpen: false }))}
      />
    </div>
  );
}

function LoadingOverlay() {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col items-center justify-center py-24 text-slate-500 w-full h-full">
      <Loader2 size={40} className="animate-spin mb-4 text-[#880E4F]" />
      <p className="font-medium text-lg">{t('Loading data, please wait...') || 'දත්ත ලබාගනිමින් පවතී, කරුණාකර රැඳී සිටින්න...'}</p>
    </div>
  );
}

function BranchManagerView({ activeTab, setTab, readOnly }: { activeTab: string; setTab: (tab: string) => void; readOnly?: boolean }) {
  const { t } = useLanguage();
  const [members, setMembers] = useState<AccountService.MemberData[]>([]);
  const [accounts, setAccounts] = useState<AccountService.AccountData[]>([]);
  const [fixedDeposits, setFixedDeposits] = useState<any[]>([]);
  const [loanQueue, setLoanQueue] = useState<LoanService.Loan[]>([]);
  const [pawningTickets, setPawningTickets] = useState<any[]>([]);
  const [selectedLoan, setSelectedLoan] = useState<LoanService.Loan | null>(null);
  const [search, setSearch] = useState('');
  const [initialLoading, setInitialLoading] = useState(true);
  const { language } = useLanguage();
  const [viewMode, setViewMode] = useState<'pending' | 'history'>('pending');

  // Reset viewMode when switching tabs to ensure sensible defaults
  useEffect(() => { setViewMode('pending'); }, [activeTab]);

  const loadData = (forceRefresh = false) => {
    if (forceRefresh) {
      invalidateCache('branch:');
    }
    setInitialLoading(true);
    const branchId = AuthService.getCurrentUser()?.branchId || 1;
    Promise.all([
      AccountService.getBranchMembers().then(setMembers).catch(() => {}),
      AccountService.getBranchAccounts().then(setAccounts).catch(() => {}),
      AccountService.getFixedDeposits().then(setFixedDeposits).catch(() => {}),
      LoanService.getLoans().then(setLoanQueue).catch(() => {}),
      PawningService.getTicketsByBranch(branchId).then(t => setPawningTickets(t || [])).catch(() => {})
    ]).finally(() => { setInitialLoading(false); });
  };

  useEffect(() => { loadData(); }, []);

  if (initialLoading) return <LoadingOverlay />;

  const totalBalance = accounts.reduce((s, a) => s + (Number(a.balance) || 0), 0);
  const filteredMembers = members.filter(m =>
    (m.fullName && m.fullName.toLowerCase().includes(search.toLowerCase())) ||
    (m.nameWithInitials && m.nameWithInitials.toLowerCase().includes(search.toLowerCase())) ||
    (m.fullNameSinhala && m.fullNameSinhala.toLowerCase().includes(search.toLowerCase())) ||
    (m.nic && m.nic.toLowerCase().includes(search.toLowerCase()))
  );
  const filteredAccounts = accounts.filter(a =>
    a.accountNumber.toLowerCase().includes(search.toLowerCase())
  );

  const loans = loanQueue;
  const managerPendingLoans = loanQueue.filter(l => l.currentStage === 'STAGE_1_MANAGER_APPROVAL' && l.status === 'PENDING');

  if (initialLoading) return <LoadingOverlay />;

  if (activeTab === 'pawning_approvals') {
    return <PawningApprovalsView />;
  }

  if (activeTab === 'pawning_approvals') {

    return <PawningApprovalsView />;

  }



  if (activeTab === 'pawning') {
    return <PawningModule branchId={AuthService.getCurrentUser()?.branchId || 1} readOnly={readOnly} />;
  }

  if (activeTab === 'overview') {
    const user = AuthService.getCurrentUser();
    return (
      <BranchOverviewView 
        branchId={user?.branchId || 1}
        members={members}
        accounts={accounts}
        fixedDeposits={fixedDeposits}
        loans={loans}
        initialPawningTickets={pawningTickets}
        setTab={setTab}
        t={t}
      />
    );
  }

  if (activeTab === 'members') return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-slate-800">Branch Members ({members.length})</h3>
        <div className="relative w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name or NIC..."
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 focus:border-[#880E4F]" />
        </div>
      </div>
      <div className="bg-white rounded-2xl shadow-sm border border-[#EBDCE5] overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-[#FDF7FA] border-b border-[#EBDCE5]">
            <tr>
              <th className="px-5 py-3 text-left text-xs font-medium text-slate-500 uppercase">Member</th>
              <th className="px-5 py-3 text-left text-xs font-medium text-slate-500 uppercase">NIC</th>
              <th className="px-5 py-3 text-left text-xs font-medium text-slate-500 uppercase">Contact</th>
              <th className="px-5 py-3 text-left text-xs font-medium text-slate-500 uppercase">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredMembers.length === 0 ? (
              <tr><td colSpan={4} className="px-5 py-8 text-center text-slate-400">No members found</td></tr>
            ) : filteredMembers.map(m => (
              <tr key={m.memberId} className="hover:bg-[#FDF7FA] transition">
                <td className="px-5 py-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full coop-gradient-primary flex items-center justify-center text-white font-bold text-xs">{(m.nameWithInitials || m.fullName).charAt(0)}</div>
                    <span className="font-medium text-slate-800">{m.nameWithInitials || m.fullName}</span>
                  </div>
                </td>
                <td className="px-5 py-3 text-slate-600">{m.nic}</td>
                <td className="px-5 py-3 text-slate-600">{m.contactNumber}</td>
                <td className="px-5 py-3"><span className={`text-xs px-2 py-1 rounded-full font-medium ${m.status === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>{m.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  if (activeTab === 'accounts') return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-slate-800">Branch Accounts ({accounts.length}) — Total: Rs. {totalBalance.toLocaleString()}</h3>
        <div className="relative w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search account number..."
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 focus:border-[#880E4F]" />
        </div>
      </div>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-100">
            <tr>
              <th className="px-5 py-3 text-left text-xs font-medium text-slate-500 uppercase">Account No.</th>
              <th className="px-5 py-3 text-left text-xs font-medium text-slate-500 uppercase">Type</th>
              <th className="px-5 py-3 text-left text-xs font-medium text-slate-500 uppercase">Balance</th>
              <th className="px-5 py-3 text-left text-xs font-medium text-slate-500 uppercase">Opened</th>
              <th className="px-5 py-3 text-left text-xs font-medium text-slate-500 uppercase">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredAccounts.length === 0 ? (
              <tr><td colSpan={5} className="px-5 py-8 text-center text-slate-400">No accounts found</td></tr>
            ) : filteredAccounts.map(a => (
              <tr key={a.accountId} className="hover:bg-slate-50 transition">
                <td className="px-5 py-3 font-bold text-slate-800">{a.accountNumber}</td>
                <td className="px-5 py-3"><span className="bg-slate-100 text-slate-700 text-xs px-2 py-1 rounded font-medium">{a.accountType}</span></td>
                <td className="px-5 py-3 font-semibold text-slate-800">Rs. {Number(a.balance).toLocaleString()}</td>
                <td className="px-5 py-3 text-slate-500">{a.openedDate || '—'}</td>
                <td className="px-5 py-3"><span className={`text-xs px-2 py-1 rounded-full font-medium ${a.status === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>{a.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );



  if (activeTab === 'loans' || activeTab === 'approvals' || activeTab === 'committee-approved') {
    const isCommitteeApprovedTab = activeTab === 'committee-approved';

    const requiresCommittee = (l: any) => LoanService.requiresLoanCommittee(l);

    let displayedLoans = [];
    if (isCommitteeApprovedTab) {
      displayedLoans = viewMode === 'pending' 
        ? loanQueue.filter(l => l.currentStage === 'STAGE_3_APPROVED' && l.status === 'APPROVED' && requiresCommittee(l))
        : loanQueue.filter(l => (l.status === 'ACTIVE' || l.currentStage === 'DISBURSED' || l.status === 'COMPLETED') && requiresCommittee(l));
    } else {
      displayedLoans = viewMode === 'pending'
        ? loanQueue.filter(l => l.currentStage === 'STAGE_1_MANAGER_APPROVAL' && l.status === 'PENDING')
        : loanQueue.filter(l => l.currentStage !== 'STAGE_1_MANAGER_APPROVAL' || l.status !== 'PENDING');
    }

    // Sort so newest ones appear at the top
    displayedLoans.sort((a, b) => {
      const dateA = new Date(a.updatedAt || a.appliedDate || a.createdAt || 0).getTime();
      const dateB = new Date(b.updatedAt || b.appliedDate || b.createdAt || 0).getTime();
      return dateB - dateA;
    });

    let pendingCount = 0;
    let historyCount = 0;
    if (isCommitteeApprovedTab) {
      pendingCount = loanQueue.filter(l => l.currentStage === 'STAGE_3_APPROVED' && l.status === 'APPROVED' && requiresCommittee(l)).length;
      historyCount = loanQueue.filter(l => (l.currentStage === 'DISBURSED' || l.status === 'ACTIVE' || l.status === 'COMPLETED') && requiresCommittee(l)).length;
    } else {
      pendingCount = loanQueue.filter(l => l.currentStage === 'STAGE_1_MANAGER_APPROVAL' && l.status === 'PENDING').length;
      historyCount = loanQueue.filter(l => l.currentStage !== 'STAGE_1_MANAGER_APPROVAL' || l.status !== 'PENDING').length;
    }

    return (
      <div className="space-y-4">
        {selectedLoan && <LoanReviewModal loan={selectedLoan} onClose={() => setSelectedLoan(null)} onAction={(action) => { loadData(); if (action !== 'assign') setViewMode('history'); }} />}
        
        {!isCommitteeApprovedTab && (
          <div className="flex items-center gap-2 mb-4 bg-white p-1 rounded-xl shadow-sm border border-[#EBDCE5]/70 w-fit">
            <button 
              onClick={() => setViewMode('pending')}
              className={`flex items-center gap-2 px-6 py-2 rounded-lg text-sm font-bold transition-all ${viewMode === 'pending' ? 'bg-[#FDF2F8] text-[#880E4F] shadow-sm' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'}`}
            >
              {t('අනුමැතිය සඳහා පොරොත්තු')}
              {pendingCount > 0 && (
                <span className={`px-2 py-0.5 rounded-full text-[10px] ${viewMode === 'pending' ? 'bg-[#880E4F] text-white' : 'bg-slate-200 text-slate-600'}`}>{pendingCount}</span>
              )}
            </button>
            <button 
              onClick={() => setViewMode('history')}
              className={`flex items-center gap-2 px-6 py-2 rounded-lg text-sm font-bold transition-all ${viewMode === 'history' ? 'bg-[#FDF2F8] text-[#880E4F] shadow-sm' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'}`}
            >
              {t(`පෙර වාර්තා`)}</button>
          </div>
        )}

        {isCommitteeApprovedTab && (
          <div className="flex items-center gap-2 mb-4 bg-white p-1 rounded-xl shadow-sm border border-[#EBDCE5]/70 w-fit">
            <button 
              onClick={() => setViewMode('pending')}
              className={`flex items-center gap-2 px-6 py-2 rounded-lg text-sm font-bold transition-all ${viewMode === 'pending' ? 'bg-emerald-50 text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'}`}
            >
              {t('මුදාහැරිය යුතු')}
              {pendingCount > 0 && (
                <span className={`px-2 py-0.5 rounded-full text-[10px] ${viewMode === 'pending' ? 'bg-emerald-200 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>{pendingCount}</span>
              )}
            </button>
            <button 
              onClick={() => setViewMode('history')}
              className={`flex items-center gap-2 px-6 py-2 rounded-lg text-sm font-bold transition-all ${viewMode === 'history' ? 'bg-emerald-50 text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'}`}
            >
              {t(`නිකුත් කළ ණය`)}</button>
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-sm border border-[#EBDCE5]/70 overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-semibold text-slate-800 flex items-center gap-2">
              <FileText size={16} className="text-[#880E4F]" /> 
              {isCommitteeApprovedTab 
                ? (viewMode === 'pending' ? t('මුදාහැරිය යුතු ණය') : t('නිකුත් කළ ණය')) 
                : (viewMode === 'pending' ? t('ණය නිර්දේශ පෝලිම') : t('පෙර සමාලෝචනය කළ ණය'))}
            </h3>
            <span className={`text-xs px-3 py-1 rounded-full font-semibold ${viewMode === 'pending' ? 'bg-amber-100 text-amber-700' : 'bg-[#FDF2F8] text-[#880E4F] border border-[#EBDCE5]'}`}>
              {displayedLoans.length} {t('වාර්තා')}
            </span>
          </div>
          {displayedLoans.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              {t(`වාර්තා කිසිවක් හමු නොවීය.`)}</div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3 text-left text-xs font-medium text-slate-500 uppercase">{t(`අයදුම්කරු`)}</th>
                  <th className="px-5 py-3 text-left text-xs font-medium text-slate-500 uppercase">{t(`ණය වර්ගය`)}</th>
                  <th className="px-5 py-3 text-right text-xs font-medium text-slate-500 uppercase">{t(`ඉල්ලූ මුදල`)}</th>
                  <th className="px-5 py-3 text-center text-xs font-medium text-slate-500 uppercase">{t(`කාලය`)}</th>
                  <th className="px-5 py-3 text-center text-xs font-medium text-slate-500 uppercase">{(viewMode === 'history' || isCommitteeApprovedTab) ? t('අනුමත කළ දිනය/වේලාව') : t('ඉල්ලුම් කළ දිනය')}</th>
                  <th className="px-5 py-3 text-center text-xs font-medium text-slate-500 uppercase">{t(`අදියර`)}</th>
                  <th className="px-5 py-3 text-center text-xs font-medium text-slate-500 uppercase">{t(`තත්ත්වය`)}</th>
                  <th className="px-5 py-3 text-center text-xs font-medium text-slate-500 uppercase">{t(`ක්‍රියාව`)}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayedLoans.map((l, i) => (
                  <tr key={i} className="hover:bg-[#FDF7FA]/60 transition">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-slate-800">{(() => {
                        const m = members.find(mem => mem.memberId === l.memberId || (mem as any).id === l.memberId || mem.nic === l.applicationData?.nic);
                        return l.applicationData?.applicantName || l.applicationData?.name || l.applicationData?.applicant?.applicantName || l.applicationData?.applicant?.name || m?.nameWithInitials || m?.fullName || m?.fullNameSinhala || '—';
                      })()}</p>
                      <p className="text-xs text-slate-400">{l.applicationData?.nic || l.memberId?.slice(0,12)}</p>
                    </td>
                    <td className="px-5 py-3 text-slate-600">{t(l.loanType?.name || '—')}</td>
                    <td className="px-5 py-3 text-right font-semibold text-slate-800">{t('රු.')} {l.requestedAmount?.toLocaleString()}</td>
                    <td className="px-5 py-3 text-center text-slate-600">{t('මාස')} {l.termMonths}</td>
                    <td className="px-5 py-3 text-center text-slate-400 text-xs">
                      {(viewMode === 'history' || isCommitteeApprovedTab) && l.updatedAt ? (
                        <>
                          <div className="font-semibold text-slate-600">{new Date(l.updatedAt).toLocaleDateString()}</div>
                          <div className="text-[10px]">{new Date(l.updatedAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
                        </>
                      ) : (
                        l.appliedDate?.slice(0,10)
                      )}
                    </td>
                    <td className="px-5 py-3 text-center text-xs font-semibold text-[#880E4F]">
                      {l.currentStage === 'STAGE_3_APPROVED' && !LoanService.requiresLoanCommittee(l)
                        ? t('අවසාන අනුමැතිය ලබා දෙන ලදී')
                        : t(LoanService.STAGE_LABELS[l.currentStage]?.labelSi || (l.currentStage === 'DISBURSED' ? 'නිකුත් කර ඇත' : l.currentStage))}
                    </td>
                    <td className="px-5 py-3 text-center">
                      <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                        l.status === 'PENDING'  ? 'bg-amber-100 text-amber-700' :
                        l.status === 'APPROVED' ? 'bg-green-100 text-green-700' :
                        l.status === 'ACTIVE'   ? 'bg-[#FDF2F8] text-[#880E4F] border border-[#EBDCE5]' :
                        l.currentStage === 'DISBURSED' ? 'bg-[#FDF2F8] text-[#880E4F] border border-[#EBDCE5]' :
                        l.status === 'COMPLETED' ? 'bg-green-100 text-green-700' :
                        'bg-red-100 text-red-700'
                      }`}>
                        {l.status === 'ACTIVE' ? t('✓ නිකුත් කර ඇත') : 
                         l.currentStage === 'DISBURSED' ? t('නිකුත් කර ඇත') :
                         l.status === 'COMPLETED' ? t('අවසන්') :
                         l.status === 'PENDING' ? t('PENDING') :
                         l.status === 'APPROVED' ? (isCommitteeApprovedTab && viewMode === 'pending' ? t('අනුමතයි (මුදාහැරිය යුතු)') : t('අනුමතයි')) :
                         l.status === 'REJECTED' ? t('ප්‍රතික්ෂේපයි') : t(l.status)}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-center">
                      <button onClick={() => setSelectedLoan(l)} className="text-xs px-4 py-1.5 coop-gradient-primary text-white font-semibold rounded-lg shadow-sm transition flex items-center gap-1 mx-auto">
                        <Eye size={12}/> {(l.status === 'APPROVED' && l.currentStage !== 'DISBURSED' && l.status !== 'ACTIVE' && l.status !== 'COMPLETED') ? t('මුදාහරින්න') : t('බලන්න')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  }

  if (activeTab === 'gl') {
    const currentUser = AuthService.getCurrentUser();
    return <LedgerView branchId={currentUser?.branchId || 1} />;
  }

  return (
    <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
      <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2"><AlertTriangle size={16} className="text-amber-500" /> Alerts</h3>
      {[{ msg: 'FD #10234 matures in 3 days — Rs. 100,000', type: 'FD' }, { msg: 'Pawn Ticket #698594 expires in 7 days', type: 'PAWN' }].map((a, i) => (
        <div key={i} className="flex items-center gap-3 py-2 border-b border-slate-100 last:border-0">
          <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-medium">{a.type}</span>
          <p className="text-sm text-slate-700">{a.msg}</p>
        </div>
      ))}
    </div>
  );
}

function LoanCommitteeView({ activeTab }: { activeTab: string }) {
  const { t } = useLanguage();
  const [loans, setLoans] = useState<LoanService.Loan[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [selectedLoan, setSelectedLoan] = useState<LoanService.Loan | null>(null);
  const [activeListTab, setActiveListTab] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const [initialLoading, setInitialLoading] = useState(true);

  const loadData = () => {
    setInitialLoading(true);
    Promise.all([
      LoanService.getLoans().then(setLoans).catch(() => {}),
    AccountService.getMembers().then(setMembers).catch(() => {})
    ]).finally(() => { console.log("finally executed!"); setInitialLoading(false); });
  };

  useEffect(() => { loadData(); }, []);

  if (activeTab === 'pawning_approvals') {
    return <PawningApprovalsView />;
  }

  const pendingLoans = loans
    .filter(l => l.currentStage === 'STAGE_2_LOAN_COMMITTEE_APPROVAL' && l.status === 'PENDING')
    .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime());
  const approvedLoans = loans
    .filter(l => l.currentStage === 'STAGE_3_APPROVED' || l.status === 'APPROVED' || l.status === 'ACTIVE' || l.currentStage === 'DISBURSED')
    .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime());
  const rejectedLoans = loans
    .filter(l => l.status === 'REJECTED')
    .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime());

  return (
    <div className="space-y-6">
      {selectedLoan && <LoanReviewModal loan={selectedLoan} onClose={() => setSelectedLoan(null)} onAction={loadData} />}
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div onClick={() => setActiveListTab('pending')} className={`bg-white rounded-2xl p-5 cursor-pointer shadow-sm border-2 transition-all flex items-center gap-4 ${activeListTab === 'pending' ? 'border-amber-500 scale-[1.02] shadow-md' : 'border-slate-100 hover:border-amber-200'}`}>
          <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-amber-100">
            <Clock size={22} className="text-amber-600" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">{t(`අනුමැතිය ලබාදිය යුතු`)}</p>
            <p className="text-2xl font-bold text-slate-800">{pendingLoans.length}</p>
          </div>
        </div>

        <div onClick={() => setActiveListTab('approved')} className={`bg-white rounded-2xl p-5 cursor-pointer shadow-sm border-2 transition-all flex items-center gap-4 ${activeListTab === 'approved' ? 'border-emerald-500 scale-[1.02] shadow-md' : 'border-slate-100 hover:border-emerald-200'}`}>
          <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-emerald-100">
            <CheckCircle size={22} className="text-emerald-600" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">{t(`අනුමත කළ ණය`)}</p>
            <p className="text-2xl font-bold text-slate-800">{approvedLoans.length}</p>
          </div>
        </div>

        <div onClick={() => setActiveListTab('rejected')} className={`bg-white rounded-2xl p-5 cursor-pointer shadow-sm border-2 transition-all flex items-center gap-4 ${activeListTab === 'rejected' ? 'border-red-500 scale-[1.02] shadow-md' : 'border-slate-100 hover:border-red-200'}`}>
          <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-red-100">
            <AlertTriangle size={22} className="text-red-600" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">{t(`ප්‍රතික්ෂේප කළ ණය`)}</p>
            <p className="text-2xl font-bold text-slate-800">{rejectedLoans.length}</p>
          </div>
        </div>
      </div>

      {activeListTab === 'pending' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#EBDCE5]/70">
          <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2"><Scale size={16} className="text-[#880E4F]" /> {t(`ණය අයදුම්පත් — ඔබගේ අනුමැතිය ලබා දෙන්න`)}</h3>
          {pendingLoans.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-6 border border-dashed border-slate-300 rounded-xl">{t(`අනුමැතිය සඳහා පොරොත්තුවෙන් පවතින ණය අයදුම්පත් නොමැත.`)}</p>
          ) : pendingLoans.map(l => {
            const m = members.find(mem => mem.memberId === l.memberId || (mem as any).id === l.memberId || mem.nic === l.applicationData?.nic);
            const rawName = l.applicationData?.applicantName || l.applicationData?.name || l.applicationData?.applicant?.applicantName || l.applicationData?.applicant?.name || m?.nameWithInitials || m?.fullName || m?.fullNameSinhala || '—';
            let displayName = rawName;
            if (rawName !== '—') {
              const parts = rawName.trim().split(/\s+/);
              if (parts.length > 1) {
                const lastName = parts.pop();
                const initials = parts.map((p: string) => p.charAt(0).toUpperCase() + '.').join(' ');
                displayName = `${initials} ${lastName}`;
              }
            }
            const appNumber = (l as any).applicationNumber || l.applicationData?.applicationNumber || l.applicationData?.appNumber || (l as any).loanNumber || (l as any).applicationNo || l.accountNumber || (l.loanId ? `REF-${String(l.loanId).slice(0, 8).toUpperCase()}` : null);

            return (
              <div key={l.loanId} className="mb-4 p-5 border border-slate-200 rounded-xl bg-white hover:border-[#880E4F]/50 hover:shadow-md transition-all group">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">{t(`ණය ඉල්ලුම්කරු`)}</p>
                    <p className="text-lg font-bold text-slate-800 mb-3 group-hover:text-[#880E4F] transition-colors">
                      {displayName}
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5">
                      {appNumber && (
                        <span className="flex items-center gap-1.5 bg-yellow-50 text-yellow-800 px-2.5 py-1 rounded-lg text-xs font-bold border border-yellow-200">
                          <FileText size={14} /> {appNumber}
                        </span>
                      )}
                      <span className="flex items-center gap-1.5 bg-[#FDF2F8] text-[#880E4F] px-2.5 py-1 rounded-lg text-xs font-bold border border-[#EBDCE5]">
                        <FileText size={14} /> {t(l.loanType?.name || '—')}
                      </span>
                      <span className="flex items-center gap-1.5 bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg text-xs font-semibold border border-slate-200">
                        <MapPin size={14} /> {t(getBranchName(l.branchId))}
                      </span>
                      <span className="flex items-center gap-1.5 bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg text-xs font-semibold border border-slate-200">
                        <Clock size={14} /> {t('මාස')} {l.termMonths}
                      </span>
                      <span className="flex items-center gap-1.5 bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-lg text-xs font-bold border border-emerald-100">
                        <Banknote size={14} /> {t('රු.')} {l.requestedAmount?.toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end shrink-0 gap-1.5">
                      <button onClick={() => setSelectedLoan(l)} className="px-5 py-2.5 coop-gradient-primary text-white text-sm rounded-xl font-bold shadow-sm hover:shadow-md transition-all active:scale-95 flex items-center gap-2">
                      <Eye size={16} /> {t(`පරීක්ෂා කර අනුමත කරන්න`)}</button>
                      <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1 bg-slate-50 px-2 py-0.5 rounded-md border border-slate-100">
                        <Calendar size={12} />
                        {t('Updated At:')} {l.updatedAt ? new Date(l.updatedAt).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : (l.createdAt ? new Date(l.createdAt).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'N/A')}
                      </span>
                    </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeListTab === 'approved' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
          <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2"><CheckCircle size={16} className="text-emerald-600" /> {t(`අනුමත කළ ණය අයදුම්පත්`)}</h3>
          {approvedLoans.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-6 border border-dashed border-slate-300 rounded-xl">{t(`දැනට අනුමත කළ ණය අයදුම්පත් නොමැත.`)}</p>
          ) : approvedLoans.map(l => {
            const m = members.find(mem => mem.memberId === l.memberId || (mem as any).id === l.memberId || mem.nic === l.applicationData?.nic);
            const rawName = l.applicationData?.applicantName || l.applicationData?.name || l.applicationData?.applicant?.applicantName || l.applicationData?.applicant?.name || m?.nameWithInitials || m?.fullName || m?.fullNameSinhala || '—';
            let displayName = rawName;
            if (rawName !== '—') {
              const parts = rawName.trim().split(/\s+/);
              if (parts.length > 1) {
                const lastName = parts.pop();
                const initials = parts.map((p: string) => p.charAt(0).toUpperCase() + '.').join(' ');
                displayName = `${initials} ${lastName}`;
              }
            }
            const appNumber = (l as any).applicationNumber || l.applicationData?.applicationNumber || l.applicationData?.appNumber || (l as any).loanNumber || (l as any).applicationNo || l.accountNumber || (l.loanId ? `REF-${String(l.loanId).slice(0, 8).toUpperCase()}` : null);

            return (
              <div key={l.loanId} className="mb-4 p-5 border border-slate-200 rounded-xl bg-white hover:border-emerald-300 hover:shadow-md transition-all group">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">{t(`ණය ඉල්ලුම්කරු`)}</p>
                    <p className="text-lg font-bold text-slate-800 mb-3 group-hover:text-emerald-700 transition-colors">
                      {displayName}
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5">
                      {appNumber && (
                        <span className="flex items-center gap-1.5 bg-yellow-50 text-yellow-800 px-2.5 py-1 rounded-lg text-xs font-bold border border-yellow-200">
                          <FileText size={14} /> {appNumber}
                        </span>
                      )}
                      <span className="flex items-center gap-1.5 bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-lg text-xs font-bold border border-indigo-100">
                        <FileText size={14} /> {t(l.loanType?.name || '—')}
                      </span>
                      <span className="flex items-center gap-1.5 bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg text-xs font-semibold border border-slate-200">
                        <MapPin size={14} /> {t(getBranchName(l.branchId))}
                      </span>
                      <span className="flex items-center gap-1.5 bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg text-xs font-semibold border border-slate-200">
                        <Clock size={14} /> {t('මාස')} {l.termMonths}
                      </span>
                      <span className="flex items-center gap-1.5 bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-lg text-xs font-bold border border-emerald-100">
                        <Banknote size={14} /> {t('රු.')} {l.requestedAmount?.toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end shrink-0 gap-1.5">
                      <span className="px-4 py-2 bg-emerald-100 text-emerald-800 rounded-xl font-bold text-sm flex items-center gap-2 border border-emerald-200">
                      <CheckCircle size={16} /> {t(`අනුමත කර ඇත`)}</span>
                      <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1 bg-slate-50 px-2 py-0.5 rounded-md border border-slate-100">
                        <Calendar size={12} />
                        {t('Approved At:')} {l.updatedAt ? new Date(l.updatedAt).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : (l.createdAt ? new Date(l.createdAt).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'N/A')}
                      </span>
                    </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeListTab === 'rejected' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
          <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2"><AlertTriangle size={16} className="text-red-600" /> {t(`ප්‍රතික්ෂේප කළ ණය අයදුම්පත්`)}</h3>
          {rejectedLoans.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-6 border border-dashed border-slate-300 rounded-xl">{t(`ප්‍රතික්ෂේප කළ ණය අයදුම්පත් නොමැත.`)}</p>
          ) : rejectedLoans.map(l => {
            const m = members.find(mem => mem.memberId === l.memberId || (mem as any).id === l.memberId || mem.nic === l.applicationData?.nic);
            const rawName = l.applicationData?.applicantName || l.applicationData?.name || l.applicationData?.applicant?.applicantName || l.applicationData?.applicant?.name || m?.nameWithInitials || m?.fullName || m?.fullNameSinhala || '—';
            let displayName = rawName;
            if (rawName !== '—') {
              const parts = rawName.trim().split(/\s+/);
              if (parts.length > 1) {
                const lastName = parts.pop();
                const initials = parts.map((p: string) => p.charAt(0).toUpperCase() + '.').join(' ');
                displayName = `${initials} ${lastName}`;
              }
            }
            const appNumber = (l as any).applicationNumber || l.applicationData?.applicationNumber || l.applicationData?.appNumber || (l as any).loanNumber || (l as any).applicationNo || l.accountNumber || (l.loanId ? `REF-${String(l.loanId).slice(0, 8).toUpperCase()}` : null);

            return (
              <div key={l.loanId} className="mb-4 p-5 border border-slate-200 rounded-xl bg-white hover:border-red-300 hover:shadow-md transition-all group">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">{t(`ණය ඉල්ලුම්කරු`)}</p>
                    <p className="text-lg font-bold text-slate-800 mb-3 group-hover:text-red-700 transition-colors">
                      {displayName}
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5">
                      {appNumber && (
                        <span className="flex items-center gap-1.5 bg-yellow-50 text-yellow-800 px-2.5 py-1 rounded-lg text-xs font-bold border border-yellow-200">
                          <FileText size={14} /> {appNumber}
                        </span>
                      )}
                      <span className="flex items-center gap-1.5 bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-lg text-xs font-bold border border-indigo-100">
                        <FileText size={14} /> {t(l.loanType?.name || '—')}
                      </span>
                      <span className="flex items-center gap-1.5 bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg text-xs font-semibold border border-slate-200">
                        <MapPin size={14} /> {t(getBranchName(l.branchId))}
                      </span>
                      <span className="flex items-center gap-1.5 bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg text-xs font-semibold border border-slate-200">
                        <Clock size={14} /> {t('මාස')} {l.termMonths}
                      </span>
                      <span className="flex items-center gap-1.5 bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-lg text-xs font-bold border border-emerald-100">
                        <Banknote size={14} /> {t('රු.')} {l.requestedAmount?.toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end shrink-0 gap-1.5">
                      <span className="px-4 py-2 bg-red-100 text-red-800 rounded-xl font-bold text-sm flex items-center gap-2 border border-red-200">
                      <XCircle size={16} /> {t(`ප්‍රතික්ෂේප කර ඇත`)}</span>
                      <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1 bg-slate-50 px-2 py-0.5 rounded-md border border-slate-100">
                        <Calendar size={12} />
                        {t('Rejected At:')} {l.updatedAt ? new Date(l.updatedAt).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : (l.createdAt ? new Date(l.createdAt).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'N/A')}
                      </span>
                    </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function TellerView() {
  const { t } = useLanguage();
  const [amount, setAmount] = useState('');
  const [accNo, setAccNo] = useState('');
  const [txType, setTxType] = useState<'deposit' | 'withdraw'>('deposit');
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [accounts, setAccounts] = useState<AccountService.AccountData[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [activityDate, setActivityDate] = useState<string>(new Date().toLocaleDateString('en-CA'));
  const [loadingActivity, setLoadingActivity] = useState(false);

  const fetchActivities = () => {
    setLoadingActivity(true);
    const branchId = AuthService.getCurrentUser()?.branchId || 1;
    Promise.all([
      AccountService.getBranchActivities(activityDate),
      LoanService.getBranchTransactions(branchId).catch(() => []),
      PawningService.getBranchTransactions(branchId).catch(() => [])
    ]).then(([accActivities, loanTxs, pawnTxs]) => {
      const mappedLoan = loanTxs.map((tx: any) => ({
        id: tx.transactionId,
        type: tx.transactionType,
        amount: tx.amount,
        timestamp: tx.transactionTimestamp,
        reference: tx.reference,
        memberId: tx.processedBy,
        balanceAfter: tx.balanceAfter
      }));
      const mappedPawn = pawnTxs.map((tx: any) => ({
        id: tx.transactionId,
        type: tx.transactionType,
        amount: tx.amount,
        timestamp: tx.transactionTimestamp,
        reference: tx.reference,
        memberId: tx.processedBy,
        balanceAfter: tx.balanceAfter
      }));
      
      let combined = [...accActivities, ...mappedLoan, ...mappedPawn];
      if (activityDate) {
         combined = combined.filter(c => c.timestamp && c.timestamp.startsWith(activityDate));
      }
      combined.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      setActivities(combined);
    }).catch(() => {})
      .finally(() => setLoadingActivity(false));
  };

  useEffect(() => {
    AccountService.getBranchAccounts().then(setAccounts).catch(() => {});
  }, []);

  useEffect(() => {
    fetchActivities();
  }, [activityDate]);

  const handleTx = async () => {
    if (!accNo || !amount) return;
    setLoading(true); setResult(null);
    try {
      const amt = parseFloat(amount);
      const res = txType === 'deposit'
        ? await AccountService.deposit({ accountNumber: accNo, amount: amt })
        : await AccountService.withdraw({ accountNumber: accNo, amount: amt });
      setResult({ ok: true, msg: `✓ ${txType === 'deposit' ? 'Deposited' : 'Withdrawn'} Rs. ${amt.toLocaleString()}. New balance: Rs. ${(res as any).balance?.toLocaleString()}` });
      setAmount(''); setAccNo('');
      AccountService.getBranchAccounts().then(setAccounts).catch(() => {});
      fetchActivities();
    } catch (e: any) {
      setResult({ ok: false, msg: e.response?.data || 'Transaction failed' });
    } finally { setLoading(false); }
  };

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-6">

        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex flex-col h-[400px]">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-semibold text-slate-800 flex items-center gap-2"><Activity size={16} /> Branch Activity Log</h3>
            <input 
              type="date" 
              value={activityDate} 
              onChange={(e) => setActivityDate(e.target.value)}
              className="px-4 py-2 border border-slate-300 rounded-md text-sm font-medium text-slate-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]"
            />
          </div>
          <div className="space-y-3 overflow-y-auto pr-2 flex-1">
            {activities.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-6">No recent activities</p>
            ) : activities.map((act, idx) => {
              let icon = <Activity size={16} />;
              let colorClass = "bg-slate-100 text-slate-600";
              let label = act.type;
              
              if (act.type === 'DEPOSIT') {
                icon = <ArrowDownLeft size={16} />; colorClass = "bg-green-100 text-green-700"; label = "මුදල් තැන්පතුව (Cash Deposit)";
              } else if (act.type === 'WITHDRAWAL') {
                icon = <ArrowUpRight size={16} />; colorClass = "bg-red-100 text-red-700"; label = "මුදල් ආපසු ගැනීම (Cash Withdrawal)";
              } else if (act.type === 'NEW_SAVINGS') {
                icon = <UserPlus size={16} />; colorClass = "bg-blue-100 text-blue-700"; label = "නව ඉතුරුම් ගිණුමක් විවෘත කිරීම (New Savings)";
              } else if (act.type === 'NEW_FD') {
                icon = <Lock size={16} />; colorClass = "bg-purple-100 text-purple-700"; label = "නව ස්ථාවර තැන්පතුවක් විවෘත කිරීම (New FD)";
              } else if (act.type === 'INITIAL_DEPOSIT') {
                icon = <ArrowDownLeft size={16} />; colorClass = "bg-emerald-100 text-emerald-700"; label = "ආරම්භක තැන්පතුව (Initial Deposit)";
              } else if (act.type === 'FD_MATURED') {
                icon = <CheckCircle size={16} />; colorClass = "bg-amber-100 text-amber-700"; label = "ස්ථාවර තැන්පතුවක් කල් පිරීම (FD Matured)";
              } else if (act.type === 'LOAN_DISBURSEMENT') {
                icon = <ArrowUpRight size={16} />; colorClass = "bg-indigo-100 text-indigo-700"; label = "ණය මුදා හැරීම (Loan Disbursement)";
              } else if (act.type === 'LOAN_REPAYMENT') {
                icon = <ArrowDownLeft size={16} />; colorClass = "bg-teal-100 text-teal-700"; label = "ණය වාරික ගෙවීම (Loan Repayment)";
              } else if (act.type === 'PAWN_ISSUE') {
                icon = <ArrowUpRight size={16} />; colorClass = "bg-yellow-100 text-yellow-700"; label = "උකස් අත්තිකාරම් නිකුතුව (Pawn Advance)";
              } else if (act.type === 'PAWN_REPAYMENT') {
                icon = <ArrowDownLeft size={16} />; colorClass = "bg-orange-100 text-orange-700"; label = "උකස් වාරික ගෙවීම (Pawn Repayment)";
              }

              return (<div key={act.id || idx} className="flex items-start gap-3 p-3 rounded-xl border border-slate-100 hover:bg-slate-50 transition" onClick={() => setAccNo(act.reference)}>
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${colorClass}`}>
                    {icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-start">
                      <p className="text-sm font-bold text-slate-800 truncate">{label}</p>
                      <p className="text-sm font-black text-slate-800 whitespace-nowrap">Rs. {Number(act.amount).toLocaleString()}</p>
                    </div>
                    <div className="flex justify-between items-center mt-1">
                      <p className="text-xs font-mono text-slate-500">{act.reference || 'N/A'}</p>
                      <p className="text-[10px] font-semibold text-slate-400">{new Date(act.timestamp).toLocaleString()}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function ValuerView() {
  const { t } = useLanguage();
  const [form, setForm] = useState({ nic: '', grossWeight: '', netWeight: '', purity: '', advanceAmount: '' });
  const interestRate = 13;
  const assessedValue = form.netWeight ? (parseFloat(form.netWeight) * 12000).toFixed(2) : '0.00';
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-4">
        <StatCard icon={Gem}           label="Active Pawn Tickets" value="34"   color="text-yellow-600" />
        <StatCard icon={Award}         label="Gold Assessed Today"  value="6"   color="text-amber-600" />
        <StatCard icon={AlertTriangle} label="Expiring This Week"   value="2"   color="text-red-600" />
      </div>
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 max-w-lg">
        <h3 className="font-semibold text-slate-800 mb-5 flex items-center gap-2"><Gem size={16} className="text-yellow-600" /> Issue New Pawn Ticket</h3>
        <div className="grid grid-cols-2 gap-4">
          {[
            { label: 'Member NIC', key: 'nic', placeholder: '200XXXXXXXX' },
            { label: 'Gross Weight (g)', key: 'grossWeight', placeholder: '5.5' },
            { label: 'Net Weight (g)', key: 'netWeight', placeholder: '5.0' },
            { label: 'Purity (Karat)', key: 'purity', placeholder: '22' },
          ].map(f => (
            <div key={f.key}>
              <label className="block text-xs font-medium text-slate-500 mb-1">{f.label}</label>
              <input value={(form as any)[f.key]} onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))} placeholder={f.placeholder} className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-yellow-400" />
            </div>
          ))}
        </div>
        <div className="mt-4 p-4 bg-yellow-50 rounded-xl border border-yellow-200 grid grid-cols-2 gap-3 text-sm">
          <div><p className="text-slate-500 text-xs">Assessed Value</p><p className="font-bold text-slate-800">Rs. {parseFloat(assessedValue).toLocaleString()}</p></div>
          <div><p className="text-slate-500 text-xs">Interest Rate (p.a.)</p><p className="font-bold text-slate-800">{interestRate}%</p></div>
        </div>
        <div className="mt-4">
          <label className="block text-xs font-medium text-slate-500 mb-1">Advance Amount (Rs.)</label>
          <input value={form.advanceAmount} onChange={e => setForm(p => ({ ...p, advanceAmount: e.target.value }))} placeholder="0.00" className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-yellow-400" />
        </div>
        <button onClick={() => (window as any).showToast('Pawn Ticket issued successfully!')} className="mt-5 w-full py-3 bg-yellow-600 hover:bg-yellow-700 text-white font-semibold rounded-xl transition">Issue Pawn Ticket</button>
      </div>
    </div>
  );
}

function CustomerServiceView({ activeTab, onTabChange, readOnly, confirmDialog, setConfirmDialog }: { activeTab: string, onTabChange?: (tab: string) => void, readOnly?: boolean, confirmDialog: any, setConfirmDialog: any }) {
  const { t, language } = useLanguage();
  const [showOpenAccountForm, setShowOpenAccountForm] = useState(false);
  const [showOpenFdForm, setShowOpenFdForm] = useState(false);
  const [showViewAccount, setShowViewAccount] = useState<{show: boolean, accountId: string|null}>({show: false, accountId: null});
  const [showMemberAccountsModal, setShowMemberAccountsModal] = useState(false);
  const [selectedMemberForAccounts, setSelectedMemberForAccounts] = useState<any>(null);
  const [showInterestModal, setShowInterestModal] = useState(false);
  const [interestModalMonth, setInterestModalMonth] = useState<string>('');
  const user = AuthService.getCurrentUser();
  const navigate = useNavigate();
  const [initialLoading, setInitialLoading] = useState(true);
  const [membersLoading, setMembersLoading] = useState(true);
  const [accountsLoading, setAccountsLoading] = useState(true);
  const loadedSlicesRef = useRef({
    members: false,
    accounts: false,
    savingsTypes: false,
    fds: false,
    loans: false,
    activities: false,
  });
  const [members, setMembers] = useState<AccountService.MemberData[]>([]);

  const getMemberName = (memberId: string, accNo?: string) => {
    const m = members.find(mem => mem.memberId === memberId);
    if (m) {
      if (language === 'si' && m.fullNameSinhala) {
        return m.fullNameSinhala;
      }
      return m.nameWithInitials || m.fullName || m.fullNameSinhala || 'Unknown';
    }
    if (accNo) {
      const acc = accounts.find(a => a.accountNumber === accNo);
      if (acc && acc.childName) return acc.childName + " (Child)";
    }
    return 'Unknown';
  };

  const [accounts, setAccounts] = useState<AccountService.AccountData[]>([]);
  const [loans, setLoans] = useState<LoanService.Loan[]>([]);
  const [loanSearch, setLoanSearch] = useState('');
  const [loanTypeFilterDropdown, setLoanTypeFilterDropdown] = useState<string>('ALL');
  const [loanFilter, setLoanFilter] = useState<'ALL' | 'ACTIVE' | 'PENDING' | 'OVERDUE' | 'COMPLETED'>('ACTIVE');
  const [viewLoan, setViewLoan] = useState<LoanService.Loan | null>(null);
  const [openNoticeOnModal, setOpenNoticeOnModal] = useState(false);
  const [savingsTypes, setSavingsTypes] = useState<AccountService.SavingsAccountType[]>([]);
  const [search, setSearch] = useState('');
  const [ageFilter, setAgeFilter] = useState('ALL');
  const [membersPage, setMembersPage] = useState(1);
  const MEMBERS_PAGE_SIZE = 100;
  const [showRegModal, setShowRegModal] = useState(false);
  const [memberTypeFilter, setMemberTypeFilter] = useState<'ALL' | 'MEMBERS' | 'NON_MEMBERS'>('ALL');
  const [showMemberChoiceModal, setShowMemberChoiceModal] = useState(false);
  const [showAccModal, setShowAccModal] = useState(false);
  const [showLoanModal, setShowLoanModal] = useState(false);
  const [showGlobalSearch, setShowGlobalSearch] = useState(false);
  const [globalSelectedLoan, setGlobalSelectedLoan] = useState<any>(null);
  const [viewAccount, setViewAccount] = useState<AccountService.AccountData | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [loading, setLoading] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [regError, setRegError] = useState('');
  const [accError, setAccError] = useState('');
  const [isChildReg, setIsChildReg] = useState(false);
  const [guardianNic, setGuardianNic] = useState('');
  const [guardianMemberNo, setGuardianMemberNo] = useState('');
  const [guardianSearch, setGuardianSearch] = useState('');
  const [guardianSearchResults, setGuardianSearchResults] = useState<any[]>([]);
  const [showGuardianDropdown, setShowGuardianDropdown] = useState(false);
  const [selectedGuardianData, setSelectedGuardianData] = useState<any>(null);
  const initialFormState: any = { isMember: true, membershipNumber: '', nameWithInitials: '', fullName: '', fullNameSinhala: '', nic: '', dateOfBirth: '', gender: 'MALE', maritalStatus: 'UNMARRIED', address: '', province: '', contactNumber: '', belongsToOtherSociety: false, otherSocietyName: '', numberOfShares: '' as number | string, photographUrl: '', digitalSignatureUrl: '' };
  const [form, setForm] = useState(initialFormState);
  const [editingOriginalForm, setEditingOriginalForm] = useState<any>(null);
  const [confirmModal, setConfirmModal] = useState<{isOpen: boolean, onConfirm: () => void, title: string, message: string}>({isOpen: false, onConfirm: () => {}, title: '', message: ''});
  const [accForm, setAccForm] = useState({ accountType: 'NORMAL', initialDeposit: 1000, childName: '', childBirthCertificate: '', childDateOfBirth: '' });
  const [accCustomerType, setAccCustomerType] = useState<'true' | 'false' | null>(null);
  const [savingsTab, setSavingsTab] = useState<'SOCIETY' | 'NON_SOCIETY'>('SOCIETY');
  const [photoProgress, setPhotoProgress] = useState(0);
  const [signatureProgress, setSignatureProgress] = useState(0);
  
  // Passbook state
  const [showPassbook, setShowPassbook] = useState<string | null>(null);
  const [passbookData, setPassbookData] = useState<{ account: any; transactions: any[]; dailyBalances: any[] } | null>(null);
  const [passbookLoading, setPassbookLoading] = useState(false);

  // Global Transaction state
  const [txAmount, setTxAmount] = useState('');
  const [txAccNo, setTxAccNo] = useState('');
  const [txType, setTxType] = useState<'deposit' | 'withdraw'>('deposit');
  const [txResult, setTxResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [txLoading, setTxLoading] = useState(false);

  // Row Transaction Modal state
  const [rowTxAction, setRowTxAction] = useState<TransactionAction | null>(null);
  const [rowTxAccount, setRowTxAccount] = useState<AccountService.AccountData | null>(null);
  const [viewingFd, setViewingFd] = useState<any>(null);
  const [renewFd, setRenewFd] = useState<any>(null);
  const [monitoringFd, setMonitoringFd] = useState<any>(null);
  const [fixedDeposits, setFixedDeposits] = useState<any[]>([]);
  const [loanLedgers, setLoanLedgers] = useState<any[]>([]);
  const [loanActivityDate, setLoanActivityDate] = useState<string>(new Date().toLocaleDateString('en-CA'));
  const [activities, setActivities] = useState<any[]>([]);
  const [activityDate, setActivityDate] = useState<string>(new Date().toLocaleDateString('en-CA'));
  const [activityDetails, setActivityDetails] = useState<any>(null);
  const [loadingActivity, setLoadingActivity] = useState(false);
  const [fdTypes, setFdTypes] = useState<any[]>([]);
  const [fdSearch, setFdSearch] = useState('');
  const [fdLoading, setFdLoading] = useState(false);
  const [fdCategoryFilter, setFdCategoryFilter] = useState<string>('ALL');
  const [fdStatusFilter, setFdStatusFilter] = useState<'ALL'|'ACTIVE'|'MATURING_SOON'|'MATURED'>('ALL');
  const [alertConfig, setAlertConfig] = useState<{message: string, isSuccess?: boolean} | null>(null);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        (window as any).showToast('File size must be less than 5MB');
        return;
      }
      if (!['image/jpeg', 'image/png'].includes(file.type)) {
        (window as any).showToast('Only JPG and PNG images are allowed');
        return;
      }
      setPhotoProgress(10);
      setForm(p => ({ ...p, photographUrl: '' }));
      
      const interval = setInterval(() => {
        setPhotoProgress(prev => {
          if (prev >= 100) {
            clearInterval(interval);
            return 100;
          }
          return prev + 15;
        });
      }, 50);

      const reader = new FileReader();
      reader.onloadend = () => {
        setTimeout(() => {
          setForm(p => ({ ...p, photographUrl: reader.result as string }));
        }, 500);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSignatureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        (window as any).showToast('File size must be less than 5MB');
        return;
      }
      if (!['image/jpeg', 'image/png'].includes(file.type)) {
        (window as any).showToast('Only JPG and PNG images are allowed');
        return;
      }
      setSignatureProgress(10);
      setForm(p => ({ ...p, digitalSignatureUrl: '' }));
      
      const interval = setInterval(() => {
        setSignatureProgress(prev => {
          if (prev >= 100) {
            clearInterval(interval);
            return 100;
          }
          return prev + 15;
        });
      }, 50);

      const reader = new FileReader();
      reader.onloadend = () => {
        setTimeout(() => {
          setForm(p => ({ ...p, digitalSignatureUrl: reader.result as string }));
        }, 500);
      };
      reader.readAsDataURL(file);
    }
  };

  const fetchActivities = () => {
    setLoadingActivity(true);
    const branchId = AuthService.getCurrentUser()?.branchId || 1;
    Promise.all([
      AccountService.getBranchActivities(activityDate),
      LoanService.getBranchTransactions(branchId).catch(() => []),
      PawningService.getBranchTransactions(branchId).catch(() => [])
    ]).then(([accActivities, loanTxs, pawnTxs]) => {
      const mappedLoan = loanTxs.map((tx: any) => ({
        id: tx.transactionId,
        type: tx.transactionType,
        amount: tx.amount,
        timestamp: tx.transactionTimestamp,
        reference: tx.reference,
        memberId: tx.processedBy,
        balanceAfter: tx.balanceAfter
      }));
      const mappedPawn = pawnTxs.map((tx: any) => ({
        id: tx.transactionId,
        type: tx.transactionType,
        amount: tx.amount,
        timestamp: tx.transactionTimestamp,
        reference: tx.reference,
        memberId: tx.processedBy,
        balanceAfter: tx.balanceAfter
      }));
      
      let combined = [...accActivities, ...mappedLoan, ...mappedPawn];
      if (activityDate) {
         combined = combined.filter(c => c.timestamp && c.timestamp.startsWith(activityDate));
      }
      combined.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      setActivities(combined);
    }).catch(() => {})
      .finally(() => setLoadingActivity(false));
  };

  const loadMembersSlice = () => {
    setMembersLoading(true);
    return AccountService.getBranchMembers()
      .then(setMembers)
      .catch(() => {})
      .finally(() => setMembersLoading(false));
  };

  const loadAccountsSlice = () => {
    setAccountsLoading(true);
    return AccountService.getBranchAccounts()
      .then(setAccounts)
      .catch(() => {})
      .finally(() => setAccountsLoading(false));
  };

  const loadSavingsTypesSlice = () =>
    AccountService.getSavingsAccountTypes().then(setSavingsTypes).catch(() => {});

  const loadFdsSlice = () => {
    setFdLoading(true);
    return Promise.all([
      AccountService.getFixedDepositTypes().then(setFdTypes).catch(() => {}),
      AccountService.getFixedDeposits().then(setFixedDeposits).catch(() => {}),
    ]).finally(() => setFdLoading(false));
  };

  const loadLoansSlice = () =>
    Promise.all([
      LoanService.getLoans().then(setLoans).catch(() => {}),
      LoanService.getBranchLedger(AuthService.getCurrentUser()?.branchId || 1).then(setLoanLedgers).catch(() => {}),
    ]);

  useEffect(() => {
    if (activeTab === 'transactions') {
      loadedSlicesRef.current.activities = true;
      fetchActivities();
    }
  }, [activityDate, activeTab]);

  useEffect(() => {
    const loaded = loadedSlicesRef.current;
    const needMembers = ['members', 'savings', 'fds', 'loans', 'customer-loans', 'handovers', 'summary-ledger'].includes(activeTab);
    const needAccounts = ['members', 'savings', 'fds', 'loans', 'customer-loans'].includes(activeTab);

    if (needMembers && !loaded.members) {
      loaded.members = true;
      loadMembersSlice();
    }
    if (needAccounts && !loaded.accounts) {
      loaded.accounts = true;
      loadAccountsSlice();
    }
    if (activeTab === 'savings' && !loaded.savingsTypes) {
      loaded.savingsTypes = true;
      loadSavingsTypesSlice();
    }
    if (activeTab === 'fds' && !loaded.fds) {
      loaded.fds = true;
      loadFdsSlice();
    }
    if (['loans', 'customer-loans', 'handovers'].includes(activeTab) && !loaded.loans) {
      loaded.loans = true;
      loadLoansSlice();
    }
    setInitialLoading(false);
  }, [activeTab]);

  const fetchData = () => {
    invalidateCache('branch:');
    const loaded = loadedSlicesRef.current;
    if (loaded.members) loadMembersSlice();
    if (loaded.accounts) loadAccountsSlice();
    if (loaded.savingsTypes) loadSavingsTypesSlice();
    if (loaded.fds) loadFdsSlice();
    if (loaded.loans) loadLoansSlice();
    if (loaded.activities) fetchActivities();
    setInitialLoading(false);
  };

  const handleGuardianSearch = (q: string) => {
    setGuardianSearch(q);
    if (!q) {
      setShowGuardianDropdown(false);
      return;
    }
    const res = members.filter(m => 
      (m.nic && m.nic.toLowerCase().includes(q.toLowerCase())) || 
      (m.fullName && m.fullName.toLowerCase().includes(q.toLowerCase())) || 
      (m.nameWithInitials && m.nameWithInitials.toLowerCase().includes(q.toLowerCase())) ||
      (m.fullNameSinhala && m.fullNameSinhala.toLowerCase().includes(q.toLowerCase())) ||
      (m.membershipNumber && m.membershipNumber.toLowerCase().includes(q.toLowerCase()))
    );
    setGuardianSearchResults(res);
    setShowGuardianDropdown(true);
  };

  const selectGuardian = (m: any) => {
    setGuardianNic(m.nic);
    setGuardianMemberNo(m.membershipNumber || '');
    setGuardianSearch(m.nameWithInitials || m.fullName);
    setSelectedGuardianData(m);
    setShowGuardianDropdown(false);
  };

  const isNonMembersTab = false;
  const displayedMembers = members.filter(m => {
    if (memberTypeFilter === 'MEMBERS') return m.isMember !== false;
    if (memberTypeFilter === 'NON_MEMBERS') return m.isMember === false;
    return true;
  });
  const filtered = members.filter(m => {
    const matchesSearch = search ? (
      (m.fullName && m.fullName.toLowerCase().includes(search.toLowerCase())) ||
      (m.nameWithInitials && m.nameWithInitials.toLowerCase().includes(search.toLowerCase())) ||
      (m.fullNameSinhala && m.fullNameSinhala.toLowerCase().includes(search.toLowerCase())) ||
      (m.nic && m.nic.toLowerCase().includes(search.toLowerCase())) ||
      (m.membershipNumber && m.membershipNumber.toLowerCase().includes(search.toLowerCase()))
    ) : true;
    
    let matchesType = true;
    if (memberTypeFilter === 'MEMBERS') matchesType = m.isMember !== false;
    if (memberTypeFilter === 'NON_MEMBERS') matchesType = m.isMember === false;
    
    let isMatch = matchesSearch && matchesType;
    
    if (ageFilter !== 'ALL') {
      const ageCat = m.ageCategory || 'ADULT';
      isMatch = isMatch && ageCat === ageFilter;
    }
    
    return isMatch;
  });

  const hasFormChanged = !(form as any).memberId || JSON.stringify(form) !== JSON.stringify(editingOriginalForm);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault(); 
    
    // Manual validation
    if (!form.membershipNumber || !form.nic || !form.nameWithInitials || !form.fullName || !form.dateOfBirth || !form.address || !form.contactNumber) {
        setRegError("කරුණාකර සියලුම අනිවාර්ය තොරතුරු (තරුව * සලකුණු කර ඇති) සම්පූර්ණ කරන්න.");
        return;
    }
    if (isChildReg && !selectedGuardianData && !guardianNic) {
        setRegError("කරුණාකර භාරකරුගේ ජා.හැ.ප අංකය (Guardian NIC) ඇතුළත් කරන්න.");
        return;
    }

    if ((form as any).memberId) {
      setConfirmModal({
        isOpen: true,
        title: "තහවුරු කරන්න",
        message: "ඔබට මෙම සාමාජික තොරතුරු යාවත්කාලීන කිරීමට අවශ්‍ය බව සහතිකද?",
        onConfirm: processRegistration
      });
      return;
    }
    processRegistration();
  };

  const processRegistration = async () => {
    setConfirmModal(prev => ({ ...prev, isOpen: false }));
    setRegError(''); setLoading(true);
    try {
      const sharePrice = Number(localStorage.getItem('SYS_SHARE_PRICE')) || 100.0;
      const numShares = Number(form.numberOfShares) || 0;
      const payload = { 
        ...form, 
        numberOfShares: numShares,
        shareAmount: numShares * sharePrice,
        ageCategory: isChildReg ? 'CHILD' : 'ADULT',
        guardianNic: isChildReg ? guardianNic : null,
        guardianMemberNo: isChildReg ? guardianMemberNo : null
      };
      await AccountService.registerMember(payload as any);
      setShowRegModal(false);
      setForm(initialFormState);
      fetchData();
      (window as any).showToast?.((form as any).memberId ? 'සාමාජික තොරතුරු සාර්ථකව යාවත්කාලීන කරන ලදී! (Successfully updated!)' : 'නව සාමාජිකයා සාර්ථකව ලියාපදිංචි කරන ලදී! (Successfully registered!)', 'success');
    } catch (err: any) {
      const data = err.response?.data;
      const msg = data?.message || data?.error || (typeof data === 'string' ? data : 'Registration failed. Check details.');
      setRegError(msg);
    } finally { setLoading(false); }
  };

  const handleOpenAccount = async (e: React.FormEvent) => {
    e.preventDefault(); setAccError(''); setLoading(true);
    try {
      await AccountService.openAccount({ memberId: selectedMemberId, ...accForm });
      setShowAccModal(false);
      setAccCustomerType(null);
      fetchData();
      (window as any).showToast?.('නව ගිණුම සාර්ථකව ආරම්භ කරන ලදී! (Account opened successfully!)', 'success');
    } catch (err: any) {
      setAccError(err.response?.data || 'Failed to open account');
    } finally { setLoading(false); }
  };

  const handleViewPassbook = async (accountId: string) => {
    setShowPassbook(accountId);
    setPassbookLoading(true);
    setPassbookData(null);
    try {
      const data = await AccountService.getPassbook(accountId);
      setPassbookData(data);
    } catch (err) {
      console.error('Failed to fetch passbook:', err);
    } finally {
      setPassbookLoading(false);
    }
  };

  const handleViewActivity = async (act: any) => {
    setLoadingActivity(true);
    try {
      let details: any = {};
      let memberName = 'Unknown';

      if (act.type === 'LOAN_DISBURSEMENT' || act.type === 'LOAN_REPAYMENT') {
        const loansList = await LoanService.getLoans();
        const loan = loansList.find((l: any) => l.accountNumber === act.reference || l.applicationNumber === act.reference || l.loanNumber === act.reference || l.loanId === act.reference);
        if (loan) {
          details.transactionId = act.id;
          details.accountNumber = loan.accountNumber || (loan as any).applicationNumber || (loan as any).loanNumber || loan.loanId;
          details.amount = act.amount;
          details.balanceAfter = act.balanceAfter;
          details.memberId = loan.memberId;
          details.branchId = loan.branchId;
          details.timestamp = act.timestamp;
          if (loan.memberId) {
            const member = await AccountService.getMemberById(loan.memberId);
            memberName = language === 'si' && member.fullNameSinhala ? member.fullNameSinhala : (member.fullName || 'Unknown');
          }
        }
      } else if (act.type === 'PAWN_ISSUE' || act.type === 'PAWN_REPAYMENT') {
        const ticketsList = await PawningService.getAllTickets();
        const ticket = ticketsList.find(t => String(t.ticketNumber) === String(act.reference));
        if (ticket) {
          details.transactionId = act.id;
          details.accountNumber = ticket.ticketNumber;
          details.amount = act.amount;
          details.balanceAfter = act.balanceAfter;
          details.memberId = ticket.memberId;
          details.branchId = ticket.branchId;
          details.timestamp = act.timestamp;
          if (ticket.memberId) {
            const member = await AccountService.getMemberById(ticket.memberId);
            memberName = language === 'si' && member.fullNameSinhala ? member.fullNameSinhala : (member.fullName || 'Unknown');
          }
        }
      } else {
        details = await AccountService.getActivityDetails(act.type, act.id);
        if (details.memberId) {
          try {
            const member = await AccountService.getMemberById(details.memberId);
            if (language === 'si' && member.fullNameSinhala) {
              memberName = member.fullNameSinhala;
            } else {
              memberName = member.fullName || member.fullNameSinhala || 'Unknown';
            }
          } catch (e) {
            if (details.accountNumber) {
              const acc = accounts.find(a => a.accountNumber === details.accountNumber);
              if (acc && acc.childName) memberName = acc.childName + " (Child)";
            }
          }
        }
      }

      setActivityDetails({ ...act, ...details, _type: act.type, _memberName: memberName });
    } catch (e) {
      console.error('Failed to view activity details:', e);
      (window as any).showToast("Failed to fetch activity details");
    } finally {
      setLoadingActivity(false);
    }
  }

  const totalBranchBalance = accounts.reduce((s, a) => s + (Number(a.balance) || 0), 0);

  const accountCountMap = useMemo(() => {
    const map = new Map<string, number>();
    const add = (id?: string) => {
      if (!id) return;
      map.set(id, (map.get(id) || 0) + 1);
    };
    accounts.forEach(a => add(a.memberId));
    fixedDeposits.forEach(f => add(f.memberId));
    loans.forEach(l => add(l.memberId));
    return map;
  }, [accounts, fixedDeposits, loans]);

  const getAccountCount = (memberId?: string) => (memberId ? (accountCountMap.get(memberId) || 0) : 0);

  useEffect(() => {
    setMembersPage(1);
  }, [search, memberTypeFilter, ageFilter]);

  const filteredAccounts = accounts.filter(a => {
    const normalize = (str: string) => (str || '').replace(/\s+/g, '').toLowerCase();
    const searchNorm = normalize(search);
    
    const accNoNorm = normalize(a.accountNumber);
    const nameNorm = normalize(getMemberName(a.memberId, a.accountNumber));
    
    const matchesSearch = accNoNorm.includes(searchNorm) || nameNorm.includes(searchNorm);

    const isSociety = a.isSocietyMember !== false; 
    const matchesTab = savingsTab === 'SOCIETY' ? isSociety : !isSociety;
    return matchesSearch && matchesTab;
  });

  if (initialLoading) return <LoadingOverlay />;

  if (activeTab === 'handovers') {
    return <FieldHandoversView members={members} loans={loans} />;
  }

  if (activeTab === 'overview') {
    return (
      <div className="bg-white rounded-2xl p-12 shadow-sm border border-slate-100 flex flex-col items-center justify-center text-center">
        <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mb-6 text-slate-400">
          <LayoutDashboard size={40} />
        </div>
        <h3 className="text-2xl font-bold text-slate-800 mb-2">Senior Officer Overview</h3>
        <p className="text-slate-500">Welcome to your dashboard. Use the sidebar to manage members and financial accounts.</p>
      </div>
    );
  }

  if (activeTab === 'gl') {
    const currentUser = AuthService.getCurrentUser();
    return <LedgerView branchId={currentUser?.branchId || 1} />;
  }

  if (activeTab === 'summary-ledger') {
    const currentUser = AuthService.getCurrentUser();
    return <SummaryLedgerView branchId={currentUser?.branchId || 1} members={members} />;
  }

  if (activeTab === 'vault-cash') {
    const currentUser = AuthService.getCurrentUser();
    return <VaultCashView branchId={currentUser?.branchId || 1} />;
  }

  if (activeTab === 'fds') {
    const today = new Date();
    const thirtyDaysLater = new Date();
    thirtyDaysLater.setDate(today.getDate() + 30);

    const getMemberName = (memberId: string) => {
      const m = members.find(mem => mem.memberId === memberId);
      return m ? (m.nameWithInitials || m.fullName || m.fullNameSinhala || 'Unknown') : 'Unknown';
    };

    const getFdCategoryId = (fd: any): string => {
      const typeObj = fdTypes.find(t => t.id === fd.typeId || t.id === fd.fdTypeId);
      if (typeObj) {
        return typeObj.id.toString();
      }
      
      // Fallback
      const num = fd.termMonths || 0;
      const rate = Number(fd.interestRate);
      if (rate >= 12) return 'SENIOR';
      if (num <= 3 && rate === 0) return 'CHILD';
      return 'NORMAL';
    };
    
    const getBaseCategoryName = (rawName: string) => {
      if (!rawName) return '';
      return rawName.split(' - ')[0].trim();
    };

    const getShortCategoryName = (baseName: string) => {
      if (!baseName) return '';
      return baseName.replace(/ ස්ථාවර තැන්පතු$/, '').replace(/ තැන්පතු$/, '').trim();
    };

    const getFdCategoryName = (fd: any): string => {
      const typeObj = fdTypes.find(t => t.id === fd.typeId || t.id === fd.fdTypeId);
      if (typeObj) {
        return typeObj.nameSinhala || typeObj.name;
      }
      const num = fd.termMonths || 0;
      const rate = Number(fd.interestRate);
      if (rate >= 12) return 'ජ්‍යෙෂ්ඨ පුරවැසි තැන්පතු';
      if (num <= 3 && rate === 0) return 'ළමා ස්ථාවර තැන්පතු';
      return 'සාමාන්‍ය ස්ථාවර තැන්පතු';
    };

    const getFdStatus = (fd: any): string => {
      if (fd.status && fd.status !== 'ACTIVE') return fd.status;
      const maturity = new Date(fd.maturityDate);
      if (maturity <= today) return 'MATURED';
      if (maturity <= thirtyDaysLater) return 'MATURING_SOON';
      return 'ACTIVE';
    };

    const filteredFDs = fixedDeposits.filter(fd => {
      const name = getMemberName(fd.memberId);
      const status = getFdStatus(fd);
      const rawCategoryLabel = getFdCategoryName(fd);
      const baseCategoryName = getBaseCategoryName(rawCategoryLabel);
      const matchSearch = (fd.fdNumber || '').toLowerCase().includes(fdSearch.toLowerCase()) || name.toLowerCase().includes(fdSearch.toLowerCase());
      const matchCategory = fdCategoryFilter === 'ALL' || baseCategoryName === fdCategoryFilter;
      const matchStatus = fdStatusFilter === 'ALL' || status === fdStatusFilter;
      return matchSearch && matchCategory && matchStatus;
    });

    const totalPrincipal = fixedDeposits.reduce((sum, fd) => sum + Number(fd.principalAmount || 0), 0);
    const activeCount = fixedDeposits.filter(fd => {
      const status = getFdStatus(fd);
      return status === 'ACTIVE' || status === 'MATURING_SOON';
    }).length;
    const maturingSoonCount = fixedDeposits.filter(fd => getFdStatus(fd) === 'MATURING_SOON').length;
    const maturedCount = fixedDeposits.filter(fd => getFdStatus(fd) === 'MATURED').length;
    const closedCount = fixedDeposits.filter(fd => getFdStatus(fd) === 'CLOSED').length;

    return (
      <div className="space-y-4">
        {/* Header bar */}
        <div className="coop-gradient-primary rounded-xl p-4 text-white flex flex-col md:flex-row items-center justify-between gap-3 shadow-md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/15 rounded-lg flex items-center justify-center shadow-inner">
              <Lock size={20} className="text-white" />
            </div>
            <div>
              <h3 className="text-lg font-black tracking-tight">{t(`ස්ථාවර තැන්පතු (Fixed Deposits)`)}</h3>
              <p className="text-white/80 text-[11px] font-medium mt-0.5">{t(`කාලීන තැන්පතු කළමනාකරණය`)}</p>
            </div>
          </div>
          {!readOnly && (
            <button
              onClick={() => setShowOpenFdForm(true)}
              className="flex items-center gap-2 bg-white hover:bg-[#FDF2F8] text-[#780B46] px-4 py-2 rounded-lg text-sm font-bold shadow-sm transition-all hover:-translate-y-0.5 whitespace-nowrap"
            >
              <Lock size={14} /> {t(`නව ගිණුමක් අරඹන්න`)}</button>
          )}
        </div>

        {/* Stat cards */}
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="bg-white rounded-xl p-4 border border-[#EBDCE5]/70 shadow-sm">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">{t(`මුළු ගිණුම්`)}</p>
            <p className="text-2xl font-black text-slate-800">{fixedDeposits.length}</p>
            <p className="text-[10px] text-slate-400 mt-0.5">{t(`සියලු ගිණුම්`)}</p>
          </div>
          <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-100 shadow-sm">
            <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider mb-0.5">{t(`සක්‍රීය ගිණුම්`)}</p>
            <p className="text-2xl font-black text-emerald-700">{activeCount}</p>
            <p className="text-[10px] text-emerald-500 mt-0.5">{t(`දැනට ක්‍රියාකාරී`)}</p>
          </div>
          <div className="bg-white rounded-xl p-4 border border-[#EBDCE5]/70 shadow-sm">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">{t(`තැන්පතු මුදල`)}</p>
            <p className="text-xl font-black text-[#880E4F]">Rs. {totalPrincipal.toLocaleString('en-US', {minimumFractionDigits: 2})}</p>
            <p className="text-[10px] text-slate-400 mt-0.5">{t(`සියලු තැන්පතු එකතුව`)}</p>
          </div>
          <div className="bg-amber-50 rounded-xl p-4 border border-amber-100 shadow-sm">
            <p className="text-[10px] font-bold text-amber-500 uppercase tracking-wider mb-0.5">{t(`කල් පිරීමට නියමිත`)}</p>
            <p className="text-2xl font-black text-amber-600">{maturingSoonCount}</p>
            <p className="text-[10px] text-amber-400 mt-0.5">{t(`දින 30 ඇතුලත`)}</p>
          </div>
          <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 shadow-sm">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">{t(`කල් පිරුණු`)}</p>
            <p className="text-2xl font-black text-slate-600">{maturedCount}</p>
          </div>
          <div className="bg-rose-50 rounded-xl p-4 border border-rose-100 shadow-sm">
            <p className="text-[10px] font-bold text-rose-500 uppercase tracking-wider mb-0.5">{t(`වසා දැමූ`)}</p>
            <p className="text-2xl font-black text-rose-600">{closedCount}</p>
            <p className="text-[10px] text-rose-400 mt-0.5">{t(`වසා දැමූ ගිණුම්`)}</p>
          </div>
        </div>

        {/* Data Table */}
        <div className="bg-white rounded-2xl shadow-md border border-[#EBDCE5]/80 overflow-hidden">
          {/* Toolbar */}
          <div className="p-4 border-b border-slate-100 flex flex-col gap-3">
            {/* Search - full width row */}
            <div className="relative w-full">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={fdSearch}
                onChange={e => setFdSearch(e.target.value)}
                placeholder={t(`ගිණුම් අංකය හො නම සොයන්න...`)}
                className="w-full pl-9 pr-4 py-2.5 border border-slate-200 bg-slate-50 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 focus:border-[#880E4F] transition-all"
              />
            </div>

            {/* Dropdowns row */}
            <div className="flex flex-wrap items-center gap-3">
              {/* Category dropdown */}
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-500 uppercase whitespace-nowrap">{t(`වර්ගය:`)}</label>
                <select
                  value={fdCategoryFilter}
                  onChange={e => setFdCategoryFilter(e.target.value)}
                  className="px-3 py-2 border border-slate-200 bg-slate-50 rounded-xl text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 transition-all cursor-pointer"
                >
                  <option value="ALL">{t(`සියල්ල`)}</option>
                  {Array.from(new Set([
                    ...fdTypes.map((t: any) => getBaseCategoryName(t.nameSinhala || t.name || '')),
                    ...fixedDeposits.map((fd: any) => getBaseCategoryName(getFdCategoryName(fd) || ''))
                  ].filter(n => n))).sort((a, b) => a.localeCompare(b)).map((name: string) => (
                    <option key={`cat-${name}`} value={name}>{name}</option>
                  ))}
                  
                  {/* Fallback options if fdTypes is empty or missing these */}
                  {fdTypes.length === 0 && (
                    <>
                      <option value="සාමාන්‍ය">{t(`සාමාන්‍ය ස්ථාවර තැන්පතු`)}</option>
                      <option value="ජ්‍යෙෂ්ඨ">{t(`ජ්‍යෙෂ්ඨ පුරවැසි තැන්පතු`)}</option>
                      <option value="ළමා">{t(`ළමා ස්ථාවර තැන්පතු`)}</option>
                    </>
                  )}
                </select>
              </div>

              {/* Status dropdown */}
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-500 uppercase whitespace-nowrap">{t(`වර්තමාන තත්වය:`)}</label>
                <select
                  value={fdStatusFilter}
                  onChange={e => setFdStatusFilter(e.target.value as any)}
                  className="px-3 py-2 border border-slate-200 bg-slate-50 rounded-xl text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 transition-all cursor-pointer"
                >
                  <option value="ALL">{t(`සියල්ල`)}</option>
                  <option value="ACTIVE">{t(`ක්‍රියාත්මක`)}</option>
                  <option value="MATURING_SOON">{t(`කල් පිරීමට නියමිත`)}</option>
                  <option value="MATURED">{t(`කල් පිරුණු`)}</option>
                  <option value="CLOSED">{t(`වසා ඇති / නිදහස් කළ`)}</option>
                </select>
              </div>

              <p className="ml-auto text-xs text-slate-400">{t(`පෙන්වන්නේ`)}<span className="font-bold text-slate-700">{filteredFDs.length}</span> / {fixedDeposits.length} {t(`ගිණුම්`)}</p>
            </div>
          </div>

        <div className="border border-slate-200 rounded-xl overflow-x-auto bg-white shadow-sm">
          <table className="w-full text-sm border-collapse min-w-[800px]">
            <thead className="bg-slate-100 border-b-2 border-slate-200">
              <tr>
                <th className="px-3 py-3 border-r border-slate-200 text-left text-[11px] font-bold text-slate-600 uppercase tracking-widest">{t(`ගිණුම්`)}<br/>{t(`අංකය`)}</th>
                <th className="px-3 py-3 border-r border-slate-200 text-left text-[11px] font-bold text-slate-600 uppercase tracking-widest">{t(`තැන්පත්කරු`)}</th>
                <th className="px-3 py-3 border-r border-slate-200 text-center text-[11px] font-bold text-slate-600 uppercase tracking-widest whitespace-nowrap">{t(`වර්ගය`)}</th>
                <th className="px-3 py-3 border-r border-slate-200 text-right text-[11px] font-bold text-slate-600 uppercase tracking-widest whitespace-nowrap">{t(`තැන්පතු මුදල (Rs.)`)}</th>
                <th className="px-3 py-3 border-r border-slate-200 text-center text-[11px] font-bold text-slate-600 uppercase tracking-widest">{t(`කාලය /`)}<br/>{t(`පොළිය`)}</th>
                <th className="px-3 py-3 border-r border-slate-200 text-center text-[11px] font-bold text-slate-600 uppercase tracking-widest whitespace-nowrap">{t(`කල් පිරීමේ දිනය`)}</th>
                <th className="px-3 py-3 border-r border-slate-200 text-center text-[11px] font-bold text-slate-600 uppercase tracking-widest whitespace-nowrap">{t(`තත්ත්වය`)}</th>
                <th className="px-3 py-3 text-center text-[11px] font-bold text-slate-600 uppercase tracking-widest">{t(`ක්‍රියාකාරකම්`)}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {fdLoading ? (
                <tr><td colSpan={8} className="px-3 py-12 text-center"><div className="flex flex-col items-center gap-2 text-slate-400"><div className="w-8 h-8 border-2 border-slate-300 border-t-[#880E4F] rounded-full animate-spin"></div><span className="text-sm">Loading...</span></div></td></tr>
              ) : filteredFDs.length === 0 ? (
                <tr><td colSpan={8} className="px-3 py-12 text-center text-slate-400">
                  <Lock size={28} className="mx-auto mb-2 opacity-30" />
                  <p className="font-semibold">{fdSearch || fdCategoryFilter !== 'ALL' || fdStatusFilter !== 'ALL' ? 'ගැලපෙන ස්ථාවර තැන්පතු කිසිවක් හමුවුණේ නැත.' : 'කිසිදු ස්ථාවර තැන්පතු ගිණුමක් හමුවුණේ නැත.'}</p>
                </td></tr>
              ) : filteredFDs.map((fd, i) => {
                const status = getFdStatus(fd);
                const maturityDate = new Date(fd.maturityDate);
                const daysLeft = Math.ceil((maturityDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                const categoryId = getFdCategoryId(fd);
                const rawCategoryLabel = getFdCategoryName(fd);
                const baseCategoryName = getBaseCategoryName(rawCategoryLabel);
                const categoryLabel = getShortCategoryName(baseCategoryName);
                
                let categoryStyle = 'bg-[#FDF2F8] text-[#880E4F] border-[#EBDCE5]';
                if (categoryId === 'SENIOR' || categoryLabel?.includes('ජ්‍යෙෂ්ඨ')) {
                  categoryStyle = 'bg-violet-50 text-violet-700 border-violet-200';
                } else if (categoryId === 'CHILD' || categoryLabel?.includes('ළමා')) {
                  categoryStyle = 'bg-pink-50 text-pink-700 border-pink-200';
                } else if (categoryLabel?.includes('සමරුම්') || categoryLabel?.includes('Centenary')) {
                  categoryStyle = 'bg-amber-50 text-amber-700 border-amber-200';
                }
                return (
                  <tr key={i} className="hover:bg-[#FDF7FA]/60 transition-colors group">
                    <td className="px-3 py-3 border-r border-slate-100">
                      <span className="font-mono font-bold text-[#880E4F] bg-[#FDF2F8] border border-[#EBDCE5] px-2 py-1 rounded-lg text-[11px]">{fd.fdNumber}</span>
                    </td>
                    <td className="px-3 py-3 border-r border-slate-100 min-w-[200px]">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full coop-gradient-primary flex items-center justify-center text-white font-bold text-xs flex-shrink-0 shadow-sm">
                          {getMemberName(fd.memberId).charAt(0)}
                        </div>
                        <span className="font-bold text-slate-800 text-sm whitespace-normal">{getMemberName(fd.memberId)}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-center border-r border-slate-100 max-w-[200px]">
                      <span className={`text-[10px] px-2 py-1 rounded-full font-bold border inline-block leading-tight ${categoryStyle}`}>{t(categoryLabel)}</span>
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap border-r border-slate-100">
                      <span className="font-mono font-black text-slate-800 text-sm">Rs. {Number(fd.principalAmount).toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                    </td>
                    <td className="px-3 py-3 text-center whitespace-nowrap border-r border-slate-100">
                      <span className="block font-bold text-slate-700 text-xs">{fd.termMonths} {t(`මාස`)}</span>
                      <span className="text-[10px] font-bold text-[#343194]">{Number(fd.interestRate).toFixed(2)}% {t(`(වා.පො.)`)}</span>
                    </td>
                    <td className="px-3 py-3 text-center whitespace-nowrap border-r border-slate-100">
                      <span className="block font-medium text-slate-700 text-xs">{fd.maturityDate}</span>
                      {daysLeft > 0 && daysLeft <= 60 && (
                        <span className="text-[10px] font-bold text-amber-500">{t(`දින`)} {daysLeft} {t(`කින් කල්පිරේ`)}</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-center whitespace-nowrap border-r border-slate-100">
                      <span className={`text-[10px] px-2 py-1 rounded-full font-bold uppercase tracking-wider border ${
                        status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                        status === 'MATURING_SOON' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                        status === 'INACTIVE' ? 'bg-orange-50 text-orange-700 border-orange-200' :
                        status === 'CLOSED' ? 'bg-red-50 text-red-700 border-red-200' :
                        'bg-slate-100 text-slate-600 border-slate-200'
                      }`}>
                        {status === 'ACTIVE' ? t('ක්‍රියාකාරී') : status === 'MATURING_SOON' ? t('කල් පිරීමට ආසන්නයි') : status === 'INACTIVE' ? t('අක්‍රියයි') : status === 'CLOSED' ? t('වසා ඇත') : t('කල් පිරී ඇත')}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-2">
                        <button onClick={() => setViewingFd(fd)} className="px-3 py-1.5 rounded-lg text-xs font-bold text-[#880E4F] bg-[#FDF2F8] hover:bg-[#FCE7F3] transition-colors border border-[#EBDCE5] shadow-sm">{t(`බලන්න`)}</button>
                        {!readOnly && (
                          <>

                            <button onClick={() => setMonitoringFd(fd)} className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 transition-colors flex items-center gap-1 border border-slate-300 shadow-sm"><Activity size={13} className="text-slate-500" /><span>{t(`තත්වය`)}</span></button>
                            <button 
                              onClick={() => { 
                                setConfirmDialog({ 
                                  isOpen: true, 
                                  title: fd.status === 'ACTIVE' || !fd.status ? 'ස්ථාවර තැන්පතුව අක්‍රිය කරන්නද?' : 'ස්ථාවර තැන්පතුව සක්‍රිය කරන්නද?', 
                                  message: `මෙම ස්ථාවර තැන්පතුව ${(fd.status === 'ACTIVE' || !fd.status) ? 'අක්‍රිය' : 'සක්‍රිය'} කිරීමට ඔබ ස්ථිරද?`, 
                                  variant: (fd.status === 'ACTIVE' || !fd.status) ? 'warning' : 'info', 
                                  onConfirm: () => { 
                                    AccountService.updateFixedDepositStatus(fd.fdId, (fd.status === 'ACTIVE' || !fd.status) ? 'INACTIVE' : 'ACTIVE')
                                      .then(() => { 
                                        setAlertConfig({message: 'තත්වය සාර්ථකව වෙනස් කරන ලදී', isSuccess: true}); 
                                        fetchData(); 
                                      })
                                      .catch(err => setAlertConfig({message: 'තත්වය වෙනස් කිරීම අසාර්ථකයි'})); 
                                    setConfirmDialog(d => ({ ...d, isOpen: false })); 
                                  } 
                                }); 
                              }} 
                              className={`px-2.5 py-1.5 rounded-lg transition-colors flex items-center justify-center border shadow-sm ${(fd.status === 'ACTIVE' || !fd.status) ? 'text-orange-600 bg-orange-50 hover:bg-orange-100 border-orange-200' : 'text-emerald-600 bg-emerald-50 hover:bg-emerald-100 border-emerald-200'}`}
                              title={(fd.status === 'ACTIVE' || !fd.status) ? 'Deactivate' : 'Activate'}
                            >
                              <Power size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </div>

        {/* Row Transaction Modal */}
        {rowTxAction && (
          <TransactionModal 
            accountId={rowTxAccount?.accountId || ''}
            accountNumber={rowTxAccount?.accountNumber || ''}
            accountType={rowTxAccount?.accountType || ''}
            balance={Number(rowTxAccount?.balance || 0)}
            accountHolder={rowTxAccount?.childName || members.find(m => m.memberId === rowTxAccount?.memberId)?.nameWithInitials || members.find(m => m.memberId === rowTxAccount?.memberId)?.fullNameSinhala || 'N/A'}
            action={rowTxAction}
            allAccounts={accounts}
            members={members}
            isMatured={rowTxAccount?.isMatured}
            linkedSavingsAccount={(rowTxAccount as any)?.linkedSavingsAccount}
            memberId={(rowTxAccount as any)?.memberId}
            penaltyAmount={(rowTxAccount as any)?.penaltyAmount}
            principalAmount={(rowTxAccount as any)?.principalAmount}
            onClose={() => { setRowTxAction(null); setRowTxAccount(null); }}
            onSuccess={() => {
              setRowTxAction(null); setRowTxAccount(null);
              // Refresh accounts
              fetchData();
            }}
          />
        )}

        {/* FD View Modal */}
        {viewingFd && (
          <FdViewModal 
            fd={viewingFd} 
            members={members}
            savingsAccounts={accounts}
            onClose={() => setViewingFd(null)} 
          />
        )}

        {/* FD Monitor Modal */}
        {monitoringFd && (
          <FdMonitorModal 
            fd={monitoringFd} 
            memberName={getMemberName(monitoringFd.memberId)}
            onClose={() => setMonitoringFd(null)}
            onRelease={(isMatured, releaseAmount, penaltyAmount, principalAmount) => {
              setMonitoringFd(null);
              const linkedAcc = accounts.find(a => a.accountId === monitoringFd.linkedSavingsAccountId);
              setRowTxAccount({ accountId: monitoringFd.fdId, accountNumber: monitoringFd.fdNumber, accountType: 'FIXED_DEPOSIT', balance: releaseAmount, memberId: monitoringFd.memberId, childName: '', isMatured, linkedSavingsAccount: linkedAcc ? linkedAcc.accountNumber : 'Not Linked', penaltyAmount, principalAmount } as any);
              setRowTxAction('CLOSE_FD');
            }}
            onRenew={() => {
              setMonitoringFd(null);
              setRenewFd(monitoringFd);
            }}
          />
        )}

        {/* FD Renew Modal */}
        {renewFd && (
          <RenewFixedDepositModal
            fd={renewFd}
            onClose={() => setRenewFd(null)}
            onSuccess={() => {
              setRenewFd(null);
              setAlertConfig({message: 'ස්ථාවර තැන්පතුව සාර්ථකව අලුත් කරන ලදී!', isSuccess: true});
              fetchData();
            }}
          />
        )}

        {/* Modal for Open FD */}
        {showOpenFdForm && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
            <div className="w-full my-8">
              <OpenFixedDepositForm onClose={() => { setShowOpenFdForm(false); fetchData(); }} />
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'pawning_approvals') {
    return <PawningApprovalsView />;
  }

  if (activeTab === 'pawning_approvals') {

    return <PawningApprovalsView />;

  }



  if (activeTab === 'pawning') {
    return <PawningModule branchId={user?.branchId || 1} readOnly={readOnly} />;
  }

  if (activeTab === 'loans' || activeTab === 'customer-loans') {
    const totalLoansCount = loans.length;
    const activeLoansCount = loans.filter(l => l.status === 'ACTIVE' || l.status === 'DISBURSED').length;
    const committeeApprovedCount = loans.filter(l => l.status === 'APPROVED').length;
    const totalLoanAmount = loans.reduce((sum, l) => sum + (Number(l.requestedAmount) || 0), 0);
    
    const requiresCommittee = (l: any) => LoanService.requiresLoanCommittee(l);

    const overdueSavedIds = new Set<string>(JSON.parse(localStorage.getItem('hmcs_overdue_loans') || '[]'));

    const filteredLoans = loans.filter(l => {
      const isSavedOverdue = overdueSavedIds.has(l.loanId);
      if (isSavedOverdue) l.status = 'OVERDUE';
      if (loanFilter === 'ACTIVE' && !(l.status === 'ACTIVE' || l.status === 'DISBURSED') && !isSavedOverdue) return false;
      if (loanFilter === 'PENDING' && l.status !== 'PENDING' && !(l.status === 'APPROVED' && l.currentStage !== 'DISBURSED')) return false;
      if (loanFilter === 'OVERDUE' && !(l.status === 'OVERDUE' || l.isOverdue || isSavedOverdue || (l.overdueAmount && Number(l.overdueAmount) > 0))) return false;
      if (loanFilter === 'COMPLETED' && l.status !== 'COMPLETED') return false;
      if (loanTypeFilterDropdown !== 'ALL') {
        const tStr = l.loanType?.name || l.loanTypeStr || '';
        if (tStr !== loanTypeFilterDropdown) return false;
      }

      const normalize = (str: string) => (str || '').replace(/\s+/g, '').toLowerCase();
      const termNorm = normalize(loanSearch);

      const member = members.find(m => m.memberId === l.memberId);
      const nameStr = member ? (member.nameWithInitials || member.fullName || member.fullNameSinhala || '') : '';
      const nameMatch = normalize(nameStr).includes(termNorm);
      
      const typeStr = l.loanType?.name || l.loanTypeStr || '';
      const typeMatch = normalize(typeStr).includes(termNorm) || normalize(t(typeStr)).includes(termNorm);
      
      const accMatch = normalize(l.accountNumber).includes(termNorm);
      const appMatch = normalize((l as any).applicationNumber || (l.applicationData as any)?.applicationNumber).includes(termNorm);
      const loanIdMatch = normalize(l.loanId).includes(termNorm);
      
      return nameMatch || typeMatch || accMatch || appMatch || loanIdMatch;
    }).sort((a, b) => {
      const dateA = new Date(a.appliedDate || a.createdAt || 0).getTime();
      const dateB = new Date(b.appliedDate || b.createdAt || 0).getTime();
      return dateB - dateA;
    });

    const uniqueLoanTypes = Array.from(new Set(loans.map(l => l.loanType?.name || l.loanTypeStr).filter(Boolean)));

    return (
      <div className="space-y-4">
        {/* Header bar */}
        <div className="coop-gradient-primary rounded-xl p-4 text-white flex flex-col md:flex-row items-center justify-between gap-3 shadow-md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/15 rounded-lg flex items-center justify-center shadow-inner">
              <FileText size={20} className="text-white" />
            </div>
            <div>
              <h3 className="text-lg font-black tracking-tight">{t(`ණය ගිණුම් (Loan Accounts)`)}</h3>
              <p className="text-white/80 text-[11px] font-medium mt-0.5">{t(`ණය කළමනාකරණය (Loan Management)`)}</p>
            </div>
          </div>
          {!readOnly && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowGlobalSearch(true)}
                className="flex items-center gap-2 bg-white/15 hover:bg-white/25 border border-white/25 text-white px-4 py-2 rounded-lg text-sm font-bold shadow-sm transition-all hover:-translate-y-0.5 whitespace-nowrap backdrop-blur-sm"
              >
                <Search size={14} /> {t(`වාරික ගෙවීම`)}</button>
              <button
                onClick={() => setShowLoanModal(true)}
                className="flex items-center gap-2 bg-white hover:bg-[#FDF2F8] text-[#780B46] px-4 py-2 rounded-lg text-sm font-bold shadow-sm transition-all hover:-translate-y-0.5 whitespace-nowrap"
              >
                <FileText size={14} /> {t(`නව ණයක් ඉල්ලුම් කරන්න`)}</button>
            </div>
         )}


       </div>

        {/* Stat cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-xl p-4 border border-[#EBDCE5]/70 shadow-sm">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">{t(`මුළු ගිණුම්`)}</p>
            <p className="text-2xl font-black text-slate-800">{totalLoansCount}</p>
            <p className="text-[10px] text-slate-400 mt-0.5">{t(`සියලු ණය ගිණුම්`)}</p>
          </div>
          <div className="bg-white rounded-xl p-4 border border-[#EBDCE5]/70 shadow-sm">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">{t(`මුළු ණය මුදල`)}</p>
            <p className="text-xl font-black text-[#880E4F]">Rs. {totalLoanAmount.toLocaleString('en-US', {minimumFractionDigits: 2})}</p>
            <p className="text-[10px] text-slate-400 mt-0.5">{t(`ඉල්ලුම් කළ ණය එකතුව`)}</p>
          </div>
          <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-100 shadow-sm">
            <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider mb-0.5">{t(`කමිටුව අනුමත කළ`)}</p>
            <p className="text-2xl font-black text-emerald-700">{committeeApprovedCount}</p>
            <p className="text-[10px] text-emerald-500 mt-0.5">{t(`අනුමත වූ ණය`)}</p>
          </div>
          <div className="bg-[#FDF2F8] rounded-xl p-4 border border-[#EBDCE5] shadow-sm">
            <p className="text-[10px] font-bold text-[#880E4F] uppercase tracking-wider mb-0.5">{t(`සක්‍රීය ණය`)}</p>
            <p className="text-2xl font-black text-[#780B46]">{activeLoansCount}</p>
            <p className="text-[10px] text-[#880E4F]/75 mt-0.5">{t(`දැනට ගෙවන ණය`)}</p>
          </div>
        </div>

        {/* Unified Data Table Card */}
        <div className="bg-white rounded-2xl shadow-md border border-[#EBDCE5]/80 overflow-hidden">
          {/* Table Toolbar */}
          <div className="p-4 border-b border-slate-100 flex flex-col gap-3">
            {/* Search - full width row */}
            <div className="relative w-full">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={loanSearch} onChange={e => setLoanSearch(e.target.value)} placeholder={t(`ඉල්ලුම්පත් / ගිණුම් අංකය, සාමාජිකයා හෝ වර්ගය සොයන්න...`)}
                className="w-full pl-9 pr-4 py-2.5 border border-slate-200 bg-slate-50 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 focus:border-[#880E4F] transition-all" />
            </div>

            {/* Dropdowns / Tabs row */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex bg-slate-100/80 rounded-xl p-1 border border-slate-200 overflow-x-auto w-full md:w-auto hide-scrollbar">
                <button onClick={() => setLoanFilter('ALL')}
                  className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                    loanFilter === 'ALL' ? 'bg-white text-[#880E4F] shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}>
                  {t(`සියලුම ණය`)}</button>
                <button onClick={() => setLoanFilter('ACTIVE')}
                  className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                    loanFilter === 'ACTIVE' ? 'bg-white text-[#880E4F] shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}>
                  {t(`සක්‍රීය ණය`)}</button>
                                <button onClick={() => setLoanFilter('PENDING')}
                  className={`relative px-4 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                    loanFilter === 'PENDING' ? 'bg-white text-[#880E4F] shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}>
                  {t(`අනුමැතිය ලැබිය යුතු ණය`)}
                  {loans.some(l => l.status === 'PENDING' || (l.status === 'APPROVED' && l.currentStage !== 'DISBURSED')) && (
                    <span className="flex h-2 w-2 relative -mt-3 -ml-0.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                  )}
                </button>
                <button onClick={() => setLoanFilter('OVERDUE')}
                  className={`relative px-4 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                    loanFilter === 'OVERDUE' ? 'bg-white text-rose-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}>
                  {t(`කල්පසු වූ ණය`)}
                  {loans.some(l => l.status === 'OVERDUE' || l.isOverdue || (l.overdueAmount && Number(l.overdueAmount) > 0)) && (
                    <span className="flex h-2 w-2 relative -mt-3 -ml-0.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                    </span>
                  )}
                </button>
                <button onClick={() => setLoanFilter('COMPLETED')}
                  className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                    loanFilter === 'COMPLETED' ? 'bg-white text-[#880E4F] shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}>
                  {t(`අවසන් කළ ණය`)}</button>
              </div>

              <select 
                value={loanTypeFilterDropdown} 
                onChange={(e) => setLoanTypeFilterDropdown(e.target.value)}
                className="px-3 py-1.5 border border-slate-200 bg-slate-50 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30"
              >
                <option value="ALL">{t(`සියලුම ණය වර්ග`)}</option>
                {uniqueLoanTypes.map(type => (
                  <option key={type as string} value={type as string}>{t(type as string)}</option>
                ))}
              </select>

              <p className="ml-auto text-xs text-slate-400">{t(`පෙන්වන්නේ`)}<span className="font-bold text-slate-700">{filteredLoans.length}</span> / {loans.length} {t(`ණය`)}</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[800px]">
              <thead className="bg-slate-100 border-b-2 border-slate-200">
                <tr>
                  <th className="px-3 py-3 border-r border-slate-200 text-left text-[11px] font-bold text-slate-600 uppercase tracking-widest">{t(`ගිණුම්`)}<br/>{t(`අංකය`)}</th>
                  <th className="px-3 py-3 border-r border-slate-200 text-left text-[11px] font-bold text-slate-600 uppercase tracking-widest">{t(`සාමාජිකයා`)}</th>
                  <th className="px-3 py-3 border-r border-slate-200 text-center text-[11px] font-bold text-slate-600 uppercase tracking-widest whitespace-nowrap">{t(`ණය වර්ගය`)}</th>
                  <th className="px-3 py-3 border-r border-slate-200 text-right text-[11px] font-bold text-slate-600 uppercase tracking-widest whitespace-nowrap">{t(`මුදල (Rs.)`)}</th>
                  <th className="px-3 py-3 border-r border-slate-200 text-right text-[11px] font-bold text-rose-600 uppercase tracking-widest whitespace-nowrap">{t(`ගෙවීමට ඇති මුදල`)}</th>
                  <th className="px-3 py-3 border-r border-slate-200 text-center text-[11px] font-bold text-slate-600 uppercase tracking-widest whitespace-nowrap">{t(`තත්ත්වය`)}</th>
                  <th className="px-3 py-3 text-center text-[11px] font-bold text-slate-600 uppercase tracking-widest">{t(`ක්‍රියා`)}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {loading ? (
                  <tr><td colSpan={7} className="px-3 py-12 text-center text-[#880E4F] animate-pulse font-bold">{t("Loading loans...")}</td></tr>
                ) : filteredLoans.length === 0 ? (
                  <tr><td colSpan={7} className="px-3 py-12 text-center text-slate-400">
                    <FileText size={28} className="mx-auto mb-2 opacity-30" />
                    <p className="font-semibold">{t(`ණය ගිණුම් කිසිවක් හමු නොවීය`)}</p>
                  </td></tr>
                ) : filteredLoans.map(l => {
                  const member = members.find(m => m.memberId === l.memberId);
                  return (
                  <tr key={l.loanId} className="hover:bg-[#FDF7FA]/60 transition-colors group">
                    <td className="px-3 py-3 border-r border-slate-100">
                      <span className="font-mono font-bold text-[#880E4F] bg-[#FDF2F8] border border-[#EBDCE5] px-2 py-1 rounded-lg text-[11px]">{l.accountNumber || 'N/A'}</span>
                    </td>
                    <td className="px-3 py-3 border-r border-slate-100 min-w-[200px]">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full coop-gradient-primary flex items-center justify-center text-white font-bold text-xs flex-shrink-0 shadow-sm">
                          {member ? (member.nameWithInitials || member.fullName || member.fullNameSinhala || 'U').charAt(0) : (l.applicationData?.applicantName || l.applicationData?.name || 'U').charAt(0)}
                        </div>
                        <div>
                          <span className="block font-bold text-slate-800 text-sm">{member ? (member.nameWithInitials || member.fullName || member.fullNameSinhala) : (l.applicationData?.applicantName || l.applicationData?.name || 'N/A')}</span>
                          <span className="block text-[10px] text-slate-500">{l.appliedDate || 'N/A'}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-center border-r border-slate-100">
                      <span className="bg-slate-100 text-slate-700 border border-slate-200 text-[10px] px-2 py-1 rounded-full font-bold uppercase">
                        {l.loanType?.name || 'N/A'}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap border-r border-slate-100">
                      <span className="font-mono font-black text-slate-800 text-sm">Rs. {Number(l.requestedAmount).toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap border-r border-slate-100 bg-rose-50/20">
                      <LoanOutstandingCell loan={l} />
                    </td>
                    <td className="px-3 py-3 text-center whitespace-nowrap border-r border-slate-100">
                      <span className={`text-[10px] px-2 py-1 rounded-full font-bold uppercase tracking-wider border ${l.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : l.status === 'PENDING' ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                        {l.status === 'PENDING' ? t('විනිශ්චය වෙමින් පවතී') : 
                         l.status === 'APPROVED' ? t('අනුමතයි') : 
                         l.status === 'REJECTED' ? t('ප්‍රතික්ෂේපිතයි') : 
                         l.status === 'DISBURSED' ? t('මුදා හැර ඇත') : 
                         l.status === 'ACTIVE' ? t('සක්‍රීයයි') : 
                         l.status === 'COMPLETED' ? t('සම්පූර්ණයි') : 
                         l.status}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-2">
                        <button onClick={() => { setViewLoan(l); setOpenNoticeOnModal(false); }} className="px-3 py-1.5 rounded-lg text-xs font-bold text-[#880E4F] bg-[#FDF2F8] hover:bg-[#FCE7F3] transition-colors border border-[#EBDCE5] shadow-sm" title={t('View Loan')}>
                          {(l.status === 'APPROVED' && l.currentStage !== 'DISBURSED' && l.status !== 'ACTIVE' && l.status !== 'COMPLETED') ? t('මුදා හරින්න') : t('බලන්න')}
                        </button>
                        {l.status === 'OVERDUE' && (
                          <button onClick={() => { setViewLoan(l); setOpenNoticeOnModal(true); }} className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 transition-colors border border-amber-200 shadow-sm flex items-center gap-1" title="දැනුම්දීමේ ලිපිය">
                            <FileText size={13} className="text-amber-600" /> {t(`ලිපිය`)}
                          </button>
                        )}
                        {!readOnly && (
                          <button onClick={() => { setConfirmDialog({ isOpen: true, title: 'ණය ගිණුම මකන්නද?', message: 'මෙම ණය ගිණුම මකා දැමීමට අවශ්‍ය බව විශ්වාසද? මෙය ආපසු හැරවිය නොහැක.', variant: 'danger', onConfirm: () => { LoanService.deleteLoan(l.loanId).then(() => { setAlertConfig({message: 'සාර්ථකව මකා දමන ලදී', isSuccess: true}); LoanService.getLoans().then(setLoans); }).catch(err => setAlertConfig({message: 'මකා දැමීම අසාර්ථකයි'})); setConfirmDialog(d => ({ ...d, isOpen: false })); } }); }} className="px-2.5 py-1.5 rounded-lg text-red-600 bg-red-50 hover:bg-red-100 transition-colors flex items-center justify-center border border-red-200 shadow-sm" title={t(`මකා දමන්න`)}>
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )})}
              </tbody>
            </table>
          </div>
        </div>
        {/* Loan Application Modal */}
        {showLoanModal && (
          <LoanApplicationModal 
            onClose={() => {
              setShowLoanModal(false);
              LoanService.getLoans().then(setLoans).catch(() => {});
            }} 
          />
        )}

        {/* Loan Detail & Approval Modal */}
        {viewLoan && (
          <LoanDetailModal
            loan={viewLoan}
            memberName={(() => {
              const m = members.find(m => m.memberId === viewLoan.memberId);
              return m ? (m.fullName || m.fullNameSinhala) : 'Unknown Member';
            })()}
            onClose={() => setViewLoan(null)}
            defaultOpenNotice={openNoticeOnModal}
            onUpdated={() => {
              LoanService.getLoans().then(setLoans).catch(() => {});
            }}
          />
        )}
        {showGlobalSearch && (
          <GlobalLoanSearchModal
            onClose={() => setShowGlobalSearch(false)}
            onSelectLoan={(loan) => {
              setShowGlobalSearch(false);
              setGlobalSelectedLoan(loan);
            }}
            currentBranchId={user?.branchId}
          />
        )}
        {globalSelectedLoan && (
          <LoanDetailModal
            loan={globalSelectedLoan}
            onClose={() => setGlobalSelectedLoan(null)}
            onUpdated={() => {
              // Stay open to show success message and refresh data
            }}
          />
        )}
      </div>
    );
  }
  if (activeTab === 'transactions') {
      return (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6">
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex flex-col h-[400px]">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-semibold text-slate-800 flex items-center gap-2"><Activity size={16} /> Branch Activity Log</h3>
              <input 
                type="date" 
                value={activityDate} 
                onChange={(e) => setActivityDate(e.target.value)}
                className="px-4 py-2 border border-slate-300 rounded-md text-sm font-medium text-slate-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]"
              />
            </div>
            <div className="space-y-3 overflow-y-auto pr-2 flex-1">
              {activities.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-6">No recent activities</p>
              ) : activities.map((act, idx) => {
                let icon = <Activity size={16} />;
                let colorClass = "bg-slate-100 text-slate-600";
                let label = act.type;
                
                if (act.type === 'DEPOSIT') {
                  icon = <ArrowDownLeft size={16} />; colorClass = "bg-green-100 text-green-700"; label = "මුදල් තැන්පතුව (Cash Deposit)";
                } else if (act.type === 'WITHDRAWAL') {
                  icon = <ArrowUpRight size={16} />; colorClass = "bg-red-100 text-red-700"; label = "මුදල් ආපසු ගැනීම (Cash Withdrawal)";
                } else if (act.type === 'NEW_SAVINGS') {
                  icon = <UserPlus size={16} />; colorClass = "bg-blue-100 text-blue-700"; label = "නව ඉතුරුම් ගිණුමක් විවෘත කිරීම (New Savings)";
                } else if (act.type === 'NEW_FD') {
                  icon = <Lock size={16} />; colorClass = "bg-purple-100 text-purple-700"; label = "නව ස්ථාවර තැන්පතුවක් විවෘත කිරීම (New FD)";
                } else if (act.type === 'INITIAL_DEPOSIT') {
                  icon = <ArrowDownLeft size={16} />; colorClass = "bg-emerald-100 text-emerald-700"; label = "ආරම්භක තැන්පතුව (Initial Deposit)";
                } else if (act.type === 'FD_MATURED') {
                  icon = <CheckCircle size={16} />; colorClass = "bg-amber-100 text-amber-700"; label = "ස්ථාවර තැන්පතුවක් කල් පිරීම (FD Matured)";
                } else if (act.type === 'LOAN_DISBURSEMENT') {
                  icon = <ArrowUpRight size={16} />; colorClass = "bg-indigo-100 text-indigo-700"; label = "ණය මුදා හැරීම (Loan Disbursement)";
                } else if (act.type === 'LOAN_REPAYMENT') {
                  icon = <ArrowDownLeft size={16} />; colorClass = "bg-teal-100 text-teal-700"; label = "ණය වාරික ගෙවීම (Loan Repayment)";
                } else if (act.type === 'PAWN_ISSUE') {
                  icon = <ArrowUpRight size={16} />; colorClass = "bg-yellow-100 text-yellow-700"; label = "උකස් අත්තිකාරම් නිකුතුව (Pawn Advance)";
                } else if (act.type === 'PAWN_REPAYMENT') {
                  icon = <ArrowDownLeft size={16} />; colorClass = "bg-orange-100 text-orange-700"; label = "උකස් වාරික ගෙවීම (Pawn Repayment)";
                }

                return (<div key={act.id || idx} className="flex items-start gap-3 p-3 rounded-xl border border-slate-100 hover:bg-slate-50 transition cursor-pointer" onClick={() => handleViewActivity(act)}>
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${colorClass}`}>
                      {loadingActivity ? <Loader2 size={16} className="animate-spin" /> : icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="text-sm font-semibold text-slate-800">{label}</p>
                          <p className="text-xs text-slate-500 font-mono mt-0.5">{act.reference}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-bold text-slate-700">
                            {act.amount ? `Rs. ${act.amount.toLocaleString()}` : '-'}
                          </p>
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            {new Date(act.timestamp).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Activity Details Modal */}
        {activityDetails && (
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
              <div className="coop-gradient-primary p-4 flex justify-between items-center text-white">
                <h3 className="font-semibold text-lg flex items-center gap-2">
                  <Activity size={20} className="text-white/90" />
                  {t('Activity Details')}
                </h3>
                <button onClick={() => setActivityDetails(null)} className="text-white/80 hover:text-white transition bg-white/10 p-1.5 rounded-full">
                  <X size={20} />
                </button>
              </div>
              <div className="p-6 space-y-4 text-sm text-slate-700">
                <div className="grid grid-cols-2 gap-y-5">
                  <div>
                    <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold mb-1">{t('Type')}</p>
                    <p className="font-semibold text-slate-800">{t(activityDetails._type)}</p>
                  </div>
                  {(activityDetails.transactionId || activityDetails.accountId || activityDetails.fdId) && (
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold mb-1">{t('Reference ID')}</p>
                      <p className="font-mono text-xs text-slate-600 bg-slate-100 px-2 py-1 rounded inline-block">
                        {activityDetails.transactionId || activityDetails.accountId || activityDetails.fdId}
                      </p>
                    </div>
                  )}
                  {activityDetails.amount !== undefined && (
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold mb-1">{t('Amount')}</p>
                      <p className="font-bold text-emerald-600 text-base">Rs. {Number(activityDetails.amount).toLocaleString(undefined, {minimumFractionDigits: 2})}</p>
                    </div>
                  )}
                  {activityDetails.balanceAfter !== undefined && (
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold mb-1">{t('Balance After')}</p>
                      <p className="font-bold text-slate-800 text-base">Rs. {Number(activityDetails.balanceAfter).toLocaleString(undefined, {minimumFractionDigits: 2})}</p>
                    </div>
                  )}
                  {activityDetails.accountNumber && (
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold mb-1">{t('Account No')}</p>
                      <p className="font-medium text-slate-800">{activityDetails.accountNumber}</p>
                    </div>
                  )}
                  {activityDetails.memberId && (
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold mb-1">{t('Account Owner')}</p>
                      <p className="font-medium text-slate-800">{activityDetails._memberName || getMemberName(activityDetails.memberId, activityDetails.accountNumber)}</p>
                    </div>
                  )}
                  {activityDetails.branchId && (
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold mb-1">{t('Branch')}</p>
                      <p className="font-medium text-slate-800">{t(getBranchName(activityDetails.branchId))}</p>
                    </div>
                  )}
                  {activityDetails.fdNumber && (
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold mb-1">{t('FD No')}</p>
                      <p className="font-medium text-slate-800">{activityDetails.fdNumber}</p>
                    </div>
                  )}
                  {activityDetails.principalAmount !== undefined && (
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold mb-1">{t('Principal Amount')}</p>
                      <p className="font-bold text-emerald-600 text-base">Rs. {Number(activityDetails.principalAmount).toLocaleString(undefined, {minimumFractionDigits: 2})}</p>
                    </div>
                  )}
                  {activityDetails.interestRate !== undefined && (
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold mb-1">{t('Interest Rate')}</p>
                      <p className="font-bold text-slate-800">{activityDetails.interestRate}%</p>
                    </div>
                  )}
                  {activityDetails.openedDate && (
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold mb-1">{t('Opened Date')}</p>
                      <p className="font-medium text-slate-800">{new Date(activityDetails.openedDate).toLocaleDateString()}</p>
                    </div>
                  )}
                  {activityDetails.maturityDate && (
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold mb-1">{t('Maturity Date')}</p>
                      <p className="font-medium text-slate-800">{new Date(activityDetails.maturityDate).toLocaleDateString()}</p>
                    </div>
                  )}
                  {activityDetails.timestamp && (
                    <div className="col-span-2">
                      <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold mb-1">{t('Timestamp')}</p>
                      <p className="font-medium text-slate-800">{new Date(activityDetails.timestamp).toLocaleString()}</p>
                    </div>
                  )}
                </div>
              </div>
              <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end">
                <button onClick={() => setActivityDetails(null)} className="px-5 py-2 text-slate-600 font-medium hover:bg-slate-200 bg-slate-200/50 rounded-xl transition text-sm">
                  {t('Close')}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'insurance') {
    return <InsuranceReport />;
  }

  if (activeTab === 'savings') {
    const totalSavings = accounts.length;
    const activeSavings = accounts.filter(a => a.status === 'ACTIVE').length;
    const inactiveSavings = accounts.filter(a => a.status === 'INACTIVE').length;

    return (
      <div className="flex flex-col gap-3 flex-1 min-h-0">
        {/* KPI Cards (Top) */}
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-white rounded-xl px-4 py-2.5 shadow-sm border border-[#EBDCE5]/70 flex items-center gap-3 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-2 opacity-10 text-[#880E4F]"><PiggyBank size={40} /></div>
            <div className="bg-[#FDF2F8] text-[#880E4F] p-2 rounded-lg border border-[#EBDCE5]"><PiggyBank size={18} /></div>
            <div>
              <p className="text-xs font-bold text-slate-500 tracking-wide">{t(`මුළු ගිණුම්`)}</p>
              <h4 className="text-2xl font-black text-slate-800 leading-tight">{totalSavings}</h4>
            </div>
          </div>
          <div className="bg-white rounded-xl px-4 py-2.5 shadow-sm border border-[#EBDCE5]/70 flex items-center gap-3 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-2 opacity-10 text-emerald-600"><CheckCircle size={40} /></div>
            <div className="bg-emerald-50 text-emerald-600 p-2 rounded-lg border border-emerald-100"><CheckCircle size={18} /></div>
            <div>
              <p className="text-xs font-bold text-slate-500 tracking-wide">{t(`සක්‍රිය ගිණුම්`)}</p>
              <h4 className="text-2xl font-black text-slate-800 leading-tight">{activeSavings}</h4>
            </div>
          </div>
          <div className="bg-white rounded-xl px-4 py-2.5 shadow-sm border border-[#EBDCE5]/70 flex items-center gap-3 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-2 opacity-10 text-rose-600"><XCircle size={40} /></div>
            <div className="bg-rose-50 text-rose-600 p-2 rounded-lg border border-rose-100"><XCircle size={18} /></div>
            <div>
              <p className="text-xs font-bold text-slate-500 tracking-wide">{t(`අක්‍රිය ගිණුම්`)}</p>
              <h4 className="text-2xl font-black text-slate-800 leading-tight">{inactiveSavings}</h4>
            </div>
          </div>
        </div>

        {/* Action Buttons (Only for non-readOnly) */}
        {!readOnly && (
          <div className="flex justify-center items-center py-2">
            <div className="inline-flex items-center p-1.5 bg-white border border-[#EBDCE5] rounded-full shadow-sm">
              {/* Deposit */}
              <button
                onClick={() => { setRowTxAccount(null); setRowTxAction('DEPOSIT'); }}
                className="group relative flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-bold transition-all duration-300 bg-emerald-500 text-white shadow-md shadow-emerald-500/20 hover:bg-emerald-600 hover:shadow-emerald-500/40"
              >
                <ArrowDownLeft size={16} /> {t('Deposit')}
              </button>

              {/* Withdraw */}
              <button
                onClick={() => { setRowTxAccount(null); setRowTxAction('WITHDRAW'); }}
                className="group relative flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-bold transition-all duration-300 bg-rose-500 text-white shadow-md shadow-rose-500/20 hover:bg-rose-600 hover:shadow-rose-500/40 ml-1.5"
              >
                <ArrowUpRight size={16} /> {t('Withdraw')}
              </button>

              {/* Open Account */}
              <button
                onClick={() => { setAccCustomerType(null); setSelectedMemberId(''); setShowAccModal(true); }}
                className="group relative flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-bold transition-all duration-300 coop-gradient-primary text-white shadow-md hover:shadow-lg ml-1.5"
              >
                <CreditCard size={16} /> {t('Open Account')}
              </button>
            </div>
          </div>
        )}

        {/* Unified Data Table Card */}
        <div className="bg-slate-50 rounded-2xl shadow-md border border-[#EBDCE5] overflow-hidden flex flex-col ring-1 ring-[#880E4F]/5 flex-1 min-h-0">
          
          {/* Table Toolbar */}
          <div className="p-5 border-b border-[#EBDCE5] flex flex-col md:flex-row items-center justify-between gap-4 coop-header-bar">
            
            {/* Compact Animated Tab Switcher */}
            <div className="relative flex bg-slate-200/70 p-1 rounded-xl w-full md:w-[320px] shadow-inner">
              <div 
                className={`absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-lg transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${savingsTab === 'NON_SOCIETY' ? 'left-[50%] bg-[#343194] shadow-[0_0_20px_rgba(52,49,148,0.55)]' : 'left-1 bg-[#880E4F] shadow-[0_0_20px_rgba(136,14,79,0.55)]'} overflow-hidden`}
              >
                <div className="absolute inset-[-150%] animate-[spin_2s_linear_infinite]" style={{ background: 'conic-gradient(from 0deg, transparent 0 200deg, rgba(255,255,255,0.3) 290deg, white 360deg)' }}></div>
                <div className={`absolute inset-[2.5px] rounded-[5.5px] transition-colors duration-500 ${savingsTab === 'NON_SOCIETY' ? 'bg-[#343194]' : 'bg-[#880E4F]'}`}></div>
              </div>
              
              <button 
                onClick={() => setSavingsTab('SOCIETY')} 
                className={`relative z-10 flex-1 py-1.5 text-sm font-bold tracking-wide transition-all duration-300 ${savingsTab === 'SOCIETY' ? 'text-white' : 'text-slate-600 hover:text-slate-800'}`}
              >
                {t(`සාමාජික ගිණුම්`)}</button>
              
              <button 
                onClick={() => setSavingsTab('NON_SOCIETY')} 
                className={`relative z-10 flex-1 py-1.5 text-sm font-bold tracking-wide transition-all duration-300 ${savingsTab === 'NON_SOCIETY' ? 'text-white' : 'text-slate-600 hover:text-slate-800'}`}
              >
                {t(`සාමාජික නොවන ගිණුම්`)}</button>
            </div>

            {/* Search Bar */}
            <div className="relative flex-1 min-w-0">
              <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder={t('Search account number...')}
                className="w-full pl-11 pr-4 py-2.5 border border-slate-300 bg-white rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 focus:border-[#880E4F] shadow-sm transition-all placeholder:text-slate-400" />
            </div>
          </div>

          <div className="overflow-y-auto flex-1 bg-white">
          <table className="w-full text-sm relative">
            <thead className="bg-slate-50/90 backdrop-blur-sm border-b border-slate-200 sticky top-0 z-10 shadow-sm">
              <tr>
                <th className="px-5 py-5 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-widest w-[15%]">{t('Account No.')}</th>
                <th className="px-5 py-5 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-widest w-[25%]">{t('Account Holder')}</th>
                <th className="px-5 py-5 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-widest w-[15%]">{t('Type')}</th>
                <th className="px-5 py-5 text-right text-[11px] font-semibold text-slate-500 uppercase tracking-widest w-[15%]">{t('Balance')}</th>
                <th className="px-5 py-5 text-center text-[11px] font-semibold text-slate-500 uppercase tracking-widest w-[10%]">{t('Status')}</th>
                <th className="px-5 py-5 text-center text-[11px] font-semibold text-slate-500 uppercase tracking-widest w-[20%]">{t('Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredAccounts.length === 0 ? (
                <tr><td colSpan={6} className="px-5 py-8 text-center text-slate-400">{t('No accounts found')}</td></tr>
              ) : filteredAccounts.map(a => (
                <tr key={a.accountId} className="hover:bg-[#FDF7FA]/60 transition-colors group">
                  <td className="px-5 py-5 font-bold text-slate-800 font-mono text-base">{a.accountNumber}</td>
                  <td className="px-5 py-5 text-slate-700 font-medium group-hover:text-[#880E4F] transition-colors">
                    {a.childName || members.find(m => m.memberId === a.memberId)?.nameWithInitials || members.find(m => m.memberId === a.memberId)?.fullNameSinhala || 'N/A'}
                  </td>
                  <td className="px-5 py-5">
                    <span className="bg-[#FDF2F8] text-[#880E4F] border border-[#EBDCE5] text-[11px] px-2.5 py-1 rounded-md font-bold uppercase tracking-wide inline-block mb-1">
                      {t(a.accountType)}
                    </span>
                  </td>
                  <td className="px-5 py-5 font-black text-slate-800 text-base text-right">Rs. {Number(a.balance).toLocaleString()}</td>
                  <td className="px-5 py-5 text-center">
                    <span className={`text-[10px] px-3 py-1.5 rounded-full font-black uppercase tracking-widest border inline-block ${a.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-600 border-emerald-200 shadow-sm shadow-emerald-100' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>
                      {t(a.status)}
                    </span>
                  </td>
                  <td className="px-5 py-5">
                    <div className="flex justify-center items-center gap-2">
                    <button onClick={() => setViewAccount(a)} className="px-3 py-1 bg-[#FDF2F8] text-[#880E4F] border border-[#EBDCE5] text-xs font-semibold rounded-lg hover:bg-[#FCE7F3] transition" title={t('View Account')}>
                      {t('View')}
                    </button>
                    <button onClick={() => handleViewPassbook(a.accountId!)} className="px-3 py-1 bg-[#F4F3FF] text-[#343194] border border-[#343194]/20 text-xs font-semibold rounded-lg hover:bg-indigo-100 transition flex items-center gap-1" title={t('View Passbook')}>
                      <BookOpen size={14} /> {t('Passbook')}
                    </button>
                    <button
                      onClick={() => {
                        setConfirmDialog({
                          isOpen: true,
                          title: a.status === 'ACTIVE' ? 'ගිණුම අක්‍රිය කරන්නද?' : 'ගිණුම සක්‍රිය කරන්නද?',
                          message: `"${a.accountNumber}" ගිණුම ${a.status === 'ACTIVE' ? 'අක්‍රිය' : 'සක්‍රිය'} කිරීමට ඔබ ස්ථිරද?`,
                          variant: a.status === 'ACTIVE' ? 'warning' : 'info',
                          onConfirm: async () => {
                            try {
                              await AccountService.updateAccountStatus(a.accountId!, a.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE');
                              fetchData();
                            } catch (e) { (window as any).showToast('Failed to update account status'); }
                            setConfirmDialog(d => ({ ...d, isOpen: false }));
                          }
                        });
                      }}
                      className={`px-2.5 py-1.5 rounded-lg transition flex items-center justify-center border shadow-sm ${a.status === 'ACTIVE' ? 'bg-orange-50 text-orange-600 hover:bg-orange-100 border-orange-200' : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100 border-emerald-200'}`}
                      title={a.status === 'ACTIVE' ? 'Deactivate Account' : 'Activate Account'}
                    >
                      <Power size={14} />
                    </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>

        {/* Row Transaction Modal */}
        {rowTxAction && (
          <TransactionModal 
            accountId={rowTxAccount?.accountId || ''}
            accountNumber={rowTxAccount?.accountNumber || ''}
            accountType={rowTxAccount?.accountType || ''}
            balance={Number(rowTxAccount?.balance || 0)}
            accountHolder={rowTxAccount?.childName || members.find(m => m.memberId === rowTxAccount?.memberId)?.nameWithInitials || members.find(m => m.memberId === rowTxAccount?.memberId)?.fullNameSinhala || 'N/A'}
            action={rowTxAction}
            allAccounts={accounts}
            members={members}
            isMatured={rowTxAccount?.isMatured}
            linkedSavingsAccount={(rowTxAccount as any)?.linkedSavingsAccount}
            memberId={(rowTxAccount as any)?.memberId}
            penaltyAmount={(rowTxAccount as any)?.penaltyAmount}
            principalAmount={(rowTxAccount as any)?.principalAmount}
            onClose={() => { setRowTxAction(null); setRowTxAccount(null); }}
            onSuccess={() => {
              setRowTxAction(null); setRowTxAccount(null);
              // Refresh accounts
              AccountService.getBranchAccounts().then(setAccounts).catch(() => {});
            }}
          />
        )}

        {/* FD View Modal */}
        {viewingFd && (
          <FdViewModal 
            fd={viewingFd} 
            members={members}
            savingsAccounts={accounts}
            onClose={() => setViewingFd(null)} 
          />
        )}

        {/* FD Monitor Modal */}
        {monitoringFd && (
          <FdMonitorModal 
            fd={monitoringFd} 
            memberName={getMemberName(monitoringFd.memberId)}
            onClose={() => setMonitoringFd(null)}
            onRelease={(isMatured, releaseAmount, penaltyAmount, principalAmount) => {
              setMonitoringFd(null);
              const linkedAcc = accounts.find(a => a.accountId === monitoringFd.linkedSavingsAccountId);
              setRowTxAccount({ accountId: monitoringFd.fdId, accountNumber: monitoringFd.fdNumber, accountType: 'FIXED_DEPOSIT', balance: releaseAmount, memberId: monitoringFd.memberId, childName: '', isMatured, linkedSavingsAccount: linkedAcc ? linkedAcc.accountNumber : 'Not Linked', penaltyAmount, principalAmount } as any);
              setRowTxAction('CLOSE_FD');
            }}
          />
        )}

        {/* Modal for Open Regular Account */}
        {showOpenAccountForm && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
            <div className="w-full my-8">
              <OpenAccountForm onClose={() => { setShowOpenAccountForm(false); fetchData(); }} />
            </div>
          </div>
        )}

        {/* Modal for Open FD */}
        {showOpenFdForm && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
            <div className="w-full my-8">
              <OpenFixedDepositForm onClose={() => { setShowOpenFdForm(false); fetchData(); }} />
            </div>
          </div>
        )}

        {/* Open Account Modal */}
        {showAccModal && accCustomerType !== null && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center z-50 p-4 sm:p-6 overflow-y-auto">
            <div className="w-full max-w-6xl relative shadow-2xl rounded-2xl">
              <OpenAccountForm 
                isSocietyMember={accCustomerType === 'true'} 
                onClose={() => { setShowAccModal(false); setAccCustomerType(null); setSelectedMemberId(''); fetchData(); }} 
              />
            </div>
          </div>
        )}

        {/* Choice Popup */}
        {showAccModal && accCustomerType === null && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-md shadow-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                <h3 className="text-lg font-bold text-slate-800">{t('Open Savings Account')}</h3>
                <button onClick={() => { setShowAccModal(false); setAccCustomerType(null); setSelectedMemberId(''); }}><X size={18} className="text-slate-400 hover:text-slate-600" /></button>
              </div>
              
              <div className="p-8 space-y-4">
                <h4 className="text-center text-slate-600 font-medium mb-6">{t('Registration Type')}</h4>
                <button onClick={() => setAccCustomerType('true')}
                  className="w-full p-4 rounded-xl border-2 border-green-200 bg-green-50 hover:bg-green-100 hover:border-green-500 text-green-700 font-bold transition flex items-center justify-center gap-3">
                  <UserPlus size={20} />
                  {t('Society Account')}
                </button>
                <button onClick={() => setAccCustomerType('false')}
                  className="w-full p-4 rounded-xl border-2 border-[#EBDCE5] bg-[#FDF2F8] hover:bg-[#FCE7F3] hover:border-[#880E4F] text-[#880E4F] font-bold transition flex items-center justify-center gap-3">
                  <Users size={20} />
                  {t('Non-Society Account')}
                </button>
              </div>
            </div>
          </div>
        )}
        {/* View Account Modal */}
        {viewAccount && (
          <ViewAccountModal 
            account={viewAccount} 
            members={members} 
            onClose={() => setViewAccount(null)} 
          />
        )}

        {/* Passbook Modal */}
        {showPassbook && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-4xl shadow-xl max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200">
              <div className="px-6 py-4 border-b border-[#EBDCE5] flex justify-between items-center coop-header-bar rounded-t-2xl">
                <div>
                  <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                    <BookOpen size={20} className="text-[#880E4F]" /> Account Passbook / Statement
                  </h3>
                  {passbookData && (
                    <p className="text-xs text-slate-500 mt-1 font-mono">{passbookData.account?.accountNumber}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => printAccountStatement(passbookData)} className="flex items-center gap-2 text-sm font-bold text-white coop-gradient-primary px-4 py-2 rounded-xl shadow-md hover:shadow-lg transition-all transform active:scale-95 cursor-pointer" title="Print Passbook">
                    <Printer size={17} />
                    <span>මුද්‍රණය (Print)</span>
                  </button>
                  <button onClick={() => setShowPassbook(null)} className="text-slate-400 hover:text-[#880E4F] p-2 rounded-lg hover:bg-white transition-colors"><X size={18} /></button>
                </div>
              </div>
              <div className="p-0 overflow-y-auto flex-1">
                {passbookLoading ? (
                  <div className="p-12 text-center text-slate-500 font-medium animate-pulse">Loading passbook data...</div>
                ) : passbookData ? (
                  <div className="p-6 space-y-8">
                    {/* Summary Cards */}
                    <div className="grid grid-cols-4 gap-4 mb-2">
                      <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-sm">
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Current Balance</p>
                        <p className="text-2xl font-black text-slate-800 font-mono">Rs. {passbookData.account?.balance?.toLocaleString()}</p>
                      </div>
                      <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-sm">
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">වා.පො.</p>
                        <p className="text-2xl font-black text-[#880E4F] font-mono">{(passbookData.account?.annualInterestRate * 100).toFixed(2)}%</p>
                      </div>
                      <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-sm">
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Status</p>
                        <p className="text-lg font-bold text-emerald-600 mt-1">{passbookData.account?.status}</p>
                      </div>
                      
                      {(() => {
                        const today = new Date();
                        const currentMonthStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
                        const currentMonthBalances = passbookData.dailyBalances?.filter((db: any) => db.recordDate.startsWith(currentMonthStr)) || [];
                        const accruedInterest = currentMonthBalances.reduce((sum: number, db: any) => sum + (db.dailyInterestEarned || 0), 0);
                        
                        return (
                            <div 
                              className="bg-[#FDF2F8] border border-[#EBDCE5] p-4 rounded-xl shadow-sm cursor-pointer hover:bg-[#FCE7F3] transition-colors flex flex-col justify-center items-center h-full group"
                              onClick={() => {
                                setInterestModalMonth('');
                                setShowInterestModal(true);
                              }}
                            >
                              <p className="text-sm font-bold text-[#880E4F] uppercase tracking-wider flex items-center gap-2 group-hover:scale-105 transition-transform">
                                <Calculator size={18} /> {t(`උපයා ඇති පොලිය`)}</p>
                              <span className="text-[10px] text-[#880E4F]/70 mt-1 font-semibold uppercase">
                                Click to View Details
                              </span>
                            </div>
                        );
                      })()}
                    </div>

                    <div className="w-full">
                      {/* Transactions */}
                      <div>
                        <h4 className="font-bold text-slate-800 mb-4 border-b pb-2">Transactions History</h4>
                        {passbookData.transactions.length === 0 ? (
                          <p className="text-sm text-slate-500">No transactions recorded.</p>
                        ) : (
                          <div className="overflow-hidden rounded-xl border border-slate-200 shadow-sm bg-white">
                            <table className="w-full text-left text-sm whitespace-nowrap">
                              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                                <tr>
                                  <th className="px-4 py-3 font-semibold">Date</th>
                                  <th className="px-4 py-3 font-semibold">Description</th>
                                  <th className="px-4 py-3 font-semibold text-right">Withdrawals</th>
                                  <th className="px-4 py-3 font-semibold text-right">Deposits</th>
                                  <th className="px-4 py-3 font-semibold text-right">Balance</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {passbookData.transactions.sort((a: any, b: any) => new Date(b.transactionTimestamp).getTime() - new Date(a.transactionTimestamp).getTime()).map((tx: any) => {
                                  const isFdClosure =
                                    tx.transactionType === 'FD_CLOSURE' ||
                                    tx.transactionType === 'FIXED_DEPOSIT_CLOSURE' ||
                                    tx.transactionType === 'FD_RELEASE' ||
                                    !!(tx.reference && tx.reference.toLowerCase().startsWith('fd closure')) ||
                                    !!(tx.description && (
                                      tx.description.toLowerCase().includes('fixed deposit') ||
                                      tx.description.toLowerCase().includes('fd closure')
                                    ));
                                  const isCredit = tx.transactionType.includes('DEPOSIT') || tx.transactionType.includes('INTEREST') || tx.transactionType === 'BROUGHT_FORWARD' || isFdClosure;
                                  const isInterest = tx.transactionType === 'INTEREST';
                                  const isFdInterest = tx.transactionType === 'FD_MONTHLY_INTEREST' || tx.transactionType === 'MONTHLY_INTEREST';
                                  
                                  let txDate = new Date(tx.transactionTimestamp);
                                  let txMonthStr = `${txDate.getFullYear()}-${String(txDate.getMonth() + 1).padStart(2, '0')}`;

                                  return (
                                    <React.Fragment key={tx.transactionId}>
                                      <tr 
                                        className={`hover:bg-[#FDF7FA]/60 transition-colors ${isInterest ? 'cursor-pointer' : ''}`}
                                        onClick={() => { 
                                          if(isInterest) {
                                            setInterestModalMonth(txMonthStr);
                                            setShowInterestModal(true);
                                          }
                                        }}
                                      >
                                        <td className="px-4 py-3 text-slate-500">
                                          {txDate.toLocaleDateString()}
                                        </td>
                                        <td className="px-4 py-3">
                                          <div className="flex items-center gap-2">
                                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${isCredit ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                                              {isInterest ? 'මාසික පොලිය (MONTHLY INTEREST)' : 
                                               isFdInterest ? 'ස්ථාවර තැන්පතු පොලිය (FD INTEREST)' : 
                                               isFdClosure ? 'ස්ථාවර තැන්පතු වසා දැමීම (FIXED DEPOSIT CLOSURE)' :
                                               tx.transactionType === 'INITIAL_DEPOSIT' ? 'පෙර ශේෂය (BROUGHT FORWARD)' :
                                               tx.transactionType === 'BROUGHT_FORWARD' ? 'පෙර ශේෂය (BROUGHT FORWARD)' :
                                               tx.transactionType === 'WITHDRAWAL' ? 'මුදල් ආපසු ගැනීම (WITHDRAWAL)' :
                                               tx.transactionType === 'DEPOSIT' ? (tx.reference && tx.reference.includes('Loan Disbursement') ? tx.reference : 'තැන්පතුව (DEPOSIT)') :
                                               tx.transactionType.replace('_', ' ')}
                                            </span>
                                            {isInterest && (
                                              <span className="text-[10px] text-[#880E4F] font-semibold bg-[#FDF2F8] px-1.5 py-0.5 rounded">
                                                Details
                                              </span>
                                            )}
                                          </div>
                                        </td>
                                        <td className="px-4 py-3 text-right text-rose-600 font-mono">
                                          {!isCredit ? `Rs. ${tx.amount.toLocaleString()}` : '-'}
                                        </td>
                                        <td className="px-4 py-3 text-right text-emerald-600 font-mono">
                                          {isCredit ? `Rs. ${tx.amount.toLocaleString()}` : '-'}
                                        </td>
                                        <td className="px-4 py-3 text-right font-bold text-slate-700 font-mono">
                                          Rs. {tx.balanceAfter.toLocaleString()}
                                        </td>
                                      </tr>
                                      </React.Fragment>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-12 text-center text-red-500 font-medium">Failed to load passbook.</div>
                )}
              </div>
            </div>
          </div>
        )}

        {showInterestModal && passbookData && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
              <div className="coop-gradient-primary px-6 py-4 flex justify-between items-center shrink-0">
                <h3 className="font-bold text-white flex items-center gap-2">
                  <Calculator size={18} /> {t('Monthly Interest Details')} (මාසික පොලී විස්තර)
                </h3>
                <button onClick={() => setShowInterestModal(false)} className="text-white/80 hover:text-white transition">
                  <X size={20} />
                </button>
              </div>
              <div className="p-6 overflow-y-auto bg-slate-50 flex-1">
                {(() => {
                  // Group daily balances by month
                  const balancesByMonth: { [monthStr: string]: any[] } = {};
                  (passbookData.dailyBalances || []).forEach((db: any) => {
                    const monthStr = db.recordDate.substring(0, 7); // YYYY-MM
                    if (!balancesByMonth[monthStr]) balancesByMonth[monthStr] = [];
                    balancesByMonth[monthStr].push(db);
                  });
                  
                  const sortedMonths = Object.keys(balancesByMonth).sort((a, b) => b.localeCompare(a));
                  
                  if (sortedMonths.length === 0) {
                    return (
                      <div className="flex flex-col items-center justify-center py-12 text-center">
                        <Calculator size={48} className="text-slate-300 mb-4" />
                        <h4 className="text-lg font-medium text-slate-700 mb-2">{t(`පොලී වාර්තා නොමැත (No interest records yet)`)}</h4>
                        <p className="text-slate-500 max-w-sm">
                          {t(`මෙම ගිණුම සඳහා දෛනික පොලී වාර්තා තවමත් සකසා නොමැත. දෛනික පොලිය ගණනය වන්නේ සෑම දිනකම මධ්‍යම රාත්‍රියේදී (End of Day) ය. අද දින ආරම්භ කළ ගිණුම් වල පොලී විස්තර හෙට දින සිට මෙතැනින් බලාගත හැක.`)}</p>
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-3">
                      {sortedMonths.map(monthStr => {
                        const monthDbs = balancesByMonth[monthStr];
                        
                        // Calculate minimum balance of the month
                        const minBalance = monthDbs.reduce((min, db) => {
                          const bal = db.closingBalance || db.endOfDayBalance || 0;
                          return min === null ? bal : Math.min(min, bal);
                        }, null as number | null) || 0;

                        // Get latest annual rate of the month
                        const latestDb = monthDbs[monthDbs.length - 1];
                        const annualRate = latestDb?.annualInterestRate != null ? parseFloat(latestDb.annualInterestRate) : 0.06;

                        // Calculate monthly interest using the minimum balance method
                        const monthlyInterest = (minBalance * annualRate) / 12;

                        const isExpanded = interestModalMonth === monthStr;
                        
                        return (
                          <div key={monthStr} className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm transition-all duration-200">
                            <div 
                              className="px-5 py-4 flex items-center justify-between cursor-pointer hover:bg-slate-50 select-none"
                              onClick={() => setInterestModalMonth(isExpanded ? '' : monthStr)}
                            >
                              <div className="flex items-center gap-3">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${isExpanded ? 'bg-blue-100 text-blue-600' : 'bg-slate-100 text-slate-500'}`}>
                                  {isExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                                </div>
                                <div>
                                  <h4 className="font-semibold text-slate-800 text-sm">
                                    {new Date(monthStr + '-01').toLocaleDateString(undefined, { year: 'numeric', month: 'long' })}
                                  </h4>
                                  <p className="text-xs text-slate-500 font-mono mt-0.5">{monthStr}</p>
                                </div>
                              </div>
                              <div className="text-right">
                                <span className="text-xs text-slate-400 block font-medium">මාසික පොලිය</span>
                                <span className="font-mono font-black text-emerald-600 text-sm">Rs. {monthlyInterest.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                              </div>
                            </div>
                            
                            {isExpanded && (
                              <div className="border-t border-slate-100 bg-slate-50/50 p-5 space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                                    <span className="text-slate-500 text-xs font-semibold block uppercase">මාසයේ අවම ශේෂය (Min Balance)</span>
                                    <span className="text-slate-800 text-base font-bold font-mono mt-1 block">Rs. {minBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                  </div>
                                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                                    <span className="text-slate-500 text-xs font-semibold block uppercase">වාර්ෂික පොලී අනුපාතය (Rate)</span>
                                    <span className="text-slate-800 text-base font-bold font-mono mt-1 block">{(annualRate * 100).toFixed(2)}%</span>
                                  </div>
                                </div>

                                <div className="bg-blue-50/70 p-4 rounded-xl border border-blue-100 flex items-center justify-between">
                                  <div>
                                    <span className="text-blue-700 text-xs font-black block uppercase">මාසිකව උපයා ඇති පොලිය (Total Earned)</span>
                                    <p className="text-slate-500 text-[10px] mt-0.5 font-medium">සූත්‍රය: (අවම ශේෂය රු. {minBalance.toLocaleString(undefined, { maximumFractionDigits: 2 })} × {(annualRate * 100).toFixed(2)}%) ÷ 12</p>
                                  </div>
                                  <span className="text-emerald-600 text-lg font-black font-mono">Rs. {monthlyInterest.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                </div>

                                <div className="border-t border-slate-200/60 pt-4">
                                  <h5 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">දෛනික ශේෂයන්ගේ ලේඛනය (Daily Balances List)</h5>
                                  <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-lg bg-white custom-scrollbar">
                                    <table className="w-full text-left text-[11px] border-collapse">
                                      <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 z-10">
                                        <tr>
                                          <th className="px-3 py-1.5 text-slate-500 font-bold">දිනය (Date)</th>
                                          <th className="px-3 py-1.5 text-right text-slate-500 font-bold">දෛනික ශේෂය (EOD Balance)</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100 font-mono">
                                        {monthDbs.sort((a: any, b: any) => new Date(a.recordDate).getTime() - new Date(b.recordDate).getTime()).map((db: any, idx: number) => {
                                          const bal = db.closingBalance || db.endOfDayBalance || 0;
                                          const isMin = bal === minBalance;
                                          return (
                                            <tr key={idx} className={`hover:bg-slate-50 transition-colors ${isMin ? 'bg-amber-50/70 font-semibold text-amber-900' : 'text-slate-600'}`}>
                                              <td className="px-3 py-1 flex items-center gap-1.5">
                                                {db.recordDate}
                                                {isMin && <span className="bg-amber-100 text-amber-800 text-[8px] px-1 py-0.5 rounded font-sans uppercase font-bold">අවම ශේෂය (Min)</span>}
                                              </td>
                                              <td className="px-3 py-1 text-right">Rs. {bal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                            </tr>
                                          );
                                        })}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        )}

      </div>
    );
  }

  if (activeTab === 'pawning_approvals') {
    return <PawningApprovalsView />;
  }

  if (activeTab === 'pawning_approvals') {

    return <PawningApprovalsView />;

  }



  if (activeTab === 'pawning') {
    return <PawningModule branchId={AuthService.getCurrentUser()?.branchId || 1} readOnly={readOnly} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-3 gap-4 shrink-0">
        <StatCard icon={Users}        label={t('මුළු සාමාජිකයින්')}    value={membersLoading ? '...' : members.filter(m => m.isMember !== false).length.toString()} color="text-[#880E4F]" />
        <StatCard icon={CreditCard}   label={t('Total Accounts')}   value={accountsLoading ? '...' : accounts.length.toString()} color="text-[#343194]" />
        <StatCard icon={UserPlus}     label={t('සාමාජික නොවන අය')}   value={membersLoading ? '...' : members.filter(m => m.isMember === false).length.toString()} color="text-[#930C53]" />
      </div>

      <div className="bg-white rounded-2xl p-6 pb-4 shadow-sm border border-[#EBDCE5]/60 flex flex-col">
        <div className="flex items-center justify-between mb-4 shrink-0">
          <h3 className="font-semibold text-slate-800 flex items-center gap-2"><Users size={16} className="text-[#880E4F]" /> {t('සාමාජිකයින් සහ ගනුදෙනුකරුවන්')}</h3>
          {!readOnly && (
            <button onClick={() => setShowMemberChoiceModal(true)}
              className="flex items-center gap-2 coop-gradient-primary text-white px-4 py-2 rounded-xl text-sm font-semibold transition shadow-sm">
              <UserPlus size={14} /> {t('ලියාපදිංචි කරන්න')}
            </button>
          )}
        </div>
        <div className="flex items-center gap-3 mb-4 shrink-0">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder={t('Search by name or NIC...')}
              className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 focus:border-[#880E4F]" />
          </div>
          <select value={memberTypeFilter} onChange={e => setMemberTypeFilter(e.target.value as any)}
            className="w-48 px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 bg-white text-slate-600 font-medium">
            <option value="ALL">{t('සියල්ල')}</option>
            <option value="MEMBERS">{t('සාමාජිකයින්')}</option>
            <option value="NON_MEMBERS">{t('සාමාජික නොවන අය')}</option>
          </select>
          <select value={ageFilter} onChange={e => setAgeFilter(e.target.value)}
            className="w-40 px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 bg-white text-slate-600 font-medium">
            <option value="ALL">{t('All Ages')}</option>
            <option value="ADULT">{t('Adults Only')}</option>
            <option value="CHILD">{t('Children Only')}</option>
          </select>
        </div>
        <div className="overflow-x-auto border border-slate-100 rounded-xl">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500 sticky top-0 z-10">
              <tr>
                <th className="px-4 py-3">{t('සාමාජිකයා / ගනුදෙනුකරු')}</th>
                <th className="px-4 py-3">{t('සාමාජික / සේවාලාභී අංකය')}</th>
                <th className="px-4 py-3">{t('NIC / Birth Cert. No.')}</th>
                <th className="px-4 py-3">{t('Accounts')}</th>
                <th className="px-4 py-3">{t('වර්ගය')}</th>
                <th className="px-4 py-3">{t('Status')}</th>
                <th className="px-4 py-3 text-right">{t('Action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {membersLoading ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <Loader2 className="animate-spin text-[#880E4F]" size={28} />
                      <span className="font-medium animate-pulse">{t('Loading members...')}</span>
                    </div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-8 text-slate-400">{t('කිසිදු සාමාජිකයෙකු හෝ ගනුදෙනුකරුවෙකු හමු නොවීය.')}</td></tr>
              ) : filtered.slice((membersPage - 1) * MEMBERS_PAGE_SIZE, membersPage * MEMBERS_PAGE_SIZE).map(m => (
                <tr key={m.memberId} className="hover:bg-[#FDF7FA]/60 transition">
                  <td className="px-4 py-3 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full coop-gradient-primary flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-sm">
                      {m.fullName.charAt(0)}
                    </div>
                    <span className="font-semibold text-slate-800">{m.nameWithInitials || m.fullName}</span>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-600">{m.membershipNumber || m.clientId || '-'}</td>
                  <td className="px-4 py-3">{m.nic}</td>
                  <td className="px-4 py-3">{getAccountCount(m.memberId)}</td>
                  <td className="px-4 py-3">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${m.isMember !== false ? 'bg-[#FDF2F8] text-[#880E4F] border border-[#EBDCE5]' : 'bg-slate-100 text-slate-600'}`}>
                      {m.isMember !== false ? t('සාමාජික') : t('සාමාජික නොවන')}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${m.status === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>{t(m.status || '')}</span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                        {m.ageCategory ? t(m.ageCategory) : t('ADULT')}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button onClick={() => { 
                          if (!loadedSlicesRef.current.fds) {
                            loadedSlicesRef.current.fds = true;
                            loadFdsSlice();
                          }
                          if (!loadedSlicesRef.current.loans) {
                            loadedSlicesRef.current.loans = true;
                            loadLoansSlice();
                          }
                          setSelectedMemberForAccounts(m);
                          setShowMemberAccountsModal(true);
                        }}
                        className="text-xs px-3 py-1.5 bg-[#FDF2F8] text-[#880E4F] border border-[#EBDCE5] rounded-lg font-semibold hover:bg-[#FCE7F3] transition flex items-center gap-1.5">
                        <CreditCard size={12} /> {t('View Accounts')}
                      </button>
                      <button onClick={() => { 
                          setForm(m as any);
                          setEditingOriginalForm(m as any);
                          setIsChildReg(m.ageCategory === 'CHILD');
                          setGuardianNic(m.guardianNic || '');
                          setGuardianMemberNo(m.guardianMemberNo || '');
                          if (m.guardianNic || m.guardianMemberNo) {
                            const g = members.filter(gm => (m.guardianNic && gm.nic === m.guardianNic) || (m.guardianMemberNo && gm.membershipNumber === m.guardianMemberNo))[0];
                            setSelectedGuardianData(g || null);
                          } else {
                            setSelectedGuardianData(null);
                          }
                          setShowRegModal(true);
                          if (m.memberId && !m.photographUrl && !m.digitalSignatureUrl) {
                            setProfileLoading(true);
                            AccountService.getMemberById(m.memberId)
                              .then((fullMember) => {
                                setForm(fullMember as any);
                                setEditingOriginalForm(fullMember as any);
                              })
                              .catch(() => {})
                              .finally(() => setProfileLoading(false));
                          }
                        }}
                        className="text-xs px-3 py-1.5 bg-slate-100 text-slate-700 border border-slate-200 rounded-lg font-semibold hover:bg-slate-200 transition flex items-center gap-1.5 inline-flex">
                        <User size={12} /> {t('Profile')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!membersLoading && filtered.length > MEMBERS_PAGE_SIZE && (
          <div className="flex items-center justify-between pt-3 mt-1 border-t border-slate-100 text-xs text-slate-500 shrink-0">
            <span>
              {t('Showing')} {(membersPage - 1) * MEMBERS_PAGE_SIZE + 1}–{Math.min(membersPage * MEMBERS_PAGE_SIZE, filtered.length)} {t('of')} {filtered.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={membersPage <= 1}
                onClick={() => setMembersPage(p => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                {t('Previous')}
              </button>
              <span className="font-semibold text-slate-700 px-1">
                {t('Page')} {membersPage} / {Math.ceil(filtered.length / MEMBERS_PAGE_SIZE)}
              </span>
              <button
                type="button"
                disabled={membersPage >= Math.ceil(filtered.length / MEMBERS_PAGE_SIZE)}
                onClick={() => setMembersPage(p => Math.min(Math.ceil(filtered.length / MEMBERS_PAGE_SIZE), p + 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                {t('Next')}
              </button>
            </div>
          </div>
        )}
      </div>

      {showMemberAccountsModal && selectedMemberForAccounts && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-2xl shadow-2xl overflow-hidden">
            <div className="coop-gradient-sidebar px-6 py-4 flex justify-between items-center border-b-4 border-[#343194]">
              <h3 className="font-bold text-white flex items-center gap-2">
                <CreditCard size={18} /> {t('Accounts for')} {selectedMemberForAccounts.nameWithInitials || selectedMemberForAccounts.fullName}
              </h3>
              <button onClick={() => setShowMemberAccountsModal(false)} className="text-white/80 hover:text-white transition">
                <X size={20} />
              </button>
            </div>
            <div className="p-6 max-h-[70vh] overflow-y-auto space-y-6">
              
              {(() => {
                const memberSavings = accounts.filter(a => a.memberId === selectedMemberForAccounts.memberId);
                const memberFds = fixedDeposits.filter(f => f.memberId === selectedMemberForAccounts.memberId);
                const memberLoans = loans.filter(l => l.memberId === selectedMemberForAccounts.memberId);
                const memberPawning: any[] = []; // Placeholder for future Pawning integration
                const totalMemberAccounts = memberSavings.length + memberFds.length + memberLoans.length + memberPawning.length;

                if (totalMemberAccounts === 0) {
                  return <p className="text-sm text-slate-500 italic text-center py-4">{t('No accounts found')}</p>;
                }

                return (
                  <>
                    {/* Savings Accounts */}
                    {memberSavings.length > 0 && (
                      <div>
                        <h4 className="font-bold text-slate-700 mb-3 flex items-center gap-2"><PiggyBank size={16} className="text-emerald-600"/> {t('Savings Accounts')}</h4>
                        <div className="space-y-2">
                          {memberSavings.map(a => (
                            <div key={a.id} onClick={() => { 
                                setSearch(a.accountNumber); 
                                setShowMemberAccountsModal(false); 
                                if(onTabChange) onTabChange('savings'); 
                              }} 
                              className="p-3 border border-slate-200 rounded-lg hover:border-[#880E4F] hover:bg-[#FDF2F8] cursor-pointer transition flex justify-between items-center group">
                              <div>
                                <p className="font-bold text-slate-800 group-hover:text-[#880E4F]">{a.accountNumber}</p>
                                <p className="text-xs text-slate-500">{a.accountType}</p>
                              </div>
                              <ChevronRight size={16} className="text-slate-400 group-hover:text-[#880E4F]" />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Fixed Deposits */}
                    {memberFds.length > 0 && (
                      <div>
                        <h4 className="font-bold text-slate-700 mb-3 flex items-center gap-2"><Lock size={16} className="text-amber-600"/> {t('Fixed Deposits')}</h4>
                        <div className="space-y-2">
                          {memberFds.map(f => (
                            <div key={f.id} onClick={() => { 
                                setFdSearch(f.fdNumber); 
                                setShowMemberAccountsModal(false); 
                                if(onTabChange) onTabChange('fds'); 
                              }} 
                              className="p-3 border border-slate-200 rounded-lg hover:border-[#880E4F] hover:bg-[#FDF2F8] cursor-pointer transition flex justify-between items-center group">
                              <div>
                                <p className="font-bold text-slate-800 group-hover:text-[#880E4F]">{f.fdNumber}</p>
                                <p className="text-xs text-slate-500">Rs. {Number(f.principalAmount).toLocaleString()}</p>
                              </div>
                              <ChevronRight size={16} className="text-slate-400 group-hover:text-[#880E4F]" />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Loans */}
                    {memberLoans.length > 0 && (
                      <div>
                        <h4 className="font-bold text-slate-700 mb-3 flex items-center gap-2"><FileText size={16} className="text-red-600"/> {t('Loan Accounts')}</h4>
                        <div className="space-y-2">
                          {memberLoans.map(l => {
                            const refNum = l.accountNumber || (l as any).applicationNumber || (l as any).loanNumber || (l.loanId ? 'REF-' + String(l.loanId).slice(0,8).toUpperCase() : 'Pending Loan');
                            const amt = Number(l.approvedAmount || l.requestedAmount || l.disbursedAmount || 0);
                            const statusLbl = l.currentStage === 'DISBURSED' || l.accountNumber ? t('නිකුත් කර ඇත (Active)') : (l.status === 'PENDING' || !l.accountNumber ? t('අනුමැතිය අපේක්ෂාවෙන් (Pending)') : l.status);
                            const typeName = typeof l.loanType === 'string' ? l.loanType : (l.loanType?.name || (l as any).loanTypeStr || 'Loan');
                            return (
                              <div key={l.id || l.loanId} onClick={() => { 
                                  setLoanSearch(refNum || l.memberId); 
                                  setShowMemberAccountsModal(false); 
                                  if(onTabChange) onTabChange('loans'); 
                                }} 
                                className="p-3 border border-slate-200 rounded-lg hover:border-[#880E4F] hover:bg-[#FDF2F8] cursor-pointer transition flex justify-between items-center group">
                                <div>
                                  <p className="font-bold text-slate-800 group-hover:text-[#880E4F]">{refNum}</p>
                                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                                    {t(typeName)} {amt > 0 ? `• Rs. ${amt.toLocaleString()}` : ''} <span className="text-[#880E4F] font-semibold">({statusLbl})</span>
                                  </p>
                                </div>
                                <ChevronRight size={16} className="text-slate-400 group-hover:text-[#880E4F]" />
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Pawning */}
                    {memberPawning.length > 0 && (
                      <div>
                        <h4 className="font-bold text-slate-700 mb-3 flex items-center gap-2"><Scale size={16} className="text-purple-600"/> {t('Pawning')}</h4>
                        <div className="space-y-2">
                          {memberPawning.map(p => {
                            const pNum = (p as any).ticketNumber || p.pawningNumber || (p as any).ticketId || (p.id ? 'PW-' + String(p.id).slice(0,8).toUpperCase() : 'Pawning Account');
                            return (
                              <div key={p.id} onClick={() => { 
                                  setShowMemberAccountsModal(false); 
                                }} 
                                className="p-3 border border-slate-200 rounded-lg hover:border-[#880E4F] hover:bg-[#FDF2F8] cursor-pointer transition flex justify-between items-center group">
                                <div>
                                  <p className="font-bold text-slate-800 group-hover:text-[#880E4F]">{pNum}</p>
                                  <p className="text-xs text-slate-500">{p.type || (p as any).itemName || 'Pawning'}</p>
                                </div>
                                <ChevronRight size={16} className="text-slate-400 group-hover:text-[#880E4F]" />
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}

            </div>
          </div>
        </div>
      )}

      {showMemberChoiceModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="coop-gradient-primary px-6 py-4 flex items-center justify-between text-white border-b-4 border-[#66093B]">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <UserPlus size={16} />
                {t('ලියාපදිංචි කිරීම් වර්ගය තෝරන්න (Select Type)')}
              </h3>
              <button 
                onClick={() => setShowMemberChoiceModal(false)} 
                className="text-white/80 hover:text-white transition bg-white/10 p-1 rounded-full"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-slate-600 text-center mb-6 text-sm font-semibold">
                {t('ලියාපදිංචි කරනු ලබන්නේ සමිතියේ සාමාජිකයෙක්ද? නැතහොත් සාමාජික නොවන අයෙක්ද?')}
              </p>
              
              <button 
                onClick={() => {
                  setForm({ ...initialFormState, isMember: true });
                  setEditingOriginalForm(null);
                  setShowMemberChoiceModal(false);
                  setShowRegModal(true);
                }}
                className="w-full flex items-center justify-center gap-3 bg-[#FDF2F8] hover:bg-[#FCE7F3] text-[#880E4F] border-2 border-[#EBDCE5] py-3.5 rounded-xl font-bold text-sm transition-all"
              >
                <UserPlus size={18} />
                {t('ඔව්, සාමාජිකයෙක් (Yes, Member)')}
              </button>

              <button 
                onClick={() => {
                  setForm({ ...initialFormState, isMember: false });
                  setEditingOriginalForm(null);
                  setShowMemberChoiceModal(false);
                  setShowRegModal(true);
                }}
                className="w-full flex items-center justify-center gap-3 bg-slate-50 hover:bg-slate-100 text-slate-700 border-2 border-slate-200 py-3.5 rounded-xl font-bold text-sm transition-all"
              >
                <Users size={18} />
                {t('නැත, සාමාජික නොවන අයෙක් (No, Non-Member)')}
              </button>
            </div>
          </div>
        </div>
      )}

      {showRegModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
            {/* Header / Letterhead */}
            <div className="coop-gradient-primary px-6 py-5 flex justify-between items-center shrink-0 border-b-4 border-[#66093B]">
              <div className="flex items-center gap-4">
                <img src={logo} alt="HMCS Logo" className="w-12 h-12 rounded-md object-cover border border-white/20 shadow-sm bg-white" />
                <div>
                  <h2 className="text-xl font-bold text-white tracking-wide uppercase">{user.branchName ? t(user.branchName) : t(getBranchName(user.branchId))}</h2>
                  <p className="text-white/80 text-sm">{(form as any).memberId ? t('Edit Profile') : form.isMember ? t('Register New Member') : t('Register Non-Member')}</p>
                </div>
              </div>
              <button onClick={() => setShowRegModal(false)} className="text-white/80 hover:text-white transition bg-white/10 p-1.5 rounded-full">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleRegister} className="flex flex-col flex-1 overflow-hidden" noValidate>
              <div className="flex-1 overflow-y-auto p-6 bg-slate-50">
                {regError && <div className="mb-6 p-4 bg-red-50 text-red-700 rounded-lg text-sm border-l-4 border-red-500 font-medium shadow-sm">{regError}</div>}
                
                <div className="space-y-8">
                  {/* Section 1: Identification */}
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-4 pb-2 border-b border-slate-100 flex items-center gap-2">
                      <FileText size={16} className="text-green-600"/> {t('Identification Details')}
                      <span className="ml-2 px-2 py-0.5 rounded text-xs bg-slate-100 text-slate-600 font-semibold border border-slate-200">{form.isMember ? t('Society Member') : t('Non-Member')}</span>
                    </h3>
                  
                  {!form.isMember && (
                    <div className="mb-5">
                      <label className="block text-xs font-bold text-slate-600 mb-1.5">{t('Age Category')} <span className="text-red-500">*</span></label>
                      <select required value={isChildReg ? 'child' : 'adult'} onChange={e => setIsChildReg(e.target.value === 'child')}
                        className="w-full max-w-sm border border-slate-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-slate-50/50">
                        <option value="adult">{t('Adult (18+)')}</option>
                        <option value="child">{t('Child (Under 18)')}</option>
                      </select>
                    </div>
                  )}

                  {isChildReg ? (
                    <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl mb-5 space-y-4 shadow-sm">
                      <div className="flex gap-2">
                        <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                        <p className="text-xs text-amber-800 font-medium leading-relaxed">
                          {t('Children (under 18) cannot be official members. A Guardian\'s NIC is required to proceed. Please enter the child\'s Birth Certificate Number in the NIC field below.')}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        {selectedGuardianData ? (
                          <div className="col-span-2 p-4 bg-white border border-amber-300 rounded-xl flex items-center justify-between shadow-sm">
                            <div className="flex items-center gap-4">
                              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-200 to-amber-300 flex items-center justify-center text-amber-800 font-bold shadow-inner">
                                {selectedGuardianData.fullName.charAt(0)}
                              </div>
                              <div>
                                <div className="font-bold text-slate-800 text-sm mb-0.5">{selectedGuardianData.nameWithInitials || selectedGuardianData.fullName}</div>
                                <div className="text-xs text-slate-500 font-medium flex gap-3">
                                  <span className="flex items-center gap-1"><span className="text-slate-400">NIC:</span> {selectedGuardianData.nic}</span>
                                  {selectedGuardianData.membershipNumber && <span className="flex items-center gap-1"><span className="text-slate-400">CID:</span> {selectedGuardianData.membershipNumber}</span>}
                                </div>
                              </div>
                            </div>
                            <button type="button" onClick={() => { setSelectedGuardianData(null); setGuardianNic(''); setGuardianMemberNo(''); setGuardianSearch(''); }} className="text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 px-3 py-1.5 rounded-lg border border-amber-200 transition">
                              {t('Change Guardian')}
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="col-span-2 relative">
                              <label className="block text-xs font-bold text-amber-800 mb-1.5">{t('Search & Auto-fill Guardian')}</label>
                              <div className="relative">
                                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-amber-600" />
                                <input value={guardianSearch} onChange={e => handleGuardianSearch(e.target.value)} placeholder={t('Search Guardian by Name, NIC, or ID...')}
                                  className="w-full pl-9 pr-4 py-2 border border-amber-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white" />
                              </div>
                              {showGuardianDropdown && guardianSearchResults.length > 0 && (
                                <div className="absolute z-50 w-full mt-1 bg-white border border-amber-200 rounded-lg shadow-xl max-h-48 overflow-y-auto">
                                  {guardianSearchResults.map(m => (
                                    <div key={m.memberId} onClick={() => selectGuardian(m)} className="px-4 py-2 hover:bg-amber-50 cursor-pointer border-b border-amber-50 last:border-0">
                                      <div className="font-semibold text-sm text-slate-800">{m.nameWithInitials || m.fullName}</div>
                                      <div className="text-xs text-slate-500 flex justify-between mt-0.5">
                                        <span>NIC: {m.nic}</span>
                                        <span className="font-medium text-amber-700">{m.membershipNumber || 'Non-Member'}</span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-amber-800 mb-1.5">{t('Guardian NIC')} <span className="text-red-500">*</span></label>
                              <input required value={guardianNic} onChange={e => setGuardianNic(e.target.value)} placeholder="e.g. 198XXXXXXXXX"
                                pattern="^([0-9]{9}[vVxX]|[0-9]{12})?$" title="NIC must be 9 digits followed by V or X, or 12 digits"
                                className="w-full border border-amber-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white [&:not(:placeholder-shown):invalid]:border-red-500 [&:not(:placeholder-shown):invalid]:ring-1 [&:not(:placeholder-shown):invalid]:ring-red-500 [&:not(:placeholder-shown):invalid]:text-red-600 transition-colors" />
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-amber-800 mb-1.5">{t('Guardian ID')}</label>
                              <input value={guardianMemberNo} onChange={e => setGuardianMemberNo(e.target.value)} placeholder="(Optional)"
                                className="w-full border border-amber-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white" />
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  ) : null}

                  <div className="grid grid-cols-2 gap-5">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1.5">{form.isMember ? t('Membership Number') : isChildReg ? t('Child ID') : t('Client ID')} <span className="text-red-500">*</span></label>
                      <input required value={form.membershipNumber} onChange={e => setForm(p => ({ ...p, membershipNumber: e.target.value }))} placeholder={form.isMember ? "e.g. M-1025" : isChildReg ? "e.g. CH-8042" : "e.g. C-8042"}
                        className="w-full border border-slate-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-slate-50/50" />
                    </div>
                  </div>
                </div>

                {/* Section 2: Personal Information */}
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-4 pb-2 border-b border-slate-100 flex items-center gap-2"><UserPlus size={16} className="text-green-600"/> {t('Personal Information')}</h3>
                  <div className="grid grid-cols-2 gap-5 mb-5">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1.5">{isChildReg ? t('Birth Certificate No.') : t('National Identity Card (NIC)')} <span className="text-red-500">*</span></label>
                      <input required value={form.nic} onChange={e => setForm(p => ({ ...p, nic: e.target.value }))} placeholder={isChildReg ? "Birth Certificate Number" : "e.g. 199XXXXXXXXX"}
                        pattern={isChildReg ? undefined : "^([0-9]{9}[vVxX]|[0-9]{12})$"} title={isChildReg ? "" : "NIC must be 9 digits followed by V or X, or 12 digits"}
                        className="w-full border border-slate-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-slate-50/50 [&:not(:placeholder-shown):invalid]:border-red-500 [&:not(:placeholder-shown):invalid]:ring-1 [&:not(:placeholder-shown):invalid]:ring-red-500 [&:not(:placeholder-shown):invalid]:text-red-600 transition-colors" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1.5">{t('Name with Initials')} <span className="text-red-500">*</span></label>
                      <input required value={form.nameWithInitials} onChange={e => setForm(p => ({ ...p, nameWithInitials: e.target.value }))} placeholder="e.g. A.B.C. Perera"
                        className="w-full border border-slate-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-slate-50/50 [&:not(:placeholder-shown):invalid]:border-red-500 [&:not(:placeholder-shown):invalid]:ring-1 [&:not(:placeholder-shown):invalid]:ring-red-500 [&:not(:placeholder-shown):invalid]:text-red-600 transition-colors" />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-xs font-bold text-slate-600 mb-1.5">{t('Full Name (English)')} <span className="text-red-500">*</span></label>
                      <input required value={form.fullName} onChange={e => setForm(p => ({ ...p, fullName: e.target.value }))} placeholder="e.g. Amal Perera"
                        pattern="^[a-zA-Z\s]+$" title="Name must contain only alphabets and spaces"
                        className="w-full border border-slate-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-slate-50/50 [&:not(:placeholder-shown):invalid]:border-red-500 [&:not(:placeholder-shown):invalid]:ring-1 [&:not(:placeholder-shown):invalid]:ring-red-500 [&:not(:placeholder-shown):invalid]:text-red-600 transition-colors" />
                    </div>

                  </div>
                  
                  <div className="grid grid-cols-3 gap-5">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1.5">{t('Date of Birth')} <span className="text-red-500">*</span></label>
                      <input required type="date" value={form.dateOfBirth} onChange={e => setForm(p => ({ ...p, dateOfBirth: e.target.value }))}
                        max={isChildReg ? new Date().toISOString().split('T')[0] : new Date(new Date().setFullYear(new Date().getFullYear() - 18)).toISOString().split('T')[0]}
                        className="w-full border border-slate-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-slate-50/50 [&:not(:placeholder-shown):invalid]:border-red-500 [&:not(:placeholder-shown):invalid]:ring-1 [&:not(:placeholder-shown):invalid]:ring-red-500 [&:not(:placeholder-shown):invalid]:text-red-600 transition-colors" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1.5">{t('Gender')} <span className="text-red-500">*</span></label>
                      <select required value={form.gender} onChange={e => setForm(p => ({ ...p, gender: e.target.value }))}
                        className="w-full border border-slate-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-slate-50/50">
                        <option value="MALE">{t('Male')}</option>
                        <option value="FEMALE">{t('Female')}</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1.5">{t('Marital Status')} <span className="text-red-500">*</span></label>
                      <select required value={form.maritalStatus} onChange={e => setForm(p => ({ ...p, maritalStatus: e.target.value }))}
                        className="w-full border border-slate-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-slate-50/50">
                        <option value="UNMARRIED">{t('Unmarried')}</option>
                        <option value="MARRIED">{t('Married')}</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Section 3: Contact Details */}
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-4 pb-2 border-b border-slate-100 flex items-center gap-2"><MapPin size={16} className="text-green-600"/> {t('Address')} & {t('Contact Number')}</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-bold text-slate-600 mb-1.5">{t('Address')} <span className="text-red-500">*</span></label>
                      <textarea required rows={2} value={form.address} onChange={e => setForm(p => ({ ...p, address: e.target.value }))}
                        className="w-full border border-slate-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-slate-50/50" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1.5">{t('Province')}</label>
                      <input value={form.province} onChange={e => setForm(p => ({ ...p, province: e.target.value }))}
                        className="w-full border border-slate-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-slate-50/50" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1.5">{t('Contact Number')} <span className="text-red-500">*</span></label>
                      <input required value={form.contactNumber} onChange={e => setForm(p => ({ ...p, contactNumber: e.target.value }))} placeholder="07X XXXXXXX"
                        pattern="^(\+?[0-9]{10,12})?$" title="Contact number must be 10 to 12 digits"
                        className="w-full border border-slate-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-slate-50/50 [&:not(:placeholder-shown):invalid]:border-red-500 [&:not(:placeholder-shown):invalid]:ring-1 [&:not(:placeholder-shown):invalid]:ring-red-500 [&:not(:placeholder-shown):invalid]:text-red-600 transition-colors" />
                    </div>
                  </div>
                </div>

                {/* Section 4: Membership & Shares */}
                {form.isMember && (
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-4 pb-2 border-b border-slate-100 flex items-center gap-2"><Award size={16} className="text-green-600"/> {t('Membership Details')}</h3>
                    <div className="grid grid-cols-2 gap-5 mb-5">
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1.5">{t('Number of Shares')}</label>
                        <input type="number" min="0" step="1" value={form.numberOfShares} onChange={e => setForm(p => ({ ...p, numberOfShares: e.target.value }))} placeholder="e.g. 10"
                          className="w-full border border-slate-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-slate-50/50" />
                        {form.numberOfShares && (
                          <div className="text-xs text-green-700 font-bold mt-1.5 ml-1">
                            මුළු අරමුදල: රු. {(Number(form.numberOfShares) * (Number(localStorage.getItem('SYS_SHARE_PRICE')) || 100.0)).toFixed(2)} (1 කොටසක් = රු. {Number(localStorage.getItem('SYS_SHARE_PRICE')) || 100.0})
                          </div>
                        )}
                      </div>
                    </div>
                    
                    <div className="p-4 bg-blue-50/50 border border-blue-100 rounded-lg">
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input type="checkbox" checked={form.belongsToOtherSociety} onChange={e => setForm(p => ({ ...p, belongsToOtherSociety: e.target.checked }))} 
                          className="w-5 h-5 text-green-600 rounded border-slate-300 focus:ring-green-500" />
                        <span className="text-sm font-bold text-slate-700">{t('Belongs to another society?')}</span>
                      </label>
                      {form.belongsToOtherSociety && (
                        <div className="mt-3 ml-8">
                          <label className="block text-xs font-bold text-slate-600 mb-1.5">{t('Other Society Name')}</label>
                          <input value={form.otherSocietyName} onChange={e => setForm(p => ({ ...p, otherSocietyName: e.target.value }))}
                            className="w-full max-w-md border border-slate-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-white" />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Digital Documents for both Members and Non-Members */}
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-4 pb-2 border-b border-slate-100 flex items-center gap-2">
                    <FileImage size={16} className="text-green-600"/> {t('Digital Documents')}
                    {profileLoading && (
                      <span className="ml-auto text-xs font-medium normal-case text-slate-500 flex items-center gap-1.5">
                        <Loader2 size={13} className="animate-spin text-green-600" /> Loading photo & signature...
                      </span>
                    )}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1.5">{t('Photograph')} <span className="text-[10px] text-slate-400 font-normal ml-1">(Max 5MB | JPG, PNG)</span></label>
                      <input type="file" accept="image/jpeg,image/png" onChange={handlePhotoUpload}
                        className="w-full border border-slate-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-slate-50/50 file:mr-4 file:py-1.5 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-green-600 file:text-white hover:file:bg-green-700 cursor-pointer shadow-sm transition" />
                      
                      {photoProgress > 0 && photoProgress < 100 && (
                        <div className="w-full bg-slate-200 rounded-full h-1.5 mt-2 overflow-hidden">
                          <div className="bg-green-500 h-1.5 rounded-full transition-all duration-75" style={{ width: `${photoProgress}%` }}></div>
                        </div>
                      )}
                      
                      {form.photographUrl && (
                        <div className="mt-3 flex items-start gap-3 p-2 bg-green-50/50 rounded-lg border border-green-100 w-fit">
                          <img src={form.photographUrl} alt="Photograph Preview" className="w-12 h-12 rounded object-cover border border-green-200 shadow-sm" />
                          <p className="text-xs text-green-700 font-medium flex items-center gap-1.5 mt-1 pr-2"><CheckCircle size={14}/> Photo successfully attached</p>
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1.5">{t('Digital Signature')} <span className="text-[10px] text-slate-400 font-normal ml-1">(Max 5MB | JPG, PNG)</span></label>
                      <input type="file" accept="image/jpeg,image/png" onChange={handleSignatureUpload}
                        className="w-full border border-slate-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-slate-50/50 file:mr-4 file:py-1.5 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-green-600 file:text-white hover:file:bg-green-700 cursor-pointer shadow-sm transition" />
                      
                      {signatureProgress > 0 && signatureProgress < 100 && (
                        <div className="w-full bg-slate-200 rounded-full h-1.5 mt-2 overflow-hidden">
                          <div className="bg-green-500 h-1.5 rounded-full transition-all duration-75" style={{ width: `${signatureProgress}%` }}></div>
                        </div>
                      )}
                      
                      {form.digitalSignatureUrl && (
                        <div className="mt-3 flex items-start gap-3 p-2 bg-green-50/50 rounded-lg border border-green-100 w-fit">
                          <img src={form.digitalSignatureUrl} alt="Signature Preview" className="h-12 object-contain bg-white rounded border border-green-200 shadow-sm px-2" />
                          <p className="text-xs text-green-700 font-medium flex items-center gap-1.5 mt-1 pr-2"><CheckCircle size={14}/> Signature successfully attached</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="bg-slate-50 p-4 px-6 flex justify-end gap-4 border-t border-slate-200">
                <button type="button" onClick={() => setShowRegModal(false)} className="px-6 py-2.5 text-slate-600 bg-white border border-slate-300 hover:bg-slate-50 hover:text-slate-900 rounded-lg font-bold text-sm transition shadow-sm">
                  {t('Cancel')}
                </button>
                {hasFormChanged && (
                  <button type="submit" disabled={loading || profileLoading} className="px-8 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-lg font-bold text-sm shadow-md disabled:opacity-60 transition flex items-center gap-2">
                    {loading ? t('Processing...') : <><CheckCircle size={18}/> {(form as any).memberId ? t('Save Changes') : t('Authorize & Register')}</>}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MUI-style Confirmation Modal */}
      {confirmModal.isOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-6">
              <h3 className="text-lg font-bold text-slate-800 mb-2">{confirmModal.title}</h3>
              <p className="text-slate-600 text-sm leading-relaxed">{confirmModal.message}</p>
            </div>
            <div className="bg-slate-50 px-6 py-4 flex justify-end gap-3 border-t border-slate-100">
              <button 
                onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))} 
                className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200 rounded-lg transition"
              >
                {t(`අවලංගු කරන්න`)}</button>
              <button 
                onClick={confirmModal.onConfirm} 
                className="px-4 py-2 text-sm font-bold text-white coop-gradient-primary hover:opacity-95 rounded-lg shadow transition"
              >
                {t(`තහවුරු කරන්න`)}</button>
            </div>
          </div>
        </div>
      )}

        {/* View Account Modal */}
        {viewAccount && (
          <ViewAccountModal 
            account={viewAccount} 
            members={members} 
            onClose={() => setViewAccount(null)} 
          />
        )}

      </div>
    );
}

function FieldHandoversView({ members, loans }: { members: any[]; loans: any[] }) {
  const { t } = useLanguage();
  const [allCollections, setAllCollections] = useState<any[]>([]);
  const [collections, setCollections] = useState<any[]>([]);
  const [handoversSummary, setHandoversSummary] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmState, setConfirmState] = useState<{ isOpen: boolean; officer: string; collectionId: string; memberName: string; amount: number } | null>(null);
  const [acceptedCollections, setAcceptedCollections] = useState<string[]>([]);
  const [filterDate, setFilterDate] = useState<string>('');
  const user = AuthService.getCurrentUser();

  const fetchHandovers = () => {
    setLoading(true);
    LoanService.getPendingFieldCollections(user?.branchId || 1)
      .then(data => {
        setAllCollections(data);
      })
      .catch((e) => console.error('Failed to fetch handovers', e))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchHandovers();
  }, []);

  useEffect(() => {
    const filtered = allCollections.filter((item: any) => {
      if (!filterDate) return true;
      if (!item.createdAt) return false;
      let dateStr = "";
      if (typeof item.createdAt === 'string') {
        dateStr = item.createdAt.split('T')[0].split(' ')[0];
      } else if (Array.isArray(item.createdAt)) {
        dateStr = `${item.createdAt[0]}-${String(item.createdAt[1]).padStart(2, '0')}-${String(item.createdAt[2]).padStart(2, '0')}`;
      } else {
         const d = new Date(item.createdAt);
         dateStr = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
      }
      return dateStr === filterDate;
    });

    filtered.sort((a: any, b: any) => {
      if (a.status === 'PENDING' && b.status !== 'PENDING') return -1;
      if (a.status !== 'PENDING' && b.status === 'PENDING') return 1;
      
      const getTime = (dateVal: any) => {
        if (!dateVal) return 0;
        if (typeof dateVal === 'string') return new Date(dateVal).getTime();
        if (Array.isArray(dateVal)) return new Date(dateVal[0], dateVal[1] - 1, dateVal[2], dateVal[3] || 0, dateVal[4] || 0, dateVal[5] || 0).getTime();
        return new Date(dateVal).getTime();
      };
      
      return getTime(b.createdAt) - getTime(a.createdAt);
    });

    setCollections(filtered);

    const grouped = filtered.reduce((acc: any, curr: any) => {
      if (curr.status !== 'PENDING') return acc;
      const officer = curr.fieldOfficerUsername || curr.collectedBy;
      if (!acc[officer]) acc[officer] = { officer, total: 0, count: 0 };
      acc[officer].total += Number(curr.amount);
      acc[officer].count += 1;
      return acc;
    }, {});
    setHandoversSummary(Object.values(grouped));
  }, [allCollections, filterDate]);

  const executeAccept = async () => {
    if (!confirmState) return;
    try {
      await LoanService.handoverSingleFieldCash(confirmState.collectionId, {
        tellerUsername: user?.username,
        branchId: user?.branchId
      });
      (window as any).showToast('සාර්ථකව භාරගන්නා ලදී! (Handover Accepted)');
      setAcceptedCollections(prev => [...prev, confirmState.collectionId]);
    } catch (e: any) {
      (window as any).showToast('දෝෂයකි: ' + (e.response?.data?.error || e.message));
    } finally {
      setConfirmState(null);
    }
  };

  const handleAcceptClick = (item: any, memberName: string) => {
    setConfirmState({ 
      isOpen: true, 
      officer: item.fieldOfficerUsername || item.collectedBy, 
      collectionId: item.id,
      memberName: memberName,
      amount: Number(item.amount) 
    });
  };

  if (loading) return <div className="text-center p-10"><span className="animate-pulse">Loading...</span></div>;

  return (
    <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#EBDCE5]/60">
      <div className="flex items-center justify-between mb-6">
        <h3 className="font-semibold text-slate-800 flex items-center gap-2">
          <Briefcase size={18} className="text-[#880E4F]" /> {t(`පවරා ඇති ක්ෂේත්‍ර නිලධාරී මුදල් භාරගැනීම් (Field Officer Handovers)`)}</h3>
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-slate-600">{t(`දිනය (Date):`)}</span>
          <input 
            type="date" 
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-700 outline-none focus:border-[#880E4F] focus:ring-1 focus:ring-[#880E4F] transition-shadow"
          />
        </div>
      </div>
      {collections.length === 0 ? (
        <p className="text-slate-500 text-sm">{t(`මේ මොහොතේ ක්ෂේත්‍ර නිලධාරීන්ගෙන් භාරගැනීමට මුදල් නොමැත. (No pending handovers from field officers at this moment.)`)}</p>
      ) : (
        <div className="border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <table className="w-full text-left text-sm border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[12px] font-semibold uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4 border border-slate-200">{t(`සාමාජිකයා (Member)`)}</th>
                <th className="px-6 py-4 border border-slate-200">{t(`ලිපිනය (Address)`)}</th>
                <th className="px-6 py-4 border border-slate-200">{t(`ණය අංකය (Loan No)`)}</th>
                <th className="px-6 py-4 border border-slate-200">{t(`දිනය (Date)`)}</th>
                <th className="px-6 py-4 text-right border border-slate-200">{t(`මුදල (Amount)`)}</th>
                <th className="px-6 py-4 text-center border border-slate-200">{t(`ක්‍රියාව (Action)`)}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {collections.map((item, i) => {
                const loan = loans.find(l => l.loanId === item.loanId || l.id === item.loanId);
                const member = members.find(m => m.memberId === loan?.memberId || m.id === loan?.memberId);
                const officerName = item.fieldOfficerUsername || item.collectedBy;
                return (
                  <tr key={i} className="hover:bg-[#FDF7FA]/60 transition-colors bg-white">
                    <td className="px-6 py-4 border border-slate-200">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-[#FDF2F8] text-[#880E4F] flex items-center justify-center font-bold shrink-0">
                          <User size={14} />
                        </div>
                        <div>
                          <div className="font-bold text-slate-800 text-[13px]">{member?.fullName || 'නොදන්නා'}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-slate-600 text-[12px] border border-slate-200" title={member?.address}>
                      {member?.address || 'N/A'}
                    </td>
                    <td className="px-6 py-4 text-slate-700 font-mono text-[13px] font-bold border border-slate-200">
                      {loan?.accountNumber || item.loanId?.substring(0,8) || 'N/A'}
                    </td>
                    <td className="px-6 py-4 text-slate-500 text-[12px] border border-slate-200">
                      {(() => {
                        let d = new Date();
                        if (typeof item.createdAt === 'string') d = new Date(item.createdAt);
                        else if (Array.isArray(item.createdAt)) d = new Date(item.createdAt[0], item.createdAt[1] - 1, item.createdAt[2], item.createdAt[3] || 0, item.createdAt[4] || 0, item.createdAt[5] || 0);
                        else if (item.createdAt) d = new Date(item.createdAt);
                        return d.toLocaleString('si-LK');
                      })()}
                    </td>
                    <td className="px-6 py-4 text-right border border-slate-200">
                      <span className="font-mono text-[14px] font-black text-slate-800">
                        Rs. {Number(item.amount).toLocaleString(undefined, {minimumFractionDigits: 2})}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center border border-slate-200">
                      {item.status === 'HANDED_OVER' || acceptedCollections.includes(item.id) ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-100 text-emerald-800 font-bold rounded-lg text-[11px]">
                          <CheckCircle size={14} /> {t(`භාරගන්නා ලදී`)}</span>
                      ) : (
                          <button 
                            onClick={() => handleAcceptClick(item, member?.fullName || 'නොදන්නා')} 
                            className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-bold rounded-lg shadow-sm transition inline-flex items-center gap-2 text-[11px]"
                            title={`Accept cash (Rs. ${Number(item.amount).toLocaleString()})`}
                          >
                            <CheckCircle size={14} /> {t(`භාරගන්න`)}</button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Confirmation Dialog */}
      {confirmState?.isOpen && (
        <ConfirmDialog
          isOpen={true}
          title={t(`මුදල් භාරගැනීම තහවුරු කරන්න`)}
          message={`ඔබට විශ්වාසද ${confirmState.memberName} මහතා/මහත්මියගේ එකතු කිරීමෙන් Rs. ${confirmState.amount.toLocaleString(undefined, {minimumFractionDigits: 2})} ක මුදලක් භාරගැනීමට අවශ්‍ය බව?`}
          confirmText={t(`ඔව්, භාරගන්න`)}
          cancelText={t(`අවලංගු කරන්න`)}
          variant="info"
          onConfirm={executeAccept}
          onCancel={() => setConfirmState(null)}
        />
      )}
    </div>
  );
}

function BankServiceManagerView() {
  const { t } = useLanguage();
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-4">
        <StatCard icon={Shield}   label="Active Directives" value="4"    color="text-purple-600" />
        <StatCard icon={FileText} label="Loans Under Review" value="9"   color="text-amber-600" />
        <StatCard icon={Bell}     label="Compliance Alerts"  value="2"   color="text-red-600" />
      </div>
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
        <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2"><Shield size={16} /> Loan Compliance Queue</h3>
        {[
          { name: 'K.D. Perera', amount: 250000, status: 'PENDING', date: '2026-06-01' },
          { name: 'S.M. Silva',  amount: 500000, status: 'PENDING', date: '2026-06-02' },
        ].map((l, i) => <QueueRow key={i} {...l} actionLabel="Issue Directive" actionColor="coop-gradient-primary" onAction={() => (window as any).showToast('Directive issued!')} />)}
      </div>
    </div>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────────
function FieldOfficerView({ activeTab, setTab }: { activeTab: string; setTab?: (tab: string) => void }) {
  const { t } = useLanguage();
  const [loans, setLoans] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedLoan, setSelectedLoan] = useState<any>(null);
  const [evaluationNotes, setEvaluationNotes] = useState('');
  const [evaluationStatus, setEvaluationStatus] = useState('RECOMMENDED');
  const [submitting, setSubmitting] = useState(false);

  const [evalTab, setEvalTab] = useState<'pending' | 'history'>('pending');

  const [evaluationDocs, setEvaluationDocs] = useState<string[]>([]);
  const [viewingHistoryLoan, setViewingHistoryLoan] = useState<any>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [members, setMembers] = useState<any[]>([]);

  const getMemberName = (memberId: string) => {
    const m = members.find(mem => mem.memberId === memberId);
    return m ? (m.nameWithInitials || m.fullName || m.fullNameSinhala || 'Unknown') : 'Unknown';
  };

  // Mobile Collection States
  const [searchAccNum, setSearchAccNum] = useState('');
  const [searchedLoan, setSearchedLoan] = useState<any>(null);
  const [searchError, setSearchError] = useState('');

  const fetchLoans = () => {
    setLoading(true);
    LoanService.getLoans().then(setLoans).catch(() => {}).finally(() => setLoading(false));
  };

  const handleSearchLoan = async () => {
    if (!searchAccNum.trim()) {
      setSearchError('කරුණාකර ගිණුම් අංකයක් ඇතුලත් කරන්න');
      return;
    }
    setSearchError('');
    setSearchedLoan(null);
    setLoading(true);
    try {
      const currentUser = AuthService.getCurrentUser();
      const branchLoans = currentUser?.branchId 
        ? await LoanService.getBranchLoans(currentUser.branchId) 
        : await LoanService.getGlobalLoans();
        
      const found = branchLoans.find((l: any) => l.accountNumber === searchAccNum.trim());
      if (!found) {
        setSearchError('මෙම ගිණුම් අංකය සඳහා ණයක් මෙම ශාඛාවෙන් සොයාගත නොහැකි විය.');
      } else if (found.status !== 'ACTIVE' && found.currentStage !== 'DISBURSED') {
        setSearchError('මෙම ණය ගිණුම දැනට සක්‍රීය තත්වයේ නොමැත.');
      } else {
        setSearchedLoan(found);
      }
    } catch (e) {
      setSearchError('සෙවීමේදී දෝෂයක් ඇති විය.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLoans();
    AccountService.getBranchMembers().then(setMembers).catch(() => {});
  }, []);

  const user = AuthService.getCurrentUser();
  // Fallback to known UUID if the auth service hasn't been restarted to provide user.userId
  const currentUserId = user?.userId || (user?.username === 'field_hkw' ? '5c64fca7-e8d7-454f-b882-467b904d5dbb' : null);
  const assignedLoans = loans.filter(l => l.evaluatorId === currentUserId && l.evaluationStatus === 'ASSIGNED');
  const completedLoans = loans.filter(l => l.evaluatorId === currentUserId && l.evaluationStatus !== 'ASSIGNED');

  const [collectionBalance, setCollectionBalance] = useState(0);
  const [showCollectModal, setShowCollectModal] = useState(false);
  const [collectAmount, setCollectAmount] = useState('');
  const [collectionLoan, setCollectionLoan] = useState<any>(null);
  const [collectDate, setCollectDate] = useState<string>(new Date().toLocaleDateString('en-CA'));
  const [selectedLoanForDetails, setSelectedLoanForDetails] = useState<any>(null);

  // New UI states
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [myCollections, setMyCollections] = useState<any[]>([]);
  const [collectionHistoryFilter, setCollectionHistoryFilter] = useState('');

  const fetchMyCollections = async () => {
    try {
      if (user?.username) {
        const all = await LoanService.getFieldCollectionHistory(user.username);
        setMyCollections(all);
      }
    } catch (e) {}
  };

  const fetchFieldBalance = async () => {
    try {
      if (user?.username) {
        const bal = await LoanService.getFieldCollectionBalance(user.username);
        setCollectionBalance(bal);
      }
    } catch(e) {}
  };

  useEffect(() => {
    if (activeTab === 'handover' || activeTab === 'overview' || activeTab === 'collection') {
      fetchFieldBalance();
    }
    if (activeTab === 'collection') {
      fetchMyCollections();
    }
  }, [activeTab, user?.username, loans.length]);

  const collectionList = loans.filter(l => l.status === 'ACTIVE' && l.evaluatorId === currentUserId && (l.repaymentMethod === 'FIELD_COLLECTION' || l.applicationData?.repaymentMethod === 'FIELD_COLLECTION'));

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      Array.from(e.target.files).forEach(file => {
        if (file.size > 5 * 1024 * 1024) {
          (window as any).showToast('File size must be less than 5MB');
          return;
        }
        if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.type)) {
          (window as any).showToast('Only JPG, PNG, and PDF files are allowed');
          return;
        }
        const reader = new FileReader();
        reader.onloadend = () => {
          setEvaluationDocs(prev => [...prev, reader.result as string]);
        };
        reader.readAsDataURL(file);
      });
    }
  };

  const handleSubmit = async (loanId: string) => {
    if (!evaluationNotes.trim()) return (window as any).showToast('කරුණාකර සටහන් ඇතුලත් කරන්න');
    setSubmitting(true);
    try {
      const payload = JSON.stringify({ text: evaluationNotes, documents: evaluationDocs });
      await LoanService.submitEvaluation(loanId, evaluationStatus, payload);
      (window as any).showToast('වාර්තාව සාර්ථකව යවන ලදී!');
      setSelectedLoan(null);
      setEvaluationNotes('');
      setEvaluationDocs([]);
      fetchLoans();
    } catch(e) {
      (window as any).showToast('දෝෂයකි');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCollect = async () => {
    if (!collectAmount || isNaN(Number(collectAmount))) return (window as any).showToast('කරුණාකර නිවැරදි මුදලක් ඇතුලත් කරන්න');
    setSubmitting(true);
    try {
      await LoanService.recordFieldCollection(
        collectionLoan.loanId,
        Number(collectAmount),
        user?.username || 'system',
        user?.branchId || 1,
        collectDate
      );
      (window as any).showToast('මුදල සාර්ථකව එකතු කරන ලදී! (Pending Handover)');
      setShowCollectModal(false);
      setShowSearchModal(false);
      setCollectAmount('');
      setCollectDate(new Date().toLocaleDateString('en-CA'));
      fetchLoans();
      fetchFieldBalance();
      fetchMyCollections();
    } catch(e) {
      (window as any).showToast('දෝෂයක්! කරුණාකර නැවත උත්සාහ කරන්න.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleHandover = async () => {
    if (collectionBalance <= 0) return (window as any).showToast('භාරදීමට මුදල් නොමැත.');
    setSubmitting(true);
    try {
      await LoanService.handoverFieldCash({
        fieldOfficerUsername: user?.username || '',
        amount: collectionBalance
      });
      (window as any).showToast('මුදල් භාරදීම සාර්ථකයි!');
      fetchFieldBalance();
    } catch(e) {
      (window as any).showToast('දෝෂයක්!');
    } finally {
      setSubmitting(false);
    }
  };

  const todaysCollectionsCount = myCollections.filter((c: any) => new Date(c.createdAt || c.collectedAt || Date.now()).toDateString() === new Date().toDateString()).length;

  if (activeTab === 'overview') {
    return (
      <div className="space-y-4 animate-fade-in relative z-10">
        
        {/* Compact Welcome Header */}
        <div className="rounded-2xl coop-gradient-sidebar p-5 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4 text-white">
          <div>
            <h2 className="text-xl font-bold tracking-tight">ආයුබෝවන්, {user?.fullName?.split(' ')[0] || 'නිලධාරීතුමනි'}!</h2>
            <p className="text-white/80 text-xs font-medium mt-0.5">
              අද දින ක්ෂේත්‍ර රාජකාරි සාරාංශය සහ කාර්යයන්.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setTab?.('evaluations')} 
              className="px-3.5 py-2 bg-white/15 hover:bg-white/25 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 backdrop-blur-sm border border-white/20"
            >
              <FileText size={14} /> ණය පරීක්ෂණ
            </button>
            <button 
              onClick={() => { setSearchAccNum(''); setSearchedLoan(null); setShowSearchModal(true); setTab?.('collection'); }} 
              className="px-3.5 py-2 bg-white text-[#780B46] hover:bg-[#FDF2F8] rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
            >
              <ClipboardList size={14} /> මුදල් එකතු කිරීම
            </button>
          </div>
        </div>

        {/* Compact Metric Cards (Row of 3) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div 
            className="bg-white rounded-2xl p-4 shadow-sm border border-[#EBDCE5]/60 hover:border-amber-200 transition cursor-pointer flex items-center justify-between group" 
            onClick={() => setTab?.('evaluations')}
          >
            <div>
              <p className="text-slate-500 text-[11px] font-bold uppercase tracking-wider mb-1">පොරොත්තු පරීක්ෂණ</p>
              <h3 className="text-2xl font-black text-slate-800">{assignedLoans.length}</h3>
            </div>
            <div className="w-10 h-10 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center group-hover:scale-105 transition-transform">
              <FileText size={20} />
            </div>
          </div>

          <div 
            className="bg-white rounded-2xl p-4 shadow-sm border border-[#EBDCE5]/60 hover:border-[#880E4F]/40 transition cursor-pointer flex items-center justify-between group" 
            onClick={() => setTab?.('evaluations')}
          >
            <div>
              <p className="text-slate-500 text-[11px] font-bold uppercase tracking-wider mb-1">අද දින ගමන් වාර</p>
              <h3 className="text-2xl font-black text-slate-800">{todaysCollectionsCount}</h3>
            </div>
            <div className="w-10 h-10 bg-[#FDF2F8] text-[#880E4F] rounded-xl flex items-center justify-center group-hover:scale-105 transition-transform">
              <Users size={20} />
            </div>
          </div>

          <div 
            className="bg-white rounded-2xl p-4 shadow-sm border border-[#EBDCE5]/60 hover:border-emerald-200 transition cursor-pointer flex items-center justify-between group" 
            onClick={() => setTab?.('collection')}
          >
            <div>
              <p className="text-slate-500 text-[11px] font-bold uppercase tracking-wider mb-1">එකතු කළ මුළු මුදල</p>
              <h3 className="text-xl font-black text-emerald-600">Rs. {collectionBalance?.toLocaleString(undefined, {minimumFractionDigits: 2}) || '0.00'}</h3>
            </div>
            <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center group-hover:scale-105 transition-transform">
              <Banknote size={20} />
            </div>
          </div>
        </div>

        {/* Operational Overview Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          
          {/* Left: Pending Evaluation Quick List */}
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-[#EBDCE5]/60 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                  <FileText size={16} className="text-amber-600" />
                  ක්ෂේත්‍ර පරීක්ෂණ සාරාංශය ({assignedLoans.length})
                </h3>
                <button onClick={() => setTab?.('evaluations')} className="text-xs font-bold text-[#880E4F] hover:text-[#66093B] flex items-center gap-1">
                  සියල්ල <ChevronRight size={14} />
                </button>
              </div>
              
              {assignedLoans.length === 0 ? (
                <div className="py-6 text-center text-slate-400 text-xs border border-dashed rounded-xl border-slate-200">
                  පවරා ඇති ණය පරීක්ෂණ නොමැත.
                </div>
              ) : (
                <div className="space-y-2">
                  {assignedLoans.slice(0, 3).map((l: any) => {
                    const loanName = l.applicationData?.name || l.applicationData?.applicantName || 'Unknown';
                    return (
                      <div key={l.loanId} className="flex items-center justify-between p-3 rounded-xl border border-slate-100 bg-slate-50 text-xs">
                        <div>
                          <p className="font-bold text-slate-800">{loanName}</p>
                          <p className="text-slate-500">{l.loanType?.name || 'ණය'} - Rs. {Number(l.requestedAmount).toLocaleString()}</p>
                        </div>
                        <button onClick={() => setTab?.('evaluations')} className="px-2.5 py-1 bg-amber-600 text-white font-bold rounded-lg hover:bg-amber-700 transition">
                          පරීක්ෂා කරන්න
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right: Cash Collection Summary Card */}
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                  <Banknote size={16} className="text-emerald-600" />
                  දවසේ මුදල් එකතුව & භාරදීම
                </h3>
                <button onClick={() => setTab?.('collection')} className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1">
                  එකතු කිරීම් <ChevronRight size={14} />
                </button>
              </div>

              <div className="bg-emerald-50/60 border border-emerald-100 rounded-xl p-4 mb-3 flex items-center justify-between">
                <div>
                  <span className="text-slate-500 text-xs font-medium">ලඟ තබාගත් මුළු මුදල:</span>
                  <p className="text-2xl font-black text-emerald-700">
                    Rs. {collectionBalance?.toLocaleString(undefined, {minimumFractionDigits: 2}) || '0.00'}
                  </p>
                </div>
                {collectionBalance > 0 && (
                  <button 
                    onClick={handleHandover} 
                    disabled={submitting} 
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-sm transition disabled:opacity-50"
                  >
                    {submitting ? 'යැවෙමින්...' : 'මුදල් භාරදෙන්න'}
                  </button>
                )}
              </div>
            </div>

            <p className="text-[11px] text-slate-400">
              * ක්ෂේත්‍රයෙන් එකතු කරන ලද මුදල් ශාඛාවට භාරදී සහතික කරගන්න.
            </p>
          </div>

        </div>
      </div>
    );
  }

  const filteredCollections = myCollections.filter((c: any) => {
    if (!collectionHistoryFilter.trim()) return true;
    const loan = loans.find(l => l.loanId === c.loanId);
    const accNum = loan?.accountNumber || '';
    const name = loan?.applicationData?.name || loan?.applicationData?.applicantName || '';
    const dateStr = new Date(c.createdAt || c.collectedAt).toLocaleDateString();
    
    const term = collectionHistoryFilter.toLowerCase();
    return accNum.toLowerCase().includes(term) || name.toLowerCase().includes(term) || dateStr.includes(term);
  });

  if (activeTab === 'evaluations') {
    return (
      <>
      <div className="space-y-4">
        <div className="coop-gradient-primary rounded-xl p-4 text-white flex flex-col md:flex-row items-center justify-between gap-3 shadow-md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center shadow-inner">
              <FileText size={20} className="text-white" />
            </div>
            <div>
              <h3 className="text-lg font-black tracking-tight">{t(`ක්ෂේත්‍ර පරීක්ෂණ (Loan Evaluations)`)}</h3>
              <p className="text-white/80 text-[11px] font-medium mt-0.5">{t(`පෙර විපරම සහ පසු විපරම`)}</p>
            </div>
          </div>
        </div>
        
        <div className="flex bg-white rounded-xl shadow-sm border border-[#EBDCE5] overflow-hidden mb-6 w-max">
          <button 
            onClick={() => { setEvalTab('pending'); setSelectedLoan(null); }}
            className={`flex items-center gap-2 px-6 py-2 rounded-xl text-sm font-bold transition-all ${evalTab === 'pending' ? 'bg-[#FDF2F8] text-[#880E4F] shadow-sm' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'}`}
          >
            {t('පවරා ඇති ණය පරීක්ෂණ (Pending)')}
            {assignedLoans.length > 0 && (
              <span className={`px-2 py-0.5 rounded-full text-[10px] ${evalTab === 'pending' ? 'bg-[#F5D0E3] text-[#880E4F]' : 'bg-slate-200 text-slate-600'}`}>{assignedLoans.length}</span>
            )}
          </button>
          <button 
            onClick={() => { setEvalTab('history'); setSelectedLoan(null); }}
            className={`flex items-center gap-2 px-6 py-2 rounded-xl text-sm font-bold transition-all ${evalTab === 'history' ? 'bg-[#FDF2F8] text-[#880E4F] shadow-sm' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'}`}
          >
            {t(`අවසන් කළ ණය පරීක්ෂණ (History)`)}</button>
        </div>

        {evalTab === 'pending' ? (
          selectedLoan ? (
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#EBDCE5]">
              <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2"><MapPin size={16} className="text-[#880E4F]" /> {t(`වාර්තාව ඇතුලත් කිරීම`)}</h3>
              <div className="bg-[#FDF7FA] p-6 rounded-xl border border-[#EBDCE5]">
                 {(() => {
                    const evalMember = members.find(m => m.memberId === selectedLoan.memberId || (m as any).id === selectedLoan.memberId || m.nic === selectedLoan.applicationData?.nic);
                    const name = selectedLoan.applicationData?.name || selectedLoan.applicationData?.applicantName || selectedLoan.applicationData?.applicant?.applicantName || evalMember?.nameWithInitials || evalMember?.fullName || 'N/A';
                    const address = selectedLoan.applicationData?.address || (selectedLoan.applicationData?.addressLine1 ? `${selectedLoan.applicationData.addressLine1} ${selectedLoan.applicationData.addressLine2 || ''}`.trim() : '') || selectedLoan.applicationData?.applicant?.address || evalMember?.address || '—';
                    const phone = selectedLoan.applicationData?.phone || selectedLoan.applicationData?.contactNumber || selectedLoan.applicationData?.telephone || selectedLoan.applicationData?.applicant?.phone || evalMember?.contactNumber || '—';
                    const nic = selectedLoan.applicationData?.nic || selectedLoan.applicationData?.applicant?.nic || evalMember?.nic || '—';
                    const purpose = selectedLoan.applicationData?.loanPurpose || selectedLoan.applicationData?.purpose || selectedLoan.purpose || selectedLoan.loanType?.name || '—';

                    return (
                      <>
                        <div className="flex justify-between items-start mb-4">
                          <div>
                            <h4 className="font-bold text-lg">{name}</h4>
                            <p className="text-sm text-amber-700">Rs. {Number(selectedLoan.requestedAmount).toLocaleString()} - {selectedLoan.loanType?.name || 'ණය'}</p>
                          </div>
                          <button onClick={() => { setSelectedLoan(null); setEvaluationDocs([]); }} className="text-amber-500 hover:text-amber-700"><X size={20}/></button>
                        </div>

                        <div className="mb-4 p-4 bg-white border border-amber-200 rounded-xl space-y-2">
                          <h5 className="font-bold text-slate-800 text-sm">{t(`Customer Details (ගනුදෙනුකරුගේ විස්තර)`)}</h5>
                          <p className="text-sm text-slate-600"><strong>{t(`ලිපිනය (Address):`)}</strong> {address}</p>
                          <p className="text-sm text-slate-600"><strong>{t(`දුරකථන (Phone):`)}</strong> {phone}</p>
                          <p className="text-sm text-slate-600"><strong>{t(`හැඳුනුම්පත (NIC):`)}</strong> {nic}</p>
                          <p className="text-sm text-slate-600"><strong>{t(`ණය අරමුණ (Purpose):`)}</strong> {purpose}</p>
                        </div>
                      </>
                    );
                 })()}
                 
                 <div className="space-y-4">
                   <div>
                     <label className="block text-sm font-bold text-slate-700 mb-1">{t(`නිර්දේශය (Recommendation)`)}</label>
                     <select value={evaluationStatus} onChange={e => setEvaluationStatus(e.target.value)} className="w-full border border-amber-300 rounded-lg p-2 bg-white">
                       <option value="RECOMMENDED">{t(`අනුමත කිරීමට නිර්දේශ කරමි (Recommend)`)}</option>
                       <option value="NOT_RECOMMENDED">{t(`නිර්දේශ නොකරමි (Not Recommend)`)}</option>
                       <option value="NEEDS_MORE_INFO">{t(`වැඩිදුර තොරතුරු අවශ්‍යයි (Needs More Info)`)}</option>
                     </select>
                   </div>
                   <div>
                     <label className="block text-sm font-bold text-slate-700 mb-1">{t(`ඇගයීම් සටහන් (Evaluation Notes)`)}</label>
                     <textarea value={evaluationNotes} onChange={e => setEvaluationNotes(e.target.value)} rows={4} className="w-full border border-amber-300 rounded-lg p-2 bg-white" placeholder={t(`පරීක්ෂාවේදී නිරීක්ෂණය කළ කරුණු...`)}></textarea>
                   </div>
                   <div>
                     <label className="block text-sm font-bold text-slate-700 mb-1">{t(`ඡායාරූප / ලියකියවිලි (Documents/Photos)`)}</label>
                     <input type="file" multiple accept=".pdf,image/jpeg,image/png" onChange={handleFileChange} className="w-full border border-amber-300 rounded-lg p-2 bg-white text-sm file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-amber-600 file:text-white hover:file:bg-amber-700 cursor-pointer shadow-sm transition" />
                     {evaluationDocs.length > 0 && (
                       <div className="flex gap-2 mt-2 flex-wrap">
                         {evaluationDocs.map((doc, i) => (
                           <img key={i} src={doc} alt="Preview" className="h-16 w-auto rounded border border-amber-200 object-cover" />
                         ))}
                       </div>
                     )}
                   </div>
                   <button onClick={() => handleSubmit(selectedLoan.loanId)} disabled={submitting} className="w-full py-3 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl shadow-md transition disabled:opacity-50">
                     {submitting ? 'යැවෙමින් පවතී...' : 'වාර්තාව යවන්න (Submit)'}
                   </button>
                 </div>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
                 <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2"><MapPin size={16} className="text-amber-600" /> {t(`පවරා ඇති ණය පරීක්ෂණ (Pending)`)}</h3>
                 <div className="space-y-3">
                   {loading ? (
                     <p className="text-slate-500 text-sm text-center py-4">Loading...</p>
                   ) : assignedLoans.length === 0 ? (
                     <p className="text-slate-500 text-sm text-center py-4 border border-dashed rounded-xl border-slate-300">{t(`පවරා ඇති ණය පරීක්ෂණ නොමැත.`)}</p>
                   ) : (
                     assignedLoans.map((l: any) => {
                       const loanName = l.applicationData?.name || l.applicationData?.applicantName || 'Unknown';
                       return (
                         <div key={l.loanId} className="flex items-center justify-between p-4 rounded-xl border border-slate-100 hover:bg-slate-50 transition cursor-pointer">
                           <div className="flex items-center gap-3">
                             <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 font-bold">{loanName.charAt(0)}</div>
                             <div>
                               <p className="text-sm font-semibold text-slate-800">{loanName}</p>
                               <p className="text-xs text-slate-500">{t(l.loanType?.name || 'ණය')} - Rs. {Number(l.requestedAmount).toLocaleString()}</p>
                             </div>
                           </div>
                           <button onClick={() => { setSelectedLoan(l); setEvaluationNotes(''); setEvaluationStatus('RECOMMENDED'); }} className="px-4 py-2 bg-amber-600 text-white rounded-lg text-sm font-semibold hover:bg-amber-700">{t(`වාර්තාව ඇතුලත් කරන්න`)}</button>
                         </div>
                       );
                     })
                   )}
                 </div>
              </div>
            </div>
          )
        ) : (
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
             <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2"><CheckCircle size={16} className="text-emerald-600" /> {t(`අවසන් කළ ණය පරීක්ෂණ (History)`)}</h3>
             <div className="space-y-3">
               {loading ? (
                 <p className="text-slate-500 text-sm text-center py-4">Loading...</p>
               ) : completedLoans.length === 0 ? (
                 <p className="text-slate-500 text-sm text-center py-4 border border-dashed rounded-xl border-slate-300">{t(`අවසන් කළ ණය පරීක්ෂණ නොමැත.`)}</p>
               ) : (
                 completedLoans.map((l: any) => {
                   const loanName = l.applicationData?.name || l.applicationData?.applicantName || 'Unknown';
                   return (
                     <div key={l.loanId} className="flex flex-col md:flex-row md:items-center justify-between p-4 rounded-xl border border-slate-200 bg-white hover:border-amber-300 hover:shadow-md transition gap-3">
                       <div className="flex items-center gap-3">
                         <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 font-bold">{loanName.charAt(0)}</div>
                         <div>
                           <p className="text-sm font-semibold text-slate-800">{loanName}</p>
                           <p className="text-xs text-slate-500 font-medium">{t(l.loanType?.name || 'ණය')} <span className="mx-1">•</span> Rs. {Number(l.requestedAmount || 0).toLocaleString()}</p>
                         </div>
                       </div>
                        <div className="flex items-center gap-3 self-end md:self-auto">
                          <span className={`px-3 py-1 rounded-full font-bold text-xs border ${
                            l.evaluationStatus === 'RECOMMENDED' ? 'bg-emerald-100 text-emerald-800 border-emerald-200' :
                            l.evaluationStatus === 'NOT_RECOMMENDED' ? 'bg-rose-100 text-rose-800 border-rose-200' :
                            'bg-amber-100 text-amber-800 border-amber-200'
                          }`}>
                            {t(l.evaluationStatus === 'RECOMMENDED' ? 'අනුමත කිරීමට නිර්දේශිතයි' : l.evaluationStatus === 'NOT_RECOMMENDED' ? 'නිර්දේශ කර නැත' : 'වැඩිදුර තොරතුරු අවශ්‍යයි')}
                          </span>
                          <button 
                            onClick={() => setSelectedLoanForDetails(l)}
                            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-bold text-xs transition shadow-sm cursor-pointer"
                          >
                            <Eye size={14} />
                            {t(`විස්තර (View Details)`)}
                          </button>
                        </div>
                     </div>
                   );
                 })
               )}
             </div>
          </div>
        )}
      </div>
      {selectedLoanForDetails && (
        <FieldOfficerEvalDetailsModal
          loan={selectedLoanForDetails}
          onClose={() => setSelectedLoanForDetails(null)}
        />
      )}
      </>
    );
  }

  if (activeTab === 'collection') {
    const searchSuggestions = searchAccNum.trim().length >= 2 && (!searchedLoan || searchedLoan.accountNumber !== searchAccNum)
      ? loans.filter((l: any) => 
          (l.branchId === user?.branchId || !l.branchId) && // Some loans might not have branchId in older mock data
          (l.status === 'ACTIVE' || l.currentStage === 'DISBURSED') &&
          ((l.accountNumber || '').toLowerCase().includes(searchAccNum.toLowerCase()) || 
          (l.applicationData?.name || '').toLowerCase().includes(searchAccNum.toLowerCase()) ||
          (getMemberName(l.memberId) || '').toLowerCase().includes(searchAccNum.toLowerCase()))
        ).slice(0, 5)
      : [];

    return (
      <div className="space-y-4">
        <div className="coop-gradient-primary rounded-xl p-4 text-white flex flex-col md:flex-row items-center justify-between gap-3 shadow-md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center shadow-inner">
              <ClipboardList size={20} className="text-white" />
            </div>
            <div>
              <h3 className="text-lg font-black tracking-tight">{t(`දෛනික එකතු කිරීම් (Mobile Collection)`)}</h3>
              <p className="text-white/80 text-[11px] font-medium mt-0.5">{t(`ණය සහ ඉතුරුම් වාරික එකතු කිරීම`)}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#EBDCE5] relative">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-semibold text-slate-800 flex items-center gap-2"><MapPin size={16} className="text-[#880E4F]" /> {t(`මුදල් එකතු කිරීම් ඉතිහාසය (Collection History)`)}</h3>
            <button 
              onClick={() => { setSearchAccNum(''); setSearchedLoan(null); setShowSearchModal(true); }}
              className="px-5 py-2.5 coop-gradient-primary text-white rounded-xl text-sm font-bold hover:opacity-95 flex items-center gap-2 shadow-sm transition-all"
            >
              <Plus size={16} /> {t(`අලුත් එකතු කිරීමක් (Add Collection)`)}</button>
          </div>

          <div className="mb-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                placeholder={t(`දිනය, නම හෝ ගිණුම් අංකයෙන් සොයන්න (Search by date, name or account number)`)}
                value={collectionHistoryFilter}
                onChange={e => setCollectionHistoryFilter(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#880E4F] focus:ring-1 focus:ring-[#880E4F]"
              />
            </div>
          </div>
          
          <div className="space-y-3">
            {filteredCollections.length === 0 ? (
              <p className="text-slate-500 text-sm text-center py-8 border border-dashed rounded-xl border-slate-300 bg-slate-50">
                {t(`ගැලපෙන කිසිදු මුදල් එකතු කිරීමක් හමු නොවිණි.`)}</p>
            ) : (
              filteredCollections.map((c: any, i: number) => {
                const matchedLoan = loans.find(l => l.loanId === c.loanId);
                const name = matchedLoan?.applicationData?.name || matchedLoan?.applicationData?.applicantName || getMemberName(matchedLoan?.memberId) || 'Unknown';
                const accNum = matchedLoan?.accountNumber || c.loanId.substring(0, 8);
                const isHandedOver = c.status === 'HANDED_OVER';

                return (
                <div key={i} className="flex items-center justify-between p-4 rounded-xl border border-slate-100 bg-white hover:shadow-md hover:border-emerald-200 transition-all group">
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-xl ${isHandedOver ? 'bg-blue-50 text-blue-600 border border-blue-100' : 'bg-emerald-50 text-emerald-600 border border-emerald-100'} flex items-center justify-center font-bold shadow-sm group-hover:scale-105 transition-transform`}>
                      <Banknote size={20} />
                    </div>
                    <div>
                      <p className="text-[15px] font-bold text-slate-800"><span className="text-slate-600 font-medium text-sm mr-2">{t(`සාමාජිකයාගේ නම:`)}</span>{name}</p>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className="text-[12px] font-mono bg-slate-50 px-2 py-0.5 rounded border border-slate-200 text-slate-800 font-bold">
                           <span className="text-slate-500 font-semibold font-sans mr-1">{t(`ණය අංකය:`)}</span>{accNum}
                        </span>
                        {(matchedLoan?.applicationData?.membershipNumber || matchedLoan?.applicationData?.memberNo || matchedLoan?.applicationData?.nic) && (
                          <span className="text-[12px] font-bold bg-slate-50 text-slate-800 px-2 py-0.5 rounded border border-slate-200">
                            <span className="text-slate-500 font-semibold mr-1">{matchedLoan?.applicationData?.membershipNumber || matchedLoan?.applicationData?.memberNo ? t('සාමාජික අංකය:') : t('ජා.හැ.ප අංකය:')}</span>
                            {matchedLoan?.applicationData?.membershipNumber || matchedLoan?.applicationData?.memberNo || matchedLoan?.applicationData?.nic}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 mt-2 text-[12px] text-slate-700 font-bold">
                        <Calendar size={14} className="text-slate-500" />
                        <span>{new Date(c.createdAt || c.collectedAt || Date.now()).toLocaleDateString('si-LK')}</span>
                        <span className="text-slate-400 mx-1">•</span>
                        <Clock size={14} className="text-slate-500" />
                        <span>{new Date(c.createdAt || c.collectedAt || Date.now()).toLocaleTimeString('si-LK', {hour: '2-digit', minute:'2-digit'})}</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right flex flex-col items-end">
                    <p className={`text-lg font-black tracking-tight ${isHandedOver ? 'text-blue-700' : 'text-emerald-700'}`}>Rs. {c.amount.toLocaleString(undefined, {minimumFractionDigits: 2})}</p>
                    <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg mt-1.5 border ${isHandedOver ? 'bg-blue-50 text-blue-700 border-blue-100' : 'bg-emerald-50 text-emerald-700 border-emerald-100'}`}>
                      {isHandedOver ? <CheckCircle size={12} /> : <AlertCircle size={12} />}
                      <span className="text-[10px] font-bold uppercase tracking-wider">{isHandedOver ? t('Handed Over') : t('Pending Handover')}</span>
                    </div>
                  </div>
                </div>
              )})
            )}
          </div>
        </div>

        {/* Search Modal */}
        {showSearchModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
             <div className="bg-white rounded-2xl p-6 w-full max-w-2xl shadow-xl">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2"><Search className="text-emerald-600" size={20}/> {t(`ණය ගිණුම සොයන්න`)}</h3>
                  <button onClick={() => setShowSearchModal(false)} className="text-slate-400 hover:text-slate-600"><X size={20}/></button>
                </div>
                
                <div className="flex gap-3 mb-6 relative">
                  <div className="flex-1 relative">
                    <input 
                      type="text" 
                      placeholder={t(`උදා: LN-12345 (Enter Loan Account Number)`)} 
                      value={searchAccNum} 
                      onChange={e => { setSearchAccNum(e.target.value); setSearchedLoan(null); setSearchError(''); }}
                      onKeyDown={e => e.key === 'Enter' && handleSearchLoan()}
                      className="w-full border-2 border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                      autoFocus
                    />
                    {searchSuggestions.length > 0 && (
                      <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl shadow-xl border border-slate-100 overflow-hidden z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                        {searchSuggestions.map((s: any) => (
                          <div 
                            key={s.loanId} 
                            onClick={() => {
                              setSearchAccNum(s.accountNumber);
                              setSearchedLoan(s);
                              setSearchError('');
                            }}
                            className="px-4 py-3 hover:bg-slate-50 cursor-pointer flex items-center justify-between border-b border-slate-50 last:border-0 transition-colors"
                          >
                            <div>
                              <p className="text-sm font-bold text-slate-800">{s.applicationData?.name || s.applicationData?.applicantName || getMemberName(s.memberId) || 'Unknown'}</p>
                              <p className="text-xs text-slate-500 font-mono mt-0.5">{s.accountNumber}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <button 
                    onClick={handleSearchLoan} 
                    disabled={loading}
                    className="px-6 py-3 coop-gradient-primary hover:opacity-95 text-white rounded-xl font-bold text-sm disabled:opacity-50 flex items-center gap-2 transition-colors h-[50px] self-start"
                  >
                    {loading ? 'සොයමින්...' : 'සොයන්න'}
                  </button>
                </div>

                {searchError && (
                  <div className="mb-4 p-3 bg-red-50 text-red-700 text-sm rounded-lg border border-red-200 flex items-center gap-2">
                    <AlertTriangle size={16} /> {searchError}
                  </div>
                )}

                {searchedLoan && (
                  <div className="space-y-3 animate-in fade-in slide-in-from-bottom-4 duration-300">
                    <div className="flex items-center justify-between p-5 rounded-xl border-2 border-emerald-100 bg-emerald-50/50">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-full bg-emerald-200 flex items-center justify-center text-emerald-800 font-bold text-xl shadow-inner">
                          {(searchedLoan.applicationData?.name || searchedLoan.applicationData?.applicantName || getMemberName(searchedLoan.memberId) || 'U').charAt(0)}
                        </div>
                        <div>
                          <p className="text-lg font-bold text-slate-800">{searchedLoan.applicationData?.name || searchedLoan.applicationData?.applicantName || getMemberName(searchedLoan.memberId) || 'Unknown'}</p>
                          <p className="text-sm text-slate-600 font-medium font-mono bg-white px-2 py-0.5 rounded border border-slate-100 inline-block mt-1">{searchedLoan.accountNumber}</p>
                          <p className="text-xs text-slate-500 mt-1.5 flex items-center gap-1"><MapPin size={12}/> {searchedLoan.applicationData?.addressLine1}</p>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-3">
                        <div className="flex gap-2">
                          <button onClick={() => setSelectedLoanForDetails(searchedLoan)} className="px-3 py-2 bg-white border border-slate-200 text-slate-600 rounded-lg text-xs font-semibold hover:bg-slate-50 flex items-center gap-1 shadow-sm transition-colors">
                            <Eye size={14} /> {t(`විස්තර`)}</button>
                          <button onClick={() => { setCollectionLoan(searchedLoan); setShowCollectModal(true); setCollectAmount(''); setCollectDate(new Date().toLocaleDateString('en-CA')); }} className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700 flex items-center gap-1 shadow-md transition-all hover:scale-105 active:scale-95">
                            <Plus size={14} /> {t(`එකතු කරන්න`)}</button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
             </div>
          </div>
        )}

        {/* Collection Modal */}
        {showCollectModal && collectionLoan && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
             <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl">
                <h3 className="text-lg font-bold text-slate-800 mb-2">{t(`වාරිකය එකතු කිරීම`)}</h3>
                <div className="flex justify-between items-start mb-4 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <div className="flex-1">
                    <p className="text-sm font-bold text-slate-800">{collectionLoan.applicationData?.name || collectionLoan.applicationData?.applicantName || getMemberName(collectionLoan.memberId) || 'Unknown'}</p>
                    <ul className="mt-2 space-y-1.5 list-disc list-inside text-xs text-slate-600 ml-1 marker:text-emerald-500">
                      <li>
                        <span className="font-bold text-slate-800">{t(`ණය අංකය:`)}</span> <span className="font-mono bg-white px-1.5 py-0.5 rounded border border-slate-200">{collectionLoan.accountNumber}</span>
                      </li>
                      {(collectionLoan.applicationData?.membershipNumber || collectionLoan.applicationData?.memberNo || collectionLoan.applicationData?.nic) && (
                        <li>
                          <span className="font-bold text-slate-800">{collectionLoan.applicationData?.membershipNumber || collectionLoan.applicationData?.memberNo ? 'සාමාජික අංකය:' : 'ජා.හැ.ප අංකය:'}</span>{' '}
                          <span className="bg-emerald-50 text-emerald-800 px-1.5 py-0.5 rounded font-medium border border-emerald-100">
                            {collectionLoan.applicationData?.membershipNumber || collectionLoan.applicationData?.memberNo || collectionLoan.applicationData?.nic}
                          </span>
                        </li>
                      )}
                    </ul>
                  </div>
                  <input 
                    type="date" 
                    value={collectDate}
                    onChange={(e) => setCollectDate(e.target.value)}
                    className="text-xs font-bold text-slate-700 bg-white px-2 py-1 rounded-md border border-slate-300 shadow-sm mt-0.5 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500" 
                  />
                </div>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t(`මුදල (Rs.)`)}</label>
                  <input type="number" value={collectAmount} onChange={e => setCollectAmount(e.target.value)} className="w-full border-2 border-emerald-500 rounded-xl p-3 text-lg font-bold text-emerald-800 focus:outline-none" autoFocus placeholder="1000" />
                </div>
                <div className="flex justify-end gap-3">
                  <button onClick={() => setShowCollectModal(false)} className="px-4 py-2 text-slate-500 bg-slate-100 hover:bg-slate-200 rounded-lg font-semibold text-sm">{t(`අවලංගු කරන්න`)}</button>
                  <button onClick={handleCollect} disabled={submitting} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold text-sm disabled:opacity-50 flex items-center gap-2">
                    {submitting ? 'එකතු කරමින්...' : 'එකතු කරන්න'}
                  </button>
                </div>
             </div>
          </div>
        )}
        {/* View Details Modal - viewingHistoryLoan from collection tab */}
        {viewingHistoryLoan && (() => {
          const modalLoan = viewingHistoryLoan;
          const loanName = modalLoan?.applicationData?.name || modalLoan?.applicationData?.applicantName || getMemberName(modalLoan?.memberId) || 'Unknown';
          return (
            <LoanDetailModal
              loan={modalLoan}
              memberName={loanName}
              onClose={() => setViewingHistoryLoan(null)}
              onUpdated={() => { fetchLoans(); }}
            />
          );
        })()}
      </div>
    );
  }

  if (activeTab === 'handover') {
    return (
      <div className="space-y-4">
        <div className="coop-gradient-primary rounded-xl p-4 text-white flex flex-col md:flex-row items-center justify-between gap-3 shadow-md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center shadow-inner">
              <Banknote size={20} className="text-white" />
            </div>
            <div>
              <h3 className="text-lg font-black tracking-tight">{t(`මුදල් භාරදීම (Cash Handover)`)}</h3>
              <p className="text-white/80 text-[11px] font-medium mt-0.5">{t(`අද දින එකතු කරන ලද මුදල් ශාඛාවට භාරදීම`)}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#EBDCE5]/60 text-center">
           <Banknote size={48} className="text-[#880E4F]/30 mx-auto mb-4" />
           <h2 className="text-4xl font-black text-slate-800 mb-2">Rs. {collectionBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</h2>
           <p className="text-sm text-slate-500 mb-6">{t(`අද දින එකතු කළ මුළු මුදල (භාරදීමට නියමිත)`)}</p>
           <button onClick={handleHandover} disabled={collectionBalance <= 0 || submitting} className={`px-6 py-3 font-bold rounded-xl shadow-md transition ${collectionBalance > 0 ? 'coop-gradient-primary text-white' : 'bg-slate-300 text-slate-500 cursor-not-allowed'}`}>
             {submitting ? 'භාර දෙමින්...' : 'Teller වෙත මුදල් භාරදීම තහවුරු කරන්න'}
           </button>
        </div>
      </div>
    );
  }

  return null;
}

// ── General Ledger View ──────────────────────────────────────────────────────
function LedgerView({ branchId }: { branchId?: number }) {
  const { t } = useLanguage();
  const [entries, setEntries] = useState<LedgerService.LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [filterType, setFilterType] = useState('ALL');

  const fetchEntries = async () => {
    setLoading(true);
    setError('');
    try {
      let data: LedgerService.LedgerEntry[];
      if (fromDate && toDate) {
        data = await LedgerService.getLedgerByRange(fromDate, toDate, branchId);
      } else if (branchId) {
        data = await LedgerService.getBranchLedger(branchId);
      } else {
        data = await LedgerService.getAllLedgerEntries();
      }
      setEntries(data);
    } catch {
      setError('Failed to load GL entries. Make sure the loan service is running.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchEntries(); }, []);

  const filtered = filterType === 'ALL' ? entries : entries.filter(e => e.entryType === filterType);
  const totalDebit  = filtered.reduce((s, e) => s + Number(e.amount), 0);
  const totalCredit = filtered.reduce((s, e) => s + Number(e.amount), 0);

  const accountLabel = (code: string) =>
    LedgerService.GL_ACCOUNT_LABELS[code] || code;

  const accountColor = (code: string) => {
    if (code === 'LOAN_RECEIVABLE')  return 'bg-[#F4F3FF] text-[#343194]';
    if (code === 'CASH_IN_VAULT')    return 'bg-emerald-100 text-emerald-800';
    if (code === 'SAVINGS_DEPOSITS') return 'bg-[#FDF2F8] text-[#880E4F]';
    if (code === 'INTEREST_INCOME')  return 'bg-amber-100 text-amber-800';
    return 'bg-slate-100 text-slate-700';
  };

  return (
    <div className="space-y-6">
      {/* Header stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-[#EBDCE5]/60">
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Total Entries</p>
          <p className="text-2xl font-black text-slate-800">{filtered.length}</p>
        </div>
        <div className="bg-[#FDF2F8]/70 rounded-2xl p-5 border border-[#EBDCE5]">
          <p className="text-xs font-bold text-[#880E4F] uppercase tracking-wider mb-1">Total Debit (Loan Assets)</p>
          <p className="text-2xl font-black text-[#66093B]">Rs. {totalDebit.toLocaleString()}</p>
        </div>
        <div className="bg-emerald-50 rounded-2xl p-5 border border-emerald-100">
          <p className="text-xs font-bold text-emerald-600 uppercase tracking-wider mb-1">Total Credit (Cash / Savings)</p>
          <p className="text-2xl font-black text-emerald-800">Rs. {totalCredit.toLocaleString()}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl p-5 shadow-sm border border-[#EBDCE5]/60">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">From Date</label>
            <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)}
              className="border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">To Date</label>
            <input type="date" value={toDate} onChange={e => setToDate(e.target.value)}
              className="border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Entry Type</label>
            <select value={filterType} onChange={e => setFilterType(e.target.value)}
              className="border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 bg-white">
              <option value="ALL">All Types</option>
              <option value="DISBURSEMENT">Disbursements</option>
              <option value="REPAYMENT">Repayments</option>
              <option value="INTEREST">Interest</option>
            </select>
          </div>
          <button onClick={fetchEntries}
            className="px-5 py-2 coop-gradient-primary text-white text-sm font-bold rounded-xl transition shadow-sm">
            🔍 Apply Filter
          </button>
          <button onClick={() => { setFromDate(''); setToDate(''); setFilterType('ALL'); setTimeout(fetchEntries, 0); }}
            className="px-4 py-2 border border-slate-300 text-slate-600 text-sm font-bold rounded-xl hover:bg-slate-50 transition">
            Clear
          </button>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-[#EBDCE5]/60 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
          <BookOpen size={18} className="text-[#880E4F]" />
          <h3 className="font-bold text-slate-800">{t(`ණය ලෙජරය — General Ledger`)}</h3>
          <span className="ml-auto text-xs text-slate-400">{filtered.length} entries</span>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-400 animate-pulse">Loading GL entries...</div>
        ) : error ? (
          <div className="p-12 text-center text-red-500 text-sm">{error}</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <BookOpen size={40} className="text-slate-200 mx-auto mb-3" />
            <p className="text-slate-500 font-medium">No ledger entries found.</p>
            <p className="text-slate-400 text-xs mt-1">GL entries are automatically created when loans are disbursed.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs font-bold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Reference</th>
                  <th className="px-5 py-3">Description</th>
                  <th className="px-5 py-3">Debit Account</th>
                  <th className="px-5 py-3">Credit Account</th>
                  <th className="px-5 py-3 text-right">Amount (Rs.)</th>
                  <th className="px-5 py-3">Method</th>
                  <th className="px-5 py-3">By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map(entry => (
                  <tr key={entry.entryId} className="hover:bg-[#FDF7FA]/60 transition">
                    <td className="px-5 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">{entry.entryDate}</td>
                    <td className="px-5 py-3 font-mono text-xs text-[#880E4F] font-bold whitespace-nowrap">
                      {extractAccountRef(entry.referenceNumber, entry.description)}
                    </td>
                    <td className="px-5 py-3 text-slate-700 max-w-xs">
                      <p className="text-xs leading-snug">{formatDescriptionBilingual(entry.description)}</p>
                    </td>
                    <td className="px-5 py-3">
                      <span className={`text-xs font-bold px-2 py-1 rounded-full ${accountColor(entry.debitAccount)}`}>
                        {accountLabel(entry.debitAccount)}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <span className={`text-xs font-bold px-2 py-1 rounded-full ${accountColor(entry.creditAccount)}`}>
                        {accountLabel(entry.creditAccount)}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-bold text-slate-800">
                      {Number(entry.amount).toLocaleString()}
                    </td>
                    <td className="px-5 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${entry.paymentMethod === 'CASH' ? 'bg-green-100 text-green-700' : 'bg-[#FDF2F8] text-[#880E4F]'}`}>
                        {entry.paymentMethod || '—'}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-500">{entry.createdBy || '—'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 font-bold text-slate-700 border-t-2 border-slate-200">
                <tr>
                  <td colSpan={5} className="px-5 py-3 text-right text-sm">TOTALS</td>
                  <td className="px-5 py-3 text-right font-mono text-base text-[#880E4F]">
                    Rs. {totalDebit.toLocaleString()}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Summary Ledger View (ශේෂ පත්‍ර ලේඛන සාරාංශය) ──────────────────────────────
function SummaryLedgerView({ branchId, members }: { branchId?: number; members: AccountService.MemberData[] }) {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [filterMode, setFilterMode] = useState<'MONTH' | 'PERIOD'>('MONTH');
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1); // 1-12
  const [startDate, setStartDate] = useState<string>(new Date().toLocaleDateString('en-CA'));
  const [endDate, setEndDate] = useState<string>(new Date().toLocaleDateString('en-CA'));
  const [branches, setBranches] = useState<any[]>([]);

  useEffect(() => {
    BranchService.getBranches().then(setBranches).catch(() => {});
  }, []);

  const getDynamicBranchName = () => {
    const b = branches.find(x => x.branchId === branchId);
    return b ? b.branchName : `Branch ${branchId}`;
  };
  const [summaryData, setSummaryData] = useState<{
    memberActive: { name: string; count: number; balance: number }[];
    memberInactive: { name: string; count: number; balance: number }[];
    nonMemberActive: { name: string; count: number; balance: number }[];
    nonMemberInactive: { name: string; count: number; balance: number }[];
    fds: { name: string; count: number; balance: number }[];
    loans: { name: string; count: number; balance: number }[];
    pawning: { name: string; count: number; balance: number }[];
    totalSavings: number;
    totalFds: number;
    totalLoans: number;
    totalPawn: number;
    totalLiabilities: number;
    totalAssets: number;
  } | null>(null);

  const MONTHS = [
    { value: 1, label: 'ජනවාරි (January)' },
    { value: 2, label: 'පෙබරවාරි (February)' },
    { value: 3, label: 'මාර්තු (March)' },
    { value: 4, label: 'අප්‍රේල් (April)' },
    { value: 5, label: 'මැයි (May)' },
    { value: 6, label: 'ජූනි (June)' },
    { value: 7, label: 'ජූලි (July)' },
    { value: 8, label: 'අගෝස්තු (August)' },
    { value: 9, label: 'සැප්තැම්බර් (September)' },
    { value: 10, label: 'ඔක්තෝබර් (October)' },
    { value: 11, label: 'නොවැම්බර් (November)' },
    { value: 12, label: 'දෙසැම්බර් (December)' },
  ];

  const fetchSummary = async () => {
    setLoading(true);
    try {
      const [savings, fds, loansList, pawnTickets, fdTypes] = await Promise.all([
        AccountService.getBranchAccounts().catch(() => []),
        AccountService.getFixedDeposits().catch(() => []),
        LoanService.getLoans().catch(() => []),
        PawningService.getTicketsByBranch(branchId || 1).catch(() => []),
        AccountService.getFixedDepositTypes().catch(() => [])
      ]);

      let toDateVal: Date;
      let fromDateVal: Date | null = null;
      if (filterMode === 'MONTH') {
        const year = new Date().getFullYear();
        const endDay = new Date(year, selectedMonth, 0).getDate();
        const toDateStr = `${year}-${String(selectedMonth).padStart(2, '0')}-${String(endDay).padStart(2, '0')}`;
        toDateVal = new Date(toDateStr);
      } else {
        fromDateVal = new Date(startDate);
        toDateVal = new Date(endDate);
      }

      const isBeforeDate = (dateVal: any) => {
        if (!dateVal) return true;
        const d = new Date(dateVal);
        if (fromDateVal && d < fromDateVal) return false;
        return d <= toDateVal;
      };

      // Filter by selected month
      const filteredSavings = savings.filter((a: any) => isBeforeDate(a.createdAt || a.openedDate));
      const filteredFds = fds.filter((f: any) => f.status === 'ACTIVE' && isBeforeDate(f.createdAt || f.openedDate));
      
      const overdueSavedIds = new Set<string>(JSON.parse(localStorage.getItem('hmcs_overdue_loans') || '[]'));
      const filteredLoans = loansList.filter((l: any) => {
        if (overdueSavedIds.has(l.loanId)) l.status = 'OVERDUE';
        if (l.status !== 'ACTIVE' && l.status !== 'DISBURSED' && l.status !== 'OVERDUE') return false;
        const lDate = l.disbursementDate || l.createdAt || l.appliedDate;
        return isBeforeDate(lDate);
      });

      const filteredPawn = pawnTickets.filter((t: any) => {
        if (t.status !== 'ACTIVE' && t.status !== 'OVERDUE') return false;
        return isBeforeDate(t.issueDate);
      });

      const getDisplayName = (typeStr: string) => {
        const tLower = typeStr.toLowerCase().trim();
        if (tLower === 'samanaya' || tLower === 'normal') return 'සාමාන්‍ය';
        if (tLower === 'janasetha') return 'ජනසෙත';
        if (tLower === 'ranthilina') return 'රන්තිලින';
        if (tLower === 'arunalu') return 'අරුණලු';
        if (tLower === 'dhana_yojana' || tLower === 'dhana yojana') return 'ධනෝපායන';
        if (tLower === 'vandana') return 'වන්දනා';
        if (tLower === 'jeewana' || tLower === 'jeevana') return 'ජීවන';
        if (tLower === 'sewana') return 'සෙවන';
        return typeStr;
      };

      // 1. Group Savings by member status and active status
      const memberActiveGroups: { [key: string]: { count: number; balance: number } } = {};
      const memberInactiveGroups: { [key: string]: { count: number; balance: number } } = {};
      const nonMemberActiveGroups: { [key: string]: { count: number; balance: number } } = {};
      const nonMemberInactiveGroups: { [key: string]: { count: number; balance: number } } = {};

      filteredSavings.forEach((a: any) => {
        const rawType = a.accountType || 'Normal Savings';
        const type = getDisplayName(rawType);
        const isMember = a.isSocietyMember !== false;
        const isActive = a.status === 'ACTIVE';

        const targetGroup = isMember 
          ? (isActive ? memberActiveGroups : memberInactiveGroups)
          : (isActive ? nonMemberActiveGroups : nonMemberInactiveGroups);

        if (!targetGroup[type]) {
          targetGroup[type] = { count: 0, balance: 0 };
        }
        targetGroup[type].count += 1;
        targetGroup[type].balance += Number(a.balance) || 0;
      });

      const memberActiveList = Object.keys(memberActiveGroups).map(name => ({
        name,
        count: memberActiveGroups[name].count,
        balance: memberActiveGroups[name].balance
      }));
      const memberInactiveList = Object.keys(memberInactiveGroups).map(name => ({
        name,
        count: memberInactiveGroups[name].count,
        balance: memberInactiveGroups[name].balance
      }));
      const nonMemberActiveList = Object.keys(nonMemberActiveGroups).map(name => ({
        name,
        count: nonMemberActiveGroups[name].count,
        balance: nonMemberActiveGroups[name].balance
      }));
      const nonMemberInactiveList = Object.keys(nonMemberInactiveGroups).map(name => ({
        name,
        count: nonMemberInactiveGroups[name].count,
        balance: nonMemberInactiveGroups[name].balance
      }));

      // 2. Fixed Deposits (Group by category only)
      const getFdCategoryName = (f: any) => {
        const typeObj = fdTypes.find((t: any) => t.id === f.typeId || t.id === f.fdTypeId);
        if (typeObj && typeObj.name) {
          // E.g. "සාමාන්‍ය ස්ථාවර තැන්පතු - 12 මාස" -> "සාමාන්‍ය ස්ථාවර තැන්පතු"
          return typeObj.name.split(' - ')[0].trim();
        }
        // Fallback if type not found
        return 'සාමාන්‍ය ස්ථාවර තැන්පතු';
      };

      const fdGroups: { [key: string]: { count: number; balance: number } } = {};
      filteredFds.forEach((f: any) => {
        const type = getFdCategoryName(f);
        
        if (!fdGroups[type]) {
          fdGroups[type] = { count: 0, balance: 0 };
        }
        fdGroups[type].count += 1;
        fdGroups[type].balance += Number(f.principalAmount) || 0;
      });

      const fdList = Object.keys(fdGroups).map(name => ({
        name,
        count: fdGroups[name].count,
        balance: fdGroups[name].balance
      }));

      // 3. Group Loans by type
      const loanGroups: { [key: string]: { count: number; balance: number } } = {};
      filteredLoans.forEach((l: any) => {
        const type = l.status === 'OVERDUE' 
          ? 'කල්පසු වූ ණය (Overdue Loans)' 
          : (l.loanType?.name || l.loanTypeStr || 'Normal Loan');
        if (!loanGroups[type]) {
          loanGroups[type] = { count: 0, balance: 0 };
        }
        loanGroups[type].count += 1;
        loanGroups[type].balance += Number(l.outstandingBalance || l.disbursedAmount || l.requestedAmount || 0);
      });

      const loanList = Object.keys(loanGroups).map(name => ({
        name,
        count: loanGroups[name].count,
        balance: loanGroups[name].balance
      })).sort((a, b) => {
        if (a.name.includes('Overdue')) return 1;
        if (b.name.includes('Overdue')) return -1;
        return 0;
      });

      // 4. Pawning
      const totalPawnLoan = filteredPawn.reduce((sum: number, t: any) => sum + (Number(t.advanceAmount) || 0), 0);
      let totalPaymentsCount = 0;
      let totalPaymentsAmount = 0;
      filteredPawn.forEach((t: any) => {
        if (t.payments && Array.isArray(t.payments)) {
          totalPaymentsCount += t.payments.length;
          totalPaymentsAmount += t.payments.reduce((sum: number, p: any) => sum + (Number(p.paymentAmount) || 0), 0);
        }
      });

      const pawnList: any[] = [];
      if (filteredPawn.length > 0) {
        pawnList.push({ name: 'උ/ණය (Pawn Loans)', count: filteredPawn.length, balance: totalPawnLoan });
        pawnList.push({ name: 'උ/වාරික (Pawn Repayments)', count: totalPaymentsCount, balance: totalPaymentsAmount });
      }

      const totalS = filteredSavings.reduce((s: number, a: any) => s + (Number(a.balance) || 0), 0);
      const totalF = fdList.reduce((s, i) => s + i.balance, 0);
      const totalL = loanList.reduce((s, i) => s + i.balance, 0);
      const totalP = totalPawnLoan - totalPaymentsAmount;

      setSummaryData({
        memberActive: memberActiveList,
        memberInactive: memberInactiveList,
        nonMemberActive: nonMemberActiveList,
        nonMemberInactive: nonMemberInactiveList,
        fds: fdList,
        loans: loanList,
        pawning: pawnList,
        totalSavings: totalS,
        totalFds: totalF,
        totalLoans: totalL,
        totalPawn: totalP,
        totalLiabilities: totalS + totalF,
        totalAssets: totalL + totalP
      });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, [branchId, selectedMonth, filterMode, startDate, endDate]);

  const splitBalance = (val: number) => {
    const parts = Number(val || 0).toFixed(2).split('.');
    return {
      rupees: parts[0],
      cents: parts[1]
    };
  };

  const handlePrint = () => {
    const element = document.getElementById('summary-ledger-printable');
    if (!element) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    
    // Copy all style links and scripts from the parent document to print window so styles compile
    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map(node => node.outerHTML)
      .join('\n');

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Summary Ledger - ${t(getDynamicBranchName())}</title>
          ${styles}
          <style>
            @media print {
              body {
                background-color: white !important;
                padding: 0 !important;
                margin: 0 !important;
              }
              /* Landscape orientation for wider tables */
              @page {
                size: A4 landscape;
                margin: 5mm;
              }
              #summary-ledger-printable {
                border: 3px solid #1E40AF !important;
                box-shadow: none !important;
                padding: 15px !important;
                background-image: none !important;
                width: 100% !important;
                max-width: 100% !important;
                margin: 0 !important;
              }
            }
            body {
              padding: 20px;
              background-color: #FAF8F5;
              font-family: 'Noto Sans Sinhala', sans-serif;
            }
          </style>
        </head>
        <body>
          <div class="w-full">
            ${element.outerHTML}
          </div>
          <script>
            window.onload = function() {
              setTimeout(function() {
                window.print();
                window.close();
              }, 500);
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className="space-y-6">
      
      {/* Premium Outside Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-2xl shadow-sm border border-slate-100 select-none">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50/50 flex items-center justify-center text-[#1E40AF]">
            <ClipboardList size={20} />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-800">{t(`ශාඛා සාරාංශ ලේඛනය (Branch Summary Ledger)`)}</h4>
            <p className="text-xs text-slate-500 font-medium">{t('ශාඛාව (Branch):')} {t(getDynamicBranchName())}</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-600">{t(`පෙරහන් කරන්න (Filter By):`)}</span>
            <div className="flex border border-slate-200 rounded-lg overflow-hidden shrink-0">
              <button
                className={`px-3 py-1.5 text-xs font-bold transition-colors ${filterMode === 'MONTH' ? 'bg-[#1E40AF] text-white shadow-inner' : 'bg-white text-slate-700 hover:bg-slate-50'}`}
                onClick={() => setFilterMode('MONTH')}
              >
                {t(`මාසික (Monthly)`)}
              </button>
              <button
                className={`px-3 py-1.5 text-xs font-bold transition-colors ${filterMode === 'PERIOD' ? 'bg-[#1E40AF] text-white shadow-inner' : 'bg-white text-slate-700 hover:bg-slate-50'}`}
                onClick={() => setFilterMode('PERIOD')}
              >
                {t(`කාලය (Period)`)}
              </button>
            </div>
            
            {filterMode === 'MONTH' ? (
              <select
                value={selectedMonth}
                onChange={e => setSelectedMonth(Number(e.target.value))}
                className="border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold rounded-xl px-4 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all cursor-pointer shadow-sm min-w-[150px]"
              >
                {MONTHS.map(m => (
                  <option key={m.value} value={m.value}>
                    {t(m.label)}
                  </option>
                ))}
              </select>
            ) : (
              <div className="flex items-center gap-1 border border-slate-200 bg-slate-50 rounded-xl px-2 py-1 shadow-sm">
                <input 
                  type="date" 
                  value={startDate}
                  onChange={e => setStartDate(e.target.value)}
                  className="bg-transparent text-slate-700 font-bold text-xs focus:outline-none cursor-pointer"
                />
                <span className="text-slate-400 font-bold px-1">-</span>
                <input 
                  type="date" 
                  value={endDate}
                  onChange={e => setEndDate(e.target.value)}
                  className="bg-transparent text-slate-700 font-bold text-xs focus:outline-none cursor-pointer"
                />
              </div>
            )}
          </div>
          
          <button
            onClick={handlePrint}
            className="flex items-center gap-2 bg-[#1E40AF] hover:bg-[#1E3A8A] text-white font-bold px-4 py-2 rounded-xl text-xs shadow-sm hover:shadow transition-all cursor-pointer"
          >
            <Printer size={14} />
            {t(`මුද්‍රණය කරන්න (Print)`)}</button>
        </div>
      </div>

      <div id="summary-ledger-printable" className="bg-[#FAF8F5] rounded-3xl border-4 border-[#880E4F]/30 shadow-2xl p-8 relative overflow-hidden select-none"
           style={{
             backgroundImage: 'linear-gradient(rgba(0, 0, 0, 0.04) 1px, transparent 1px)',
             backgroundSize: '100% 30px',
             lineHeight: '30px'
           }}>
        
        {/* Lined Notebook Header */}
        <div className="flex justify-between items-center mb-6 border-b-2 border-[#880E4F]/40 pb-3 shrink-0">
          <div className="text-xs font-bold text-[#880E4F] font-mono">{t('ශාඛාව (Branch):')} {t(getDynamicBranchName())}</div>
          <div className="text-xs font-bold text-[#880E4F] font-mono">
            {filterMode === 'MONTH' ? (
              <>{t(`මාසය (Month):`)} {t(MONTHS.find(m => m.value === selectedMonth)?.label || '')}</>
            ) : (
              <>කාලය (Period): {startDate} සිට {endDate} දක්වා</>
            )}
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-[#880E4F] animate-pulse font-bold text-sm">{t(`දත්ත සාරාංශය සකස් කරමින්... (Generating ledger balances...)`)}</div>
        ) : !summaryData ? (
          <div className="p-12 text-center text-[#880E4F] font-bold text-sm">{t(`දත්ත ලබා ගැනීමට අපොහොසත් විය.`)}</div>
        ) : (
          <div className="grid grid-cols-2 border-4 border-[#880E4F] rounded-2xl overflow-hidden divide-x-4 divide-double divide-[#880E4F] bg-[#FAF8F5]">
            
            {/* Left Side: Liabilities (Savings & Fixed) */}
            <div>
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b-2 border-[#880E4F] text-[#780B46] font-bold bg-[#FDF2F8]/60">
                    <th className="px-3 py-2 border-r border-[#880E4F]/35 w-[45%]">{t(`ලේඛනය (Category)`)}</th>
                    <th className="px-3 py-2 border-r border-[#880E4F]/35 text-center w-[15%]">{t(`ගි/ගණ`)}</th>
                    <th className="px-3 py-2 text-right w-[40%]" colSpan={2}>{t(`ශේෂය (Balance)`)}</th>
                  </tr>
                </thead>
                <tbody className="font-semibold text-[#4A062B]">
                  
                  {/* 1. Main Headline */}
                  <tr className="bg-amber-50/30 text-[#880E4F] border-b border-[#880E4F]/30">
                    <td className="px-3 py-1 font-bold italic" colSpan={4}>{t(`ඉතුරුම් තැන්පතු (Savings Deposits)`)}</td>
                  </tr>

                  {/* 1.1 සාමාජික ගිණුම් (Member Accounts) */}
                  {summaryData.memberActive.length > 0 && (
                    <>
                      <tr className="bg-[#FDF2F8]/30 text-slate-700 border-b border-[#880E4F]/20 font-bold italic text-xs">
                        <td className="px-4 py-0.5 pl-6" colSpan={4}>{t(`සාමාජික ගිණුම් (Member Accounts)`)}</td>
                      </tr>
                      {summaryData.memberActive.map((item, idx) => {
                        const sb = splitBalance(item.balance);
                        return (
                          <tr key={`sav-ma-${idx}`} className="hover:bg-[#FDF2F8]/60 border-b border-[#880E4F]/20">
                            <td className="px-4 py-1 border-r border-[#880E4F]/35 pl-10">{t(item.name.trim())}</td>
                            <td className="px-3 py-1 border-r border-[#880E4F]/35 text-center font-mono">{item.count}</td>
                            <td className="px-3 py-1 text-right font-mono border-r border-[#880E4F]/20">{sb.rupees}</td>
                            <td className="px-1.5 py-1 text-center font-mono text-[10px] w-8">{sb.cents}</td>
                          </tr>
                        );
                      })}
                      <tr className="border-b border-[#EBDCE5] text-[#4A062B] bg-[#FDF2F8]/80 font-extrabold shadow-[inset_0_0_10px_rgba(136,14,79,0.12)]">
                        <td className="px-3 py-1 border-r border-[#880E4F]/35 pl-8 text-[11px] italic">{t(`එකතුව (සාමාජික ගිණුම්)`)}</td>
                        <td className="px-3 py-1 border-r border-[#880E4F]/35 text-center font-mono text-[11px]">
                          {summaryData.memberActive.reduce((s, i) => s + i.count, 0)}
                        </td>
                        <td className="px-3 py-1 text-right font-mono border-r border-[#880E4F]/20 text-[11px]">
                          {splitBalance(summaryData.memberActive.reduce((s, i) => s + i.balance, 0)).rupees}
                        </td>
                        <td className="px-1.5 py-1 text-center font-mono text-[10px] w-8">
                          {splitBalance(summaryData.memberActive.reduce((s, i) => s + i.balance, 0)).cents}
                        </td>
                      </tr>
                    </>
                  )}

                  {/* 1.2 සාමාජික නොවන ගිණුම් (Non-Member Accounts) */}
                  {summaryData.nonMemberActive.length > 0 && (
                    <>
                      <tr className="bg-[#FDF2F8]/30 text-slate-700 border-b border-[#880E4F]/20 font-bold italic text-xs">
                        <td className="px-4 py-0.5 pl-6" colSpan={4}>{t(`සාමාජික නොවන ගිණුම් (Non-Member Accounts)`)}</td>
                      </tr>
                      {summaryData.nonMemberActive.map((item, idx) => {
                        const sb = splitBalance(item.balance);
                        return (
                          <tr key={`sav-nma-${idx}`} className="hover:bg-[#FDF2F8]/60 border-b border-[#880E4F]/20">
                            <td className="px-4 py-1 border-r border-[#880E4F]/35 pl-10">{t(item.name.trim())}</td>
                            <td className="px-3 py-1 border-r border-[#880E4F]/35 text-center font-mono">{item.count}</td>
                            <td className="px-3 py-1 text-right font-mono border-r border-[#880E4F]/20">{sb.rupees}</td>
                            <td className="px-1.5 py-1 text-center font-mono text-[10px] w-8">{sb.cents}</td>
                          </tr>
                        );
                      })}
                      <tr className="border-b border-[#EBDCE5] text-[#4A062B] bg-[#FDF2F8]/80 font-extrabold shadow-[inset_0_0_10px_rgba(136,14,79,0.12)]">
                        <td className="px-3 py-1 border-r border-[#880E4F]/35 pl-8 text-[11px] italic">{t(`එකතුව (සාමාජික නොවන ගිණුම්)`)}</td>
                        <td className="px-3 py-1 border-r border-[#880E4F]/35 text-center font-mono text-[11px]">
                          {summaryData.nonMemberActive.reduce((s, i) => s + i.count, 0)}
                        </td>
                        <td className="px-3 py-1 text-right font-mono border-r border-[#880E4F]/20 text-[11px]">
                          {splitBalance(summaryData.nonMemberActive.reduce((s, i) => s + i.balance, 0)).rupees}
                        </td>
                        <td className="px-1.5 py-1 text-center font-mono text-[10px] w-8">
                          {splitBalance(summaryData.nonMemberActive.reduce((s, i) => s + i.balance, 0)).cents}
                        </td>
                      </tr>
                    </>
                  )}

                  {/* 1.3 සාමාජික අක්‍රීය ගිණුම් (Inactive Member Accounts) */}
                  {summaryData.memberInactive.length > 0 && (
                    <>
                      <tr className="bg-[#FDF2F8]/30 text-slate-700 border-b border-[#880E4F]/20 font-bold italic text-xs">
                        <td className="px-4 py-0.5 pl-6" colSpan={4}>{t(`සාමාජික අක්‍රීය ගිණුම් (Inactive Member Accounts)`)}</td>
                      </tr>
                      {summaryData.memberInactive.map((item, idx) => {
                        const sb = splitBalance(item.balance);
                        return (
                          <tr key={`sav-mi-${idx}`} className="hover:bg-[#FDF2F8]/60 border-b border-[#880E4F]/20 text-slate-500 bg-slate-50/40">
                            <td className="px-4 py-1 border-r border-[#880E4F]/35 pl-10">{t(item.name.trim())}</td>
                            <td className="px-3 py-1 border-r border-[#880E4F]/35 text-center font-mono">{item.count}</td>
                            <td className="px-3 py-1 text-right font-mono border-r border-[#880E4F]/20">{sb.rupees}</td>
                            <td className="px-1.5 py-1 text-center font-mono text-[10px] w-8">{sb.cents}</td>
                          </tr>
                        );
                      })}
                      <tr className="border-b border-[#EBDCE5] text-[#4A062B] bg-[#FDF2F8]/80 font-extrabold shadow-[inset_0_0_10px_rgba(136,14,79,0.12)]">
                        <td className="px-3 py-1 border-r border-[#880E4F]/35 pl-8 text-[11px] italic">{t(`එකතුව (සාමාජික අක්‍රීය)`)}</td>
                        <td className="px-3 py-1 border-r border-[#880E4F]/35 text-center font-mono text-[11px]">
                          {summaryData.memberInactive.reduce((s, i) => s + i.count, 0)}
                        </td>
                        <td className="px-3 py-1 text-right font-mono border-r border-[#880E4F]/20 text-[11px]">
                          {splitBalance(summaryData.memberInactive.reduce((s, i) => s + i.balance, 0)).rupees}
                        </td>
                        <td className="px-1.5 py-1 text-center font-mono text-[10px] w-8">
                          {splitBalance(summaryData.memberInactive.reduce((s, i) => s + i.balance, 0)).cents}
                        </td>
                      </tr>
                    </>
                  )}

                  {/* 1.4 සාමාජික නොවන අක්‍රීය ගිණුම් (Inactive Non-Member Accounts) */}
                  {summaryData.nonMemberInactive.length > 0 && (
                    <>
                      <tr className="bg-[#FDF2F8]/30 text-slate-700 border-b border-[#880E4F]/20 font-bold italic text-xs">
                        <td className="px-4 py-0.5 pl-6" colSpan={4}>{t(`සාමාජික නොවන අක්‍රීය ගිණුම් (Inactive Non-Member Accounts)`)}</td>
                      </tr>
                      {summaryData.nonMemberInactive.map((item, idx) => {
                        const sb = splitBalance(item.balance);
                        return (
                          <tr key={`sav-nmi-${idx}`} className="hover:bg-[#FDF2F8]/60 border-b border-[#880E4F]/20 text-slate-500 bg-slate-50/40">
                            <td className="px-4 py-1 border-r border-[#880E4F]/35 pl-10">{t(item.name.trim())}</td>
                            <td className="px-3 py-1 border-r border-[#880E4F]/35 text-center font-mono">{item.count}</td>
                            <td className="px-3 py-1 text-right font-mono border-r border-[#880E4F]/20">{sb.rupees}</td>
                            <td className="px-1.5 py-1 text-center font-mono text-[10px] w-8">{sb.cents}</td>
                          </tr>
                        );
                      })}
                      <tr className="border-b border-[#EBDCE5] text-[#4A062B] bg-[#FDF2F8]/80 font-extrabold shadow-[inset_0_0_10px_rgba(136,14,79,0.12)]">
                        <td className="px-3 py-1 border-r border-[#880E4F]/35 pl-8 text-[11px] italic">{t(`එකතුව (සාමාජික නොවන අක්‍රීය)`)}</td>
                        <td className="px-3 py-1 border-r border-[#880E4F]/35 text-center font-mono text-[11px]">
                          {summaryData.nonMemberInactive.reduce((s, i) => s + i.count, 0)}
                        </td>
                        <td className="px-3 py-1 text-right font-mono border-r border-[#880E4F]/20 text-[11px]">
                          {splitBalance(summaryData.nonMemberInactive.reduce((s, i) => s + i.balance, 0)).rupees}
                        </td>
                        <td className="px-1.5 py-1 text-center font-mono text-[10px] w-8">
                          {splitBalance(summaryData.nonMemberInactive.reduce((s, i) => s + i.balance, 0)).cents}
                        </td>
                      </tr>
                    </>
                  )}

                  {/* 1.3 මුළු ඉතුරුම් තැන්පතු එකතුව */}
                  <tr className="bg-[#FCE7F3]/80 text-[#780B46] font-black border-b-2 border-[#880E4F]/40 shadow-[inset_0_0_15px_rgba(136,14,79,0.18)]">
                    <td className="px-3 py-1 border-r border-[#880E4F]/35 pl-6">{t(`එකතුව (ඉතුරුම් තැන්පතු)`)}</td>
                    <td className="px-3 py-1 border-r border-[#880E4F]/35 text-center font-mono">
                      {summaryData.memberActive.reduce((s, i) => s + i.count, 0) +
                       summaryData.memberInactive.reduce((s, i) => s + i.count, 0) +
                       summaryData.nonMemberActive.reduce((s, i) => s + i.count, 0) +
                       summaryData.nonMemberInactive.reduce((s, i) => s + i.count, 0)}
                    </td>
                    <td className="px-3 py-1 text-right font-mono border-r border-[#880E4F]/20">
                      {splitBalance(summaryData.totalSavings).rupees}
                    </td>
                    <td className="px-1.5 py-1 text-center font-mono text-[10px] w-8">
                      {splitBalance(summaryData.totalSavings).cents}
                    </td>
                  </tr>

                  {/* 2. Fixed Deposits Section Headline */}
                  <tr className="bg-amber-50/30 text-[#880E4F] border-b border-[#880E4F]/30">
                    <td className="px-3 py-1 font-bold italic" colSpan={4}>{t(`ස්ථාවර තැන්පතු (Fixed Deposits)`)}</td>
                  </tr>
                  {summaryData.fds.map((item, idx) => {
                    const sb = splitBalance(item.balance);
                    return (
                      <tr key={`fd-${idx}`} className="hover:bg-[#FDF2F8]/60 border-b border-[#880E4F]/20">
                        <td className="px-4 py-1 border-r border-[#880E4F]/35 pl-6">{t(item.name.trim())}</td>
                        <td className="px-3 py-1 border-r border-[#880E4F]/35 text-center font-mono">{item.count}</td>
                        <td className="px-3 py-1 text-right font-mono border-r border-[#880E4F]/20">{sb.rupees}</td>
                        <td className="px-1.5 py-1 text-center font-mono text-[10px] w-8">{sb.cents}</td>
                      </tr>
                    );
                  })}
                  {summaryData.fds.length > 0 && (
                    <tr className="bg-[#FCE7F3]/80 text-[#780B46] font-black border-b-2 border-[#880E4F]/40 shadow-[inset_0_0_15px_rgba(136,14,79,0.18)]">
                      <td className="px-3 py-1 border-r border-[#880E4F]/35 pl-6">{t(`එකතුව (ස්ථාවර තැන්පතු)`)}</td>
                      <td className="px-3 py-1 border-r border-[#880E4F]/35 text-center font-mono">
                        {summaryData.fds.reduce((s, i) => s + i.count, 0)}
                      </td>
                      <td className="px-3 py-1 text-right font-mono border-r border-[#880E4F]/20">
                        {splitBalance(summaryData.totalFds).rupees}
                      </td>
                      <td className="px-1.5 py-1 text-center font-mono text-[10px] w-8">
                        {splitBalance(summaryData.totalFds).cents}
                      </td>
                    </tr>
                  )}

                </tbody>
              </table>
            </div>

            {/* Right Side: Assets (Loans & Pawning) */}
            <div>
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b-2 border-[#880E4F] text-[#780B46] font-bold bg-[#FDF2F8]/60">
                    <th className="px-3 py-2 border-r border-[#880E4F]/35 w-[45%]">{t(`ලේඛනය (Category)`)}</th>
                    <th className="px-3 py-2 border-r border-[#880E4F]/35 text-center w-[15%]">{t(`ගි/ගණ`)}</th>
                    <th className="px-3 py-2 text-right w-[40%]" colSpan={2}>{t(`ශේෂය (Balance)`)}</th>
                  </tr>
                </thead>
                <tbody className="font-semibold text-[#4A062B]">
                  
                  {/* 1. Loans Section Headline */}
                  <tr className="bg-amber-50/30 text-[#880E4F] border-b border-[#880E4F]/30">
                    <td className="px-3 py-1 font-bold italic" colSpan={4}>{t(`ණය ගිණුම් (Loans & Advances)`)}</td>
                  </tr>
                  {summaryData.loans.map((item, idx) => {
                    const sb = splitBalance(item.balance);
                    return (
                      <tr key={`loan-${idx}`} className="hover:bg-[#FDF2F8]/60 border-b border-[#880E4F]/20">
                        <td className="px-4 py-1 border-r border-[#880E4F]/35 pl-6">{t(item.name.trim())}</td>
                        <td className="px-3 py-1 border-r border-[#880E4F]/35 text-center font-mono">{item.count}</td>
                        <td className="px-3 py-1 text-right font-mono border-r border-[#880E4F]/20">{sb.rupees}</td>
                        <td className="px-1.5 py-1 text-center font-mono text-[10px] w-8">{sb.cents}</td>
                      </tr>
                    );
                  })}
                  {summaryData.loans.length > 0 && (
                    <tr className="bg-[#FCE7F3]/80 text-[#780B46] font-black border-b-2 border-[#880E4F]/40 shadow-[inset_0_0_15px_rgba(136,14,79,0.18)]">
                      <td className="px-3 py-1 border-r border-[#880E4F]/35 pl-6">{t(`එකතුව (ණය ගිණුම්)`)}</td>
                      <td className="px-3 py-1 border-r border-[#880E4F]/35 text-center font-mono">
                        {summaryData.loans.reduce((s, i) => s + i.count, 0)}
                      </td>
                      <td className="px-3 py-1 text-right font-mono border-r border-[#880E4F]/20">
                        {splitBalance(summaryData.totalLoans).rupees}
                      </td>
                      <td className="px-1.5 py-1 text-center font-mono text-[10px] w-8">
                        {splitBalance(summaryData.totalLoans).cents}
                      </td>
                    </tr>
                  )}

                  {/* 2. Pawning Section Headline */}
                  <tr className="bg-amber-50/30 text-[#880E4F] border-b border-[#880E4F]/30">
                    <td className="px-3 py-1 font-bold italic" colSpan={4}>{t(`උකස් අත්තිකාරම් (Pawn Advances)`)}</td>
                  </tr>
                  {summaryData.pawning.map((item, idx) => {
                    const sb = splitBalance(item.balance);
                    return (
                      <tr key={`pawn-${idx}`} className="hover:bg-[#FDF2F8]/60 border-b border-[#880E4F]/20">
                        <td className="px-4 py-1 border-r border-[#880E4F]/35 pl-6">{t(item.name.trim())}</td>
                        <td className="px-3 py-1 border-r border-[#880E4F]/35 text-center font-mono">{item.count}</td>
                        <td className="px-3 py-1 text-right font-mono border-r border-[#880E4F]/20">{sb.rupees}</td>
                        <td className="px-1.5 py-1 text-center font-mono text-[10px] w-8">{sb.cents}</td>
                      </tr>
                    );
                  })}
                  {summaryData.pawning.length > 0 && (
                    <tr className="bg-[#FCE7F3]/80 text-[#780B46] font-black border-b-2 border-[#880E4F]/40 shadow-[inset_0_0_15px_rgba(136,14,79,0.18)]">
                      <td className="px-3 py-1 border-r border-[#880E4F]/35 pl-6">{t(`එකතුව (උකස් අත්තිකාරම්)`)}</td>
                      <td className="px-3 py-1 border-r border-[#880E4F]/35 text-center font-mono">
                        {summaryData.pawning.reduce((s, i) => s + i.count, 0)}
                      </td>
                      <td className="px-3 py-1 text-right font-mono border-r border-[#880E4F]/20">
                        {splitBalance(summaryData.totalPawn).rupees}
                      </td>
                      <td className="px-1.5 py-1 text-center font-mono text-[10px] w-8">
                        {splitBalance(summaryData.totalPawn).cents}
                      </td>
                    </tr>
                  )}

                </tbody>
              </table>
            </div>



          </div>
        )}
      </div>
    </div>
  );
}

// ── Vault Cash View (මුදල් ශේෂය සහ ගනුදෙනු) ──────────────────────────────
function VaultCashView({ branchId }: { branchId?: number }) {
  const { t } = useLanguage();
  const user = AuthService.getCurrentUser();
  const role = user?.role?.replace('ROLE_', '') || 'TELLER';
  const [loading, setLoading] = useState(true);
  const [filterMode, setFilterMode] = useState<'MONTH' | 'DAY' | 'PERIOD'>('MONTH');
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1); // 1-12
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toLocaleDateString('en-CA'));
  const [startDate, setStartDate] = useState<string>(new Date().toLocaleDateString('en-CA'));
  const [endDate, setEndDate] = useState<string>(new Date().toLocaleDateString('en-CA'));
  const [membersMap, setMembersMap] = useState<Record<string, { memberNo: string, name: string, branchId?: number }>>({});
  
  const [userFullNameMap, setUserFullNameMap] = useState<Record<string, string>>({});
  useEffect(() => {
    import('../services/auth.service').then(Auth => {
      Auth.getUsers().then(users => {
        console.log("Fetched users for mapping:", users);
        const map: Record<string, string> = {};
        users.forEach(u => {
          if (u.username && u.fullName) {
            map[u.username] = u.fullName;
          }
        });
        console.log("userFullNameMap:", map);
        setUserFullNameMap(map);
      }).catch((e) => { console.error("Failed to fetch users in BranchDashboard:", e); });
    });
  }, []);

  // Edit Modal State
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<any>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editReason, setEditReason] = useState('');
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState('');
  const [confirmDialog, setConfirmDialog] = useState<{ isOpen: boolean; title: string; message: string; onConfirm: () => void; variant?: 'danger' | 'warning' | 'info' }>({ isOpen: false, title: '', message: '', onConfirm: () => {} });

  const handleEditClick = (rawEntry: any) => {
    setEditingTx(rawEntry);
    setEditAmount(rawEntry.amount.toString());
    setEditReason('');
    setEditError('');
    setEditModalOpen(true);
  };

  const submitEdit = async () => {
    if (!editReason.trim()) {
      setEditError('හේතුව (Reason) ඇතුලත් කිරීම අනිවාර්යයි.');
      return;
    }
    setConfirmDialog({
      isOpen: true,
      title: 'ගනුදෙනුව සංස්කරණය තහවුරු කරන්න (Confirm Edit)',
      message: 'ඔබට මෙම ගනුදෙනුවෙහි මුදල වෙනස් කිරීමට අවශ්‍ය බව ඔබට විශ්වාසද? මෙමගින් පසුගිය සියලු ශේෂයන් ස්වයංක්‍රීයව වෙනස් වනු ඇත.',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmDialog(prev => ({ ...prev, isOpen: false }));
        setEditLoading(true);
        try {
          const user = JSON.parse(localStorage.getItem('user') || '{}');
          const token = user?.token || '';
          const authHeader = {
            'Authorization': 'Bearer ' + token,
            'Content-Type': 'application/json'
          };
          let url = '';
          const isSavings = editingTx.creditAccount?.includes('SAVINGS') || editingTx.debitAccount?.includes('SAVINGS');
          const isLoan = editingTx.creditAccount?.includes('LOAN') || editingTx.debitAccount?.includes('LOAN') || editingTx.entryType === 'FIELD_CASH_HANDOVER';
          
          let idToEdit = editingTx.transactionId || editingTx.entryId || editingTx.referenceNumber;
          if (isLoan) {
            url = `${AccountService.API_URL}loans/transactions/${idToEdit}/edit`;
          } else if (editingTx.creditAccount?.includes('PAWN') || editingTx.debitAccount?.includes('PAWN')) {
            url = `${AccountService.API_URL}pawning/tickets/transactions/${idToEdit}/edit`;
          } else if (editingTx.creditAccount?.includes('FIXED_DEPOSIT') || editingTx.debitAccount?.includes('FIXED_DEPOSIT')) {
            url = `${AccountService.API_URL}fixed-deposits/transactions/${idToEdit}/edit`;
          } else {
            url = `${AccountService.API_URL}transactions/${idToEdit}/edit`;
          }

          if (!idToEdit) {
            throw new Error('මෙම ගනුදෙනුව සංස්කරණය කළ නොහැක. (Transaction ID missing)');
          }

          await axios.post(url, 
            { newAmount: Number(editAmount), reason: editReason },
            { headers: authHeader }
          );
          
          setEditModalOpen(false);
          (window as any).showToast?.('ගණුදෙනුව සාර්ථකව සංස්කරණය කරන ලදී! (Transaction Edited Successfully!)', 'success');
          fetchCashData(); // Refresh list
        } catch (err: any) {
          setEditError(err.message);
        } finally {
          setEditLoading(false);
        }
      }
    });
  };
  
  const [ticketsMap, setTicketsMap] = useState<Record<string, { memberNo: string, name: string, typeStr?: string }>>({});

  useEffect(() => {
    AccountService.getBranchMembers().then(members => {
      const map: Record<string, { memberNo: string, name: string }> = {};
      if (Array.isArray(members)) {
        members.forEach(m => {
          const info = {
            memberNo: m.membershipNumber || m.memberId || '',
            name: m.nameWithInitials || m.fullName || 'Unknown',
            branchId: m.registeredBranchId
          };
          if (m.memberId) map[String(m.memberId)] = info;
          if (m.membershipNumber) map[String(m.membershipNumber)] = info;
          if (m.id) map[String(m.id)] = info;
        });
      }
      setMembersMap(map);

      Promise.all([
        PawningService.getTicketsByBranch(branchId || 1).catch(() => []),
        LoanService.getLoans().catch(() => []),
        AccountService.getBranchAccounts().catch(() => [])
      ]).then(([tickets, loans, accounts]) => {
        const tMap: Record<string, { memberNo: string, name: string, typeStr?: string }> = {};
        if (Array.isArray(tickets)) {
          tickets.forEach(t => {
            if (t.ticketNumber && t.memberId) {
              const minfo = map[String(t.memberId)] || { memberNo: String(t.memberId), name: t.memberName || t.member?.nameWithInitials || 'සාමාජික' };
              const enrichedInfo = { ...minfo };
              if (!enrichedInfo.branchId && t.branchId) enrichedInfo.branchId = t.branchId;
              tMap[String(t.ticketNumber)] = enrichedInfo;
            }
          });
        }
        if (Array.isArray(loans)) {
          loans.forEach((l: any) => {
            const minfo = map[String(l.memberId)] || { 
              memberNo: String(l.memberId || ''), 
              name: l.applicationData?.applicant?.applicantName || l.applicationData?.applicant?.name || l.applicantDetail?.applicantName || 'සාමාජික' 
            };
            const enrichedInfo = { ...minfo, typeStr: l.loanType?.name || l.loanTypeStr, accountNumber: l.accountNumber };
            if (!enrichedInfo.branchId && l.branchId) enrichedInfo.branchId = l.branchId;
            if (l.accountNumber) tMap[String(l.accountNumber)] = enrichedInfo;
            if (l.applicationNumber) tMap[String(l.applicationNumber)] = enrichedInfo;
            if (l.loanId) tMap[String(l.loanId)] = enrichedInfo;
          });
        }
        if (Array.isArray(accounts)) {
          accounts.forEach((a: any) => {
            if (a.accountNumber && a.memberId) {
              const minfo = map[String(a.memberId)] || { memberNo: String(a.memberId), name: 'සාමාජික' };
              const enrichedInfo = { ...minfo };
              if (!enrichedInfo.branchId && a.branchId) enrichedInfo.branchId = a.branchId;
              tMap[String(a.accountNumber)] = enrichedInfo;
            }
          });
        }
        setTicketsMap(tMap);
      });
    }).catch(console.error);
  }, [branchId]);

  const getTransactionOwner = (tx: any) => {
    if (!tx) return null;
    const ref = extractAccountRef(tx.referenceNumber, tx.description);
    if (ref && ticketsMap[ref]) return ticketsMap[ref];
    const desc = tx.description || '';
    const mMatch = desc.match(/(?:Member|සාමාජික අංකය|සාමාජික):s*([A-Za-z0-9._-]+)/i);
    if (mMatch) {
      const key = mMatch[1].trim();
      return membersMap[key] || { memberNo: key, name: 'සාමාජික' };
    }
    if (tx.memberId && membersMap[String(tx.memberId)]) return membersMap[String(tx.memberId)];
    return null;
  };

  const [cashData, setCashData] = useState<{
    inflow: { parsed: { title: string; details: string[]; account: string }; amount: number; raw: any }[];
    outflow: { parsed: { title: string; details: string[]; account: string }; amount: number; raw: any }[];
    totalInflow: number;
    totalOutflow: number;
    vaultBalance: number;
  } | null>(null);

  const [selectedLedgerTx, setSelectedLedgerTx] = useState<any>(null);
  const [asyncResolvedBranchId, setAsyncResolvedBranchId] = useState<number | null>(null);
  const [branches, setBranches] = useState<any[]>([]);

  useEffect(() => {
    if (['ADMIN', 'MANAGER'].includes(role)) {
      import('../services/branch.service').then(m => {
        m.getBranches().then(setBranches).catch(() => {});
      });
    }
  }, [role]);

  const formatBranchName = (id: number) => {
    if (user?.branchId === id && user?.branchName) return t(user.branchName);
    const b = branches.find((x: any) => x.branchId === id);
    return b ? t(b.branchName) : getBranchName(id);
  };

  useEffect(() => {
    if (!selectedLedgerTx) {
      setAsyncResolvedBranchId(null);
      return;
    }
    
    // Check if we can resolve synchronously first
    let syncBranchId = selectedLedgerTx.accountBranchId;
    if (!syncBranchId) {
      const ref = selectedLedgerTx.referenceNumber || selectedLedgerTx.loanId;
      if (ref && ticketsMap[ref]?.branchId) syncBranchId = ticketsMap[ref].branchId;
    }
    if (!syncBranchId && selectedLedgerTx.description) {
      const codeMatch = selectedLedgerTx.description.match(/\b(PW\d+|ACC-?[A-Za-z0-9-]+|LN-?[A-Za-z0-9-]+|FD-?[A-Za-z0-9-]+|RCPT-?[A-Za-z0-9-]+)\b/i);
      if (codeMatch) {
        const code = codeMatch[1].replace(/-/g, '').toUpperCase();
        const key = Object.keys(ticketsMap).find(k => k.replace(/-/g, '').toUpperCase() === code);
        if (key && ticketsMap[key]?.branchId) syncBranchId = ticketsMap[key].branchId;
      }
    }
    if (!syncBranchId && selectedLedgerTx.memberId) {
      syncBranchId = membersMap[String(selectedLedgerTx.memberId)]?.branchId;
    }

    if (syncBranchId) {
      setAsyncResolvedBranchId(syncBranchId);
      return;
    }

    // Try to resolve asynchronously
    const ref = selectedLedgerTx.referenceNumber || selectedLedgerTx.loanId || selectedLedgerTx.transactionId;
    
    const tryGlobalSearch = () => {
      if (selectedLedgerTx.description) {
        const lnMatch = selectedLedgerTx.description.match(/\b(LN-?[A-Za-z0-9-]+)\b/i);
        if (lnMatch) {
          const code = lnMatch[1].replace(/-/g, '').toUpperCase();
          import('../services/loan.service').then(m => {
            m.getGlobalLoans().then(loans => {
              const found = loans.find(l => l.accountNumber?.replace(/-/g, '').toUpperCase() === code);
              if (found && found.branchId) setAsyncResolvedBranchId(found.branchId);
            }).catch(() => {});
          });
          return;
        }
        
        const accMatch = selectedLedgerTx.description.match(/\b(ACC-?[A-Za-z0-9-]+)\b/i);
        if (accMatch) {
          const code = accMatch[1].replace(/-/g, '').toUpperCase();
          import('../services/account.service').then(m => {
            m.getGlobalAccounts().then(accounts => {
              const found = accounts.find(a => a.accountNumber?.replace(/-/g, '').toUpperCase() === code);
              if (found && found.branchId) setAsyncResolvedBranchId(found.branchId);
            }).catch(() => {});
          });
          return;
        }
      }
    };

    if (ref && /^[0-9a-fA-F]{8}-/.test(ref)) {
      import('../services/loan.service').then(m => {
        m.getLoanById(ref).then(loan => {
          if (loan && loan.branchId) {
            setAsyncResolvedBranchId(loan.branchId);
          } else {
            tryGlobalSearch();
          }
        }).catch(() => {
          tryGlobalSearch();
        });
      });
    } else {
      tryGlobalSearch();
    }
  }, [selectedLedgerTx, ticketsMap, membersMap]);

  const MONTHS = [
    { value: 1, label: 'ජනවාරි (January)' },
    { value: 2, label: 'පෙබරවාරි (February)' },
    { value: 3, label: 'මාර්තු (March)' },
    { value: 4, label: 'අප්‍රේල් (April)' },
    { value: 5, label: 'මැයි (May)' },
    { value: 6, label: 'ජූනි (June)' },
    { value: 7, label: 'ජූලි (July)' },
    { value: 8, label: 'අගෝස්තු (August)' },
    { value: 9, label: 'සැප්තැම්බර් (September)' },
    { value: 10, label: 'ඔක්තෝබර් (October)' },
    { value: 11, label: 'නොවැම්බර් (November)' },
    { value: 12, label: 'දෙසැම්බර් (December)' },
  ];

  const parseLedgerDescription = (raw: string, relatedAccount: string, mMap: Record<string, { memberNo: string, name: string }>) => {
    if (!raw) return { title: 'හඳුනා නොගත් ගනුදෙනුවක් (Unknown Transaction)', details: [], account: relatedAccount };
    
    const titleTranslations: Record<string, string> = {
      'Loan Disbursement': t('ණය මුදල නිකුත් කිරීම'),
      'Loan Repayment (Cash In)': t('ණය වාරිකය අයකර ගැනීම'),
      'Loan Repayment': t('ණය වාරිකය අයකර ගැනීම'),
      'Cash Deposit': t('මුදල් තැන්පතුව'),
      'Cash Withdrawal': t('මුදල් ආපසු ගැනීම'),
      'Pawning Advance': t('උකස් අත්තිකාරම් නිකුතුව'),
      'Pawning Redemption': t('උකස් බේරා ගැනීම')
    };

    // Split by '—' or '|'
    const parts = raw.split(/—|\|/).map(s => s.trim()).filter(Boolean);
    
    let originalTitle = parts[0] || 'Transaction';
    let title = originalTitle;
    
    // Handle specific dynamic titles
    if (originalTitle.startsWith('Field Cash Handover by')) {
      const username = originalTitle.replace('Field Cash Handover by', '').trim();
      title = `${t('ක්ෂේත්‍ර නිලධාරී අත්තිකාරම් බේරුම් කිරීම')} (${username})`;
    } else if (originalTitle.startsWith('Savings Deposit:')) {
      title = `${t('Savings Deposit:')} ${originalTitle.replace('Savings Deposit:', '').trim()}`;
    } else if (originalTitle.startsWith('Savings Withdrawal:')) {
      title = `${t('Savings Withdrawal:')} ${originalTitle.replace('Savings Withdrawal:', '').trim()}`;
    } else if (originalTitle.startsWith('Fixed Deposit Open')) {
      title = t('Fixed Deposit Open');
    } else if (originalTitle.startsWith('Pawning Repayment')) {
      title = t('Pawning Repayment');
    } else if (originalTitle.startsWith('Initial Deposit:')) {
      title = `${t('මූලික තැන්පතුව (Initial Deposit)')}: ${originalTitle.replace('Initial Deposit:', '').trim()}`;
    } else {
      title = t(titleTranslations[originalTitle] || originalTitle);
    }
    
    const details: string[] = [];
    let foundMember = false;
    let accountBranchId: number | undefined;
    
    if (parts.length > 1) {
      for (let i = 1; i < parts.length; i++) {
        let detail = parts[i];
        if (detail.startsWith('Member:')) {
          foundMember = true;
          const uuid = detail.replace('Member:', '').trim();
          const memberInfo = mMap[uuid] || ticketsMap[uuid];
          if (memberInfo) {
            detail = `${t('සාමාජිකයා (Member):')} ${memberInfo.memberNo ? memberInfo.memberNo + ' - ' : ''}${memberInfo.name}`;
            if (memberInfo.branchId) accountBranchId = memberInfo.branchId;
          } else {
            detail = `${t('සාමාජිකයා (Member):')} ${uuid}`;
          }
        } else if (detail.startsWith('සාමාජික අංකය:') || detail.startsWith('සාමාජික:')) {
          foundMember = true;
          const uuid = detail.replace(/සාමාජික අංකය:|සාමාජික:/, '').trim();
          const memberInfo = mMap[uuid] || ticketsMap[uuid];
          if (memberInfo) {
            detail = `${t('සාමාජිකයා (Member):')} ${memberInfo.memberNo ? memberInfo.memberNo + ' - ' : ''}${memberInfo.name}`;
            if (memberInfo.branchId) accountBranchId = memberInfo.branchId;
          }
        } else if (ticketsMap[detail]) {
          foundMember = true;
          const minfo = ticketsMap[detail];
          details.push(detail);
          details.push(`${t('සාමාජිකයා (Member):')} ${minfo.memberNo ? minfo.memberNo + ' - ' : ''}${minfo.name}`);
          if (minfo.branchId) accountBranchId = minfo.branchId;
          if (minfo.typeStr) details.push(`${t('ණය වර්ගය (Loan Type):')} ${t(minfo.typeStr.trim())}`);
          continue;
        }
        if (detail.startsWith('Method:')) detail = detail.replace('Method:', t('ක්‍රමය (Method):') + ' ');
        if (detail.startsWith('ක්‍රමය:')) detail = detail.replace('ක්‍රමය:', t('ක්‍රමය (Method):') + ' ');
        if (detail.startsWith('දිනය/වේලාව (Date/Time):')) detail = detail.replace('දිනය/වේලාව (Date/Time):', t('දිනය/වේලාව (Date/Time)') + ':');
        if (detail.startsWith('Date/Time:')) detail = detail.replace('Date/Time:', t('දිනය/වේලාව (Date/Time)') + ':');
        details.push(detail);
      }
    }
    
    if (!foundMember) {
      const ref = extractAccountRef('', raw);
      if (ref && ticketsMap[ref]) {
        const minfo = ticketsMap[ref];
        details.push(`${t('සාමාජිකයා (Member):')} ${minfo.memberNo ? minfo.memberNo + ' - ' : ''}${minfo.name}`);
        if (minfo.branchId) accountBranchId = minfo.branchId;
      }
    }
    
    // Always try to attach Loan/Ticket Type if available
    const refForType = extractAccountRef('', raw);
    if (refForType && ticketsMap[refForType] && ticketsMap[refForType].typeStr) {
      details.push(`${t('ණය වර්ගය (Loan Type):')} ${t(ticketsMap[refForType].typeStr.trim())}`);
    }

    const uniqueDetails = Array.from(new Set(details));
    return { title, details: uniqueDetails, account: relatedAccount, accountBranchId };
  };

  const fetchCashData = async () => {
    setLoading(true);
    try {
      const ledgerData = await LedgerService.getBranchLedger(branchId || 1).catch(() => []);

      const year = filterMode === 'MONTH' ? selectedYear : new Date().getFullYear();
      let targetDateEnd: Date;
      let isDisplayMatch: (d: any) => boolean;

      if (filterMode === 'MONTH') {
        const endDay = new Date(year, selectedMonth, 0).getDate();
        targetDateEnd = new Date(year, selectedMonth - 1, endDay, 23, 59, 59);
        isDisplayMatch = (dateVal: any) => {
          if (!dateVal) return false;
          try {
             let y, m;
             if (Array.isArray(dateVal)) {
                y = Number(dateVal[0]);
                m = Number(dateVal[1]);
             } else {
                const d = new Date(dateVal);
                y = d.getFullYear();
                m = d.getMonth() + 1;
             }
             return y === year && m === selectedMonth;
          } catch(e) { return false; }
        };
      } else if (filterMode === 'PERIOD') {
        const [sy, sm, sd] = startDate.split('-').map(Number);
        const [ey, em, ed] = endDate.split('-').map(Number);
        const targetDateStart = new Date(sy, sm - 1, sd, 0, 0, 0);
        targetDateEnd = new Date(ey, em - 1, ed, 23, 59, 59);
        isDisplayMatch = (dateVal: any) => {
          if (!dateVal) return false;
          try {
             let dObj: Date;
             if (Array.isArray(dateVal)) {
                dObj = new Date(Number(dateVal[0]), Number(dateVal[1]) - 1, Number(dateVal[2]));
             } else {
                dObj = new Date(dateVal);
             }
             return dObj >= targetDateStart && dObj <= targetDateEnd;
          } catch(e) { return false; }
        };
      } else {
        const [sy, sm, sd] = selectedDate.split('-').map(Number);
        targetDateEnd = new Date(sy, sm - 1, sd, 23, 59, 59);
        isDisplayMatch = (dateVal: any) => {
          if (!dateVal) return false;
          try {
             let y, m, d;
             if (Array.isArray(dateVal)) {
                y = Number(dateVal[0]);
                m = Number(dateVal[1]);
                d = Number(dateVal[2]);
             } else {
                const dt = new Date(dateVal);
                y = dt.getFullYear();
                m = dt.getMonth() + 1;
                d = dt.getDate();
             }
             return y === sy && m === sm && d === sd;
          } catch(e) { return false; }
        };
      }

      let cumulativeIn = 0;
      let cumulativeOut = 0;
      ledgerData.forEach((e: any) => {
        let dObj: Date;
        if (Array.isArray(e.entryDate) && e.entryDate.length >= 3) {
           dObj = new Date(e.entryDate[0], e.entryDate[1] - 1, e.entryDate[2]);
        } else {
           dObj = new Date(e.entryDate);
        }
        if (dObj && !isNaN(dObj.getTime()) && dObj <= targetDateEnd) {
          const amt = Number(e.amount) || 0;
          if (e.debitAccount === 'CASH_IN_VAULT') cumulativeIn += amt;
          if (e.creditAccount === 'CASH_IN_VAULT') cumulativeOut += amt;
        }
      });
      const vaultBalance = Math.max(0, cumulativeIn - cumulativeOut);

      const inflowList: { parsed: any; amount: number }[] = [];
      const outflowList: { parsed: any; amount: number }[] = [];

      ledgerData.filter((e: any) => isDisplayMatch(e.entryDate)).forEach((e: any) => {
        const amt = Number(e.amount) || 0;
        if (e.debitAccount === 'CASH_IN_VAULT') {
          const parsed = parseLedgerDescription(e.description || 'Cash Inflow', e.creditAccount || 'Other', membersMap);
          const timeStamp = e.createdAt || e.entryDate;
          if (timeStamp) parsed.details.push(`${t('දිනය/වේලාව (Date/Time):')} ${new Date(timeStamp).toLocaleString('en-GB')}`);
          inflowList.push({ parsed, amount: amt, raw: e });
        }
        if (e.creditAccount === 'CASH_IN_VAULT') {
          const parsed = parseLedgerDescription(e.description || 'Cash Outflow', e.debitAccount || 'Other', membersMap);
          const timeStamp = e.createdAt || e.entryDate;
          if (timeStamp) parsed.details.push(`${t('දිනය/වේලාව (Date/Time):')} ${new Date(timeStamp).toLocaleString('en-GB')}`);
          outflowList.push({ parsed, amount: amt, raw: e });
        }
      });

      const getTxTime = (item: any) => new Date(item.raw?.createdAt || item.raw?.entryDate || 0).getTime();
      inflowList.sort((a, b) => getTxTime(b) - getTxTime(a));
      outflowList.sort((a, b) => getTxTime(b) - getTxTime(a));

      const totalIn = inflowList.reduce((sum, item) => sum + item.amount, 0);
      const totalOut = outflowList.reduce((sum, item) => sum + item.amount, 0);

      setCashData({
        inflow: inflowList,
        outflow: outflowList,
        totalInflow: totalIn,
        totalOutflow: totalOut,
        vaultBalance
      });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCashData();
  }, [branchId, selectedYear, selectedMonth, selectedDate, filterMode, startDate, endDate, membersMap, ticketsMap]);

  const splitBalance = (val: number) => {
    const parts = Number(val || 0).toFixed(2).split('.');
    return {
      rupees: parts[0] || '0',
      cents: parts[1] || '00'
    };
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#FAF8F5] rounded-3xl border-4 border-[#880E4F]/30 shadow-2xl p-8 relative overflow-hidden select-none"
           style={{
             backgroundImage: 'linear-gradient(rgba(0, 0, 0, 0.04) 1px, transparent 1px)',
             backgroundSize: '100% 30px',
             lineHeight: '30px'
           }}>
        
        {/* Header */}
        <div className="flex flex-wrap justify-between items-center mb-8 border-b-2 border-[#880E4F] pb-4 gap-4">
          <div className="text-sm font-bold text-[#880E4F] font-mono">ශාඛාව (Branch): {getBranchName(branchId || 1)}</div>
          <h3 className="text-xl font-bold text-[#780B46] text-center uppercase tracking-widest font-mono flex-1 pl-4">
            {t(`මුදල් ශේෂ විස්තරය (VAULT CASH STATEMENT)`)}</h3>
          <div className="flex items-center gap-4 bg-[#FDF2F8]/70 p-2 rounded-xl border border-[#EBDCE5] shadow-sm">
            <span className="text-xs font-bold text-[#880E4F] uppercase tracking-wider pl-2 hidden sm:inline-block">Filter By:</span>
            <div className="flex border-2 border-[#880E4F] rounded-lg overflow-hidden shrink-0 shadow-sm">
              <button
                className={`px-4 py-1.5 text-xs font-bold transition-colors ${filterMode === 'MONTH' ? 'bg-[#880E4F] text-white shadow-inner' : 'bg-white text-[#880E4F] hover:bg-[#FDF2F8]'}`}
                onClick={() => setFilterMode('MONTH')}
              >
                {t(`මාසික (Monthly)`)}</button>
              <button
                className={`px-4 py-1.5 text-xs font-bold transition-colors ${filterMode === 'DAY' ? 'bg-[#880E4F] text-white shadow-inner' : 'bg-white text-[#880E4F] hover:bg-[#FDF2F8]'}`}
                onClick={() => setFilterMode('DAY')}
              >
                {t(`දෛනික (Daily)`)}</button>
              <button
                className={`px-4 py-1.5 text-xs font-bold transition-colors ${filterMode === 'PERIOD' ? 'bg-[#880E4F] text-white shadow-inner' : 'bg-white text-[#880E4F] hover:bg-[#FDF2F8]'}`}
                onClick={() => setFilterMode('PERIOD')}
              >
                {t(`කාලය (Period)`)}</button>
            </div>
            
            <div className="h-8 w-px bg-[#EBDCE5] mx-1"></div>
            
            {filterMode === 'MONTH' ? (
              <div className="flex gap-2">
                <div className="relative">
                  <select
                    value={selectedYear}
                    onChange={e => setSelectedYear(Number(e.target.value))}
                    className="appearance-none border-2 border-[#880E4F] bg-white text-[#880E4F] font-bold rounded-lg pl-4 pr-8 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 shadow-sm cursor-pointer"
                  >
                    {[0, 1, 2, 3, 4, 5].map(offset => {
                      const y = new Date().getFullYear() - offset;
                      return <option key={y} value={y}>{y}</option>;
                    })}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-[#880E4F]">
                    <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
                  </div>
                </div>
                <div className="relative">
                  <select
                    value={selectedMonth}
                    onChange={e => setSelectedMonth(Number(e.target.value))}
                    className="appearance-none border-2 border-[#880E4F] bg-white text-[#880E4F] font-bold rounded-lg pl-4 pr-8 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 shadow-sm cursor-pointer"
                  >
                    {MONTHS.map(m => (
                      <option key={m.value} value={m.value}>
                        {t(m.label)}
                      </option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-[#880E4F]">
                    <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
                  </div>
                </div>
              </div>
            ) : filterMode === 'DAY' ? (
              <input 
                type="date" 
                value={selectedDate}
                onChange={e => setSelectedDate(e.target.value)}
                className="border-2 border-[#880E4F] bg-white text-[#880E4F] font-bold rounded-lg px-4 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 shadow-sm cursor-pointer"
              />
            ) : (
              <div className="flex items-center gap-2">
                <input 
                  type="date" 
                  value={startDate}
                  onChange={e => setStartDate(e.target.value)}
                  className="border-2 border-[#880E4F] bg-white text-[#880E4F] font-bold rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 shadow-sm cursor-pointer"
                />
                <span className="text-[#880E4F] font-bold"> - </span>
                <input 
                  type="date" 
                  value={endDate}
                  onChange={e => setEndDate(e.target.value)}
                  className="border-2 border-[#880E4F] bg-white text-[#880E4F] font-bold rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#880E4F]/30 shadow-sm cursor-pointer"
                />
              </div>
            )}
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-[#880E4F] animate-pulse font-bold text-sm">{t(`දත්ත ලබා ගනිමින්... (Loading vault details...)`)}</div>
        ) : !cashData ? (
          <div className="p-12 text-center text-[#880E4F] font-bold text-sm">{t(`දත්ත ලබා ගැනීමට අපොහොසත් විය.`)}</div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-2 border-4 border-[#880E4F] rounded-2xl overflow-hidden divide-x-4 divide-double divide-[#880E4F] bg-[#FAF8F5]">
              
              {/* Left Side: Cash Inflow */}
              <div>
                <div className="bg-[#FDF2F8] p-2 font-bold text-center border-b-2 border-[#880E4F] text-[#780B46] text-sm tracking-wide">
                  {t(`මුදල් ලැබීම් (Cash Inflows / Debits)`)}</div>
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b-2 border-[#880E4F] text-[#780B46] font-bold bg-[#FDF2F8]/50">
                      <th className="px-3 py-2 border-r border-[#880E4F]/35 w-[70%]">{t(`විස්තරය (Description)`)}</th>
                      <th className="px-3 py-2 text-right w-[30%]" colSpan={2}>{t(`මුදල (Amount)`)}</th>
                      <th className="px-1 py-2 w-8"></th>
                    </tr>
                  </thead>
                  <tbody className="font-semibold text-[#4A062B]">
                    {cashData.inflow.length === 0 && (
                      <tr><td colSpan={4} className="px-3 py-4 text-center text-[#880E4F]/50 font-normal">{t(`ලැබීම් නොමැත (No inflows)`)}</td></tr>
                    )}
                    {cashData.inflow.map((item, idx) => {
                      const sb = splitBalance(item.amount);
                      return (
                        <tr key={`in-${idx}`} onClick={() => setSelectedLedgerTx({...item.raw, accountBranchId: item.parsed.accountBranchId})} className="hover:bg-[#FDF2F8]/70 border-b border-[#880E4F]/20 cursor-pointer transition-colors">
                          <td className="px-3 py-2 border-r border-[#880E4F]/35 align-top">
                            <div className="font-bold text-[#4A062B] mb-1">{item.parsed.title}</div>
                            {item.parsed.details.map((d: string, i: number) => (
                              <div key={i} className="text-[10px] text-[#880E4F] font-mono mt-0.5 opacity-90">• {d}</div>
                            ))}
                            <div className="text-[9px] bg-[#FDF2F8] border border-[#EBDCE5] text-[#780B46] px-1.5 py-0.5 rounded inline-block mt-1.5 font-mono uppercase">
                              {item.parsed.account}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right font-mono border-r border-[#880E4F]/20 align-top pt-3">{sb.rupees}</td>
                          <td className="px-1.5 py-2 text-center font-mono text-[10px] align-top pt-3.5 w-8 border-r border-[#880E4F]/20">{sb.cents}</td>
                          <td className="px-1 py-2 align-middle text-center w-8">
                            {role === 'BRANCH_MANAGER' && (
                              <button onClick={(e) => { e.stopPropagation(); handleEditClick(item.raw); }} className="text-xs bg-red-100 text-red-700 hover:bg-red-200 px-2 py-1 rounded shadow-sm border border-red-200">
                                {t(`සංස්කරණය (Edit)`)}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Right Side: Cash Outflow */}
              <div>
                <div className="bg-[#FDF2F8] p-2 font-bold text-center border-b-2 border-[#880E4F] text-[#780B46] text-sm tracking-wide">
                  {t(`මුදල් ගෙවීම් (Cash Outflows / Credits)`)}</div>
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b-2 border-[#880E4F] text-[#780B46] font-bold bg-[#FDF2F8]/50">
                      <th className="px-3 py-2 border-r border-[#880E4F]/35 w-[70%]">{t(`විස්තරය (Description)`)}</th>
                      <th className="px-3 py-2 text-right w-[30%]" colSpan={2}>{t(`මුදල (Amount)`)}</th>
                      <th className="px-1 py-2 w-8"></th>
                    </tr>
                  </thead>
                  <tbody className="font-semibold text-[#4A062B]">
                    {cashData.outflow.length === 0 && (
                      <tr><td colSpan={4} className="px-3 py-4 text-center text-[#880E4F]/50 font-normal">{t(`ගෙවීම් නොමැත (No outflows)`)}</td></tr>
                    )}
                    {cashData.outflow.map((item, idx) => {
                      const sb = splitBalance(item.amount);
                      return (
                        <tr key={`out-${idx}`} onClick={() => setSelectedLedgerTx({...item.raw, accountBranchId: item.parsed.accountBranchId})} className="hover:bg-[#FDF2F8]/70 border-b border-[#880E4F]/20 cursor-pointer transition-colors">
                          <td className="px-3 py-2 border-r border-[#880E4F]/35 align-top">
                            <div className="font-bold text-[#4A062B] mb-1">{item.parsed.title}</div>
                            {item.parsed.details.map((d: string, i: number) => (
                              <div key={i} className="text-[10px] text-[#880E4F] font-mono mt-0.5 opacity-90">• {d}</div>
                            ))}
                            <div className="text-[9px] bg-[#FDF2F8] border border-[#EBDCE5] text-[#780B46] px-1.5 py-0.5 rounded inline-block mt-1.5 font-mono uppercase">
                              {item.parsed.account}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right font-mono border-r border-[#880E4F]/20 align-top pt-3">{sb.rupees}</td>
                          <td className="px-1.5 py-2 text-center font-mono text-[10px] align-top pt-3.5 w-8 border-r border-[#880E4F]/20">{sb.cents}</td>
                          <td className="px-1 py-2 align-middle text-center w-8">
                            {role === 'BRANCH_MANAGER' && (
                              <button onClick={(e) => { e.stopPropagation(); handleEditClick(item.raw); }} className="text-xs bg-red-100 text-red-700 hover:bg-red-200 px-2 py-1 rounded shadow-sm border border-red-200">
                                {t(`සංස්කරණය (Edit)`)}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

            </div>

            {/* Vault Balance Card removed as per request */}
          </div>
        )}
      </div>

      {/* Edit Transaction Modal */}
      {editModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="coop-header-bar px-6 py-4 border-b border-[#EBDCE5] flex justify-between items-center">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <Edit3 size={18} className="text-[#880E4F]" />
                {t(`සංස්කරණය (Edit Transaction)`)}
              </h3>
              <button onClick={() => setEditModalOpen(false)} className="text-slate-400 hover:text-[#880E4F]">
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6 space-y-4">
              {editError && (
                <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm border border-red-100 font-medium">
                  {editError}
                </div>
              )}
              
              {editingTx && (
                <div className="bg-[#FDF2F8]/60 p-4 rounded-xl border border-[#EBDCE5] text-sm space-y-2 mb-2">
                  <div className="flex justify-between items-start gap-4">
                    <span className="text-slate-500 font-medium whitespace-nowrap">{t(`විස්තරය (Description):`)}</span>
                    <span className="font-bold text-slate-700 text-right text-xs leading-snug">{formatDescriptionBilingual(editingTx.description)}</span>
                  </div>
                  <div className="flex justify-between items-center gap-4">
                    <span className="text-slate-500 font-medium whitespace-nowrap">{t(`ගිණුම/යොමුව (Ref/Account):`)}</span>
                    <span className="font-bold text-slate-700 text-right font-mono">
                      {extractAccountRef(editingTx.referenceNumber, editingTx.description)}
                    </span>
                  </div>
                  {(editingTx.createdAt || editingTx.entryDate) && (
                    <div className="flex justify-between items-center gap-4">
                      <span className="text-slate-500 font-medium whitespace-nowrap">{t(`දිනය හා වේලාව (Date/Time):`)}</span>
                      <span className="font-bold text-slate-700 text-right font-mono text-xs">
                        {new Date(editingTx.createdAt || editingTx.entryDate).toLocaleString('en-GB')}
                      </span>
                    </div>
                  )}
                  {(() => {
                    const owner = getTransactionOwner(editingTx);
                    return owner ? (
                      <div className="flex justify-between items-center gap-4 bg-emerald-50/80 p-2 rounded-lg border border-emerald-200 mt-1">
                        <span className="text-emerald-800 font-bold whitespace-nowrap text-xs">{t(`සාමාජික (Member/Owner):`)}</span>
                        <span className="font-extrabold text-emerald-900 text-right text-xs">
                          {owner.memberNo ? `${owner.memberNo} - ` : ''}{owner.name}
                        </span>
                      </div>
                    ) : null;
                  })()}
                  <div className="flex justify-between items-center border-t border-[#EBDCE5] pt-2 mt-2">
                    <span className="text-slate-500 font-medium whitespace-nowrap">{t(`පවතින මුදල (Current Amount):`)}</span>
                    <span className="font-bold text-[#880E4F] font-mono text-base">Rs. {Number(editingTx.amount || 0).toLocaleString('en-US', {minimumFractionDigits: 2})}</span>
                  </div>
                </div>
              )}
              
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  {t(`නව මුදල (New Amount)`)}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <span className="text-slate-500 font-bold">Rs.</span>
                  </div>
                  <input
                    type="number"
                    value={editAmount}
                    onChange={e => setEditAmount(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border-2 border-slate-200 rounded-xl focus:border-[#880E4F] focus:ring-4 focus:ring-[#880E4F]/15 font-bold text-slate-800"
                    placeholder="0.00"
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  {t(`හේතුව (Reason for Edit)`)}
                </label>
                <textarea
                  value={editReason}
                  onChange={e => setEditReason(e.target.value)}
                  className="w-full p-3 border-2 border-slate-200 rounded-xl focus:border-[#880E4F] focus:ring-4 focus:ring-[#880E4F]/15 text-sm"
                  rows={3}
                  placeholder={t(`සංස්කරණය කිරීමට හේතුව ඇතුලත් කරන්න...`)}
                />
              </div>
            </div>
            
            <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <button 
                onClick={() => setEditModalOpen(false)}
                className="px-4 py-2 text-sm font-bold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50"
              >
                {t(`අවලංගු කරන්න (Cancel)`)}
              </button>
              <button 
                onClick={submitEdit}
                disabled={editLoading}
                className="px-6 py-2 text-sm font-bold text-white coop-gradient-primary rounded-xl disabled:opacity-50 flex items-center gap-2 shadow-sm"
              >
                {editLoading ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                {t(`සුරකින්න (Save Changes)`)}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Transaction Details Modal */}
      {selectedLedgerTx && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="coop-header-bar px-6 py-4 border-b border-[#EBDCE5] flex justify-between items-center">
              <h3 className="font-bold text-[#4A062B] flex items-center gap-2">
                <FileText size={18} className="text-[#880E4F]" />
                {t('ගනුදෙනු විස්තර (Transaction Details)')}
              </h3>
              <button onClick={() => setSelectedLedgerTx(null)} className="text-slate-400 hover:text-[#880E4F]">
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                  <p className="text-xs text-slate-500 font-bold mb-1">{t('දිනය/වේලාව (Date/Time)')}</p>
                  <p className="font-mono text-slate-800 font-semibold">{new Date(selectedLedgerTx.createdAt || selectedLedgerTx.entryDate).toLocaleString('en-GB')}</p>
                </div>
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                  <p className="text-xs text-slate-500 font-bold mb-1">{t('මුදල (Amount)')}</p>
                  <p className="font-mono text-slate-800 font-semibold text-lg">Rs. {Number(selectedLedgerTx.amount).toLocaleString(undefined, {minimumFractionDigits: 2})}</p>
                </div>
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 col-span-2">
                  <p className="text-xs text-slate-500 font-bold mb-1">{t('විස්තරය (Description)')}</p>
                  <p className="font-semibold text-slate-800">{parseLedgerDescription(selectedLedgerTx.description || '', selectedLedgerTx.creditAccount || selectedLedgerTx.debitAccount || '', membersMap).title}</p>
                </div>
                {(() => {
                  const codeMatch = selectedLedgerTx.description?.match(/\b(PW\d+|ACC-?[A-Za-z0-9-]+|LN-?[A-Za-z0-9-]+|FD-?[A-Za-z0-9-]+|RCPT-?[A-Za-z0-9-]+)\b/i);
                  const extractedAccountNo = codeMatch ? codeMatch[1].toUpperCase() : null;
                  if (extractedAccountNo) {
                    return (
                      <div className="bg-amber-50 p-3 rounded-lg border border-amber-100">
                        <p className="text-xs text-amber-600 font-bold mb-1">{t('ගිණුම්/ණය අංකය (Account/Loan No)')}</p>
                        <p className="font-mono text-amber-900 font-bold text-lg">{extractedAccountNo}</p>
                      </div>
                    );
                  }
                  return null;
                })()}
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                  <p className="text-xs text-slate-500 font-bold mb-1">{t('මෙහෙයුම්කරු (Operator)')}</p>
                  <p className="font-mono text-slate-800 font-semibold break-all">{userFullNameMap[selectedLedgerTx.createdBy || ''] || userFullNameMap[selectedLedgerTx.username || ''] || AuthService.getCurrentUser()?.fullName || AuthService.getCurrentUser()?.username || selectedLedgerTx.createdBy || selectedLedgerTx.username || '-'}</p>
                </div>

                {(() => {
                  let derivedBranchId = asyncResolvedBranchId || selectedLedgerTx.accountBranchId;
                  
                  // Fallback 1: Try referenceNumber or loanId in ticketsMap
                  if (!derivedBranchId) {
                    const ref = selectedLedgerTx.referenceNumber || selectedLedgerTx.loanId;
                    if (ref && ticketsMap[ref]?.branchId) {
                      derivedBranchId = ticketsMap[ref].branchId;
                    }
                  }
                  
                  // Fallback 2: Hyphen-insensitive lookup for LN1008360
                  if (!derivedBranchId && selectedLedgerTx.description) {
                    const codeMatch = selectedLedgerTx.description.match(/\b(PW\d+|ACC-?[A-Za-z0-9-]+|LN-?[A-Za-z0-9-]+|FD-?[A-Za-z0-9-]+|RCPT-?[A-Za-z0-9-]+)\b/i);
                    if (codeMatch) {
                      const code = codeMatch[1].replace(/-/g, '').toUpperCase();
                      const key = Object.keys(ticketsMap).find(k => k.replace(/-/g, '').toUpperCase() === code);
                      if (key && ticketsMap[key]?.branchId) {
                        derivedBranchId = ticketsMap[key].branchId;
                      }
                    }
                  }

                  // Fallback 3: Try memberId
                  if (!derivedBranchId && selectedLedgerTx.memberId) {
                     derivedBranchId = membersMap[String(selectedLedgerTx.memberId)]?.branchId;
                  }

                  const isCrossBranch = derivedBranchId && String(derivedBranchId) !== String(selectedLedgerTx.branchId);
                  const descLower = (selectedLedgerTx.description || '').toLowerCase();
                  const isDeposit = !(descLower.includes('withdrawal') || descLower.includes('disbursement') || descLower.includes('advance'));

                  if (isCrossBranch) {
                    return (
                      <div className="col-span-2 mt-2">
                        <style>{`
                          @keyframes slideRight { 0% { transform: translateX(-100%); opacity: 0; } 50% { opacity: 1; } 100% { transform: translateX(200%); opacity: 0; } }
                          @keyframes slideLeft { 0% { transform: translateX(200%); opacity: 0; } 50% { opacity: 1; } 100% { transform: translateX(-100%); opacity: 0; } }
                          .animate-transfer-right { animation: slideRight 1.5s ease-in-out infinite; }
                          .animate-transfer-left { animation: slideLeft 1.5s ease-in-out infinite; }
                        `}</style>
                        <div className="flex items-center justify-between coop-hero-banner p-4 rounded-xl border relative overflow-hidden">
                          <div className="z-10 bg-white p-3 rounded-lg shadow-sm border border-[#EBDCE5] flex-1 text-center relative flex flex-col items-center">
                            <Home size={18} className="text-[#880E4F] mb-1" />
                            <p className="text-xs text-[#880E4F] font-bold mb-1">{t('ගනුදෙනුව සිදුකළ ශාඛාව')} <br/><span className="text-[10px] text-slate-500">(Transaction Branch)</span></p>
                            <p className="font-semibold text-slate-800">{formatBranchName(selectedLedgerTx.branchId)}</p>
                          </div>
                          
                          <div className="z-10 px-4 flex flex-col items-center justify-center min-w-[140px]">
                             <div className="text-[#880E4F] font-bold text-xs mb-1.5 animate-pulse">
                                {isDeposit ? 'Transferred ➜' : '⬅ Transferred'}
                             </div>
                             <div className="relative w-full h-1.5 bg-[#FCE7F3] rounded-full overflow-hidden shadow-inner">
                                <div className={`absolute top-0 left-0 h-full coop-gradient-primary rounded-full w-1/3 shadow-md ${isDeposit ? 'animate-transfer-right' : 'animate-transfer-left'}`}></div>
                             </div>
                          </div>

                          <div className="z-10 bg-white p-3 rounded-lg shadow-sm border border-[#343194]/25 flex-1 text-center relative flex flex-col items-center">
                            <Home size={18} className="text-[#343194] mb-1" />
                            <p className="text-xs text-[#343194] font-bold mb-1">{t('ගිණුම පවතින ශාඛාව')} <br/><span className="text-[10px] text-slate-500">(Account Branch)</span></p>
                            <p className="font-semibold text-slate-800">{formatBranchName(derivedBranchId)}</p>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  // Default rendering for same branch or unresolved
                  const hasUnresolvedForeignBranch = !derivedBranchId && selectedLedgerTx.referenceNumber && /^[0-9a-fA-F]{8}-/.test(selectedLedgerTx.referenceNumber);

                  return (
                    <>
                      {selectedLedgerTx.branchId && !hasUnresolvedForeignBranch && (
                        <div className="bg-[#FDF2F8] p-3 rounded-lg border border-[#EBDCE5] col-span-2 text-center">
                          <p className="text-xs text-[#880E4F] font-bold mb-1">{t('ශාඛාව (Branch)')}</p>
                          <p className="font-semibold text-[#4A062B] text-lg">{formatBranchName(selectedLedgerTx.branchId)}</p>
                        </div>
                      )}
                      {hasUnresolvedForeignBranch && (
                        <>
                          {selectedLedgerTx.branchId && (
                            <div className="bg-[#FDF2F8] p-3 rounded-lg border border-[#EBDCE5]">
                              <p className="text-xs text-[#880E4F] font-bold mb-1">{t('ගනුදෙනුව සිදුකළ ශාඛාව (Transaction Branch)')}</p>
                              <p className="font-semibold text-[#4A062B]">{formatBranchName(selectedLedgerTx.branchId)}</p>
                            </div>
                          )}
                          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                            <p className="text-xs text-slate-500 font-bold mb-1">{t('ගිණුම පවතින ශාඛාව (Account Branch)')}</p>
                            <p className="font-semibold text-slate-500 italic text-xs">{t('වෙනත් ශාඛාවක ගිණුමක් විය හැක (May belong to another branch)')}</p>
                          </div>
                        </>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog */}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        variant={confirmDialog.variant}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog(d => ({ ...d, isOpen: false }))}
      />
    </div>
  );
}

export default function BranchDashboard({ overrideActiveTab, hideSidebar, overrideRole, readOnly, onBack }: { overrideActiveTab?: string, hideSidebar?: boolean, overrideRole?: string, readOnly?: boolean, onBack?: () => void } = {}) {
  const navigate   = useNavigate();
  const [confirmDialog, setConfirmDialog] = useState<{ isOpen: boolean; title: string; message: string; onConfirm: () => void; variant?: 'danger' | 'warning' | 'info' }>({ isOpen: false, title: '', message: '', onConfirm: () => {} });
  const user       = AuthService.getCurrentUser();
  const role       = overrideRole || user?.role?.replace('ROLE_', '') || 'TELLER';
  const navItems   = ROLE_NAV[role] || ROLE_NAV['TELLER'];
  const [internalTab, setTabState] = useState(() => localStorage.getItem('hmcs_active_tab') || 'overview');
  const tab = overrideActiveTab || (navItems.some(n => n.key === internalTab) ? internalTab : 'overview');
  
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' | 'warning' | 'info' }>({ open: false, message: '', severity: 'info' });
  const showMessage = (message: string, severity: 'success' | 'error' | 'warning' | 'info' = 'info') => setSnackbar({ open: true, message, severity });
  
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState(0);
  const [committeeApprovedCount, setCommitteeApprovedCount] = useState(0);
  const [pendingPawnCount, setPendingPawnCount] = useState(0);
  const [pendingEvaluationsCount, setPendingEvaluationsCount] = useState(0);
  const [pendingHandoversCount, setPendingHandoversCount] = useState(0);
  const [pendingAuditorCommentsCount, setPendingAuditorCommentsCount] = useState(0);

  useEffect(() => {
    const currentRole = user?.role?.replace('ROLE_', '');
    if (currentRole === 'BRANCH_MANAGER') {
      import('../services/loan.service').then(LoanService => {
        LoanService.getLoans().then(loans => {
          const myLoans = loans.filter((l: any) => Number(l.branchId) === Number(user?.branchId));
          
          const pending = myLoans.filter((l: any) => l.currentStage === 'STAGE_1_MANAGER_APPROVAL' && l.status === 'PENDING');
          setPendingApprovalsCount(pending.length);
          
          const committee = myLoans.filter((l: any) => l.currentStage === 'STAGE_3_APPROVED' && l.status === 'APPROVED' && LoanService.requiresLoanCommittee(l));
          setCommitteeApprovedCount(committee.length);
          
          if (pending.length > 0) {
            setNotifications(prev => {
              const loanNotifs = pending.map(l => ({
                type: 'LOAN_APPROVAL',
                isRead: false,
                title: `නව ණය අනුමැතියක් (Loan #${l.loanId})`,
                message: `${l.amount ? `රු. ${l.amount.toLocaleString()} ක` : 'නව'} ණයක් අනුමත කිරීම සඳහා පෝලිමට එක් වී ඇත.`,
                timestamp: new Date().toISOString()
              }));
              // filter out old loan notifs so we don't duplicate on re-renders
              const filtered = prev.filter(n => n.type !== 'LOAN_APPROVAL');
              return [...loanNotifs, ...filtered];
            });
          }
        }).catch(() => {});
      });
    }

    // For LOAN_COMMITTEE - fetch pending pawning tickets count and pending loan approvals
    if (currentRole === 'LOAN_COMMITTEE') {
      import('../services/loan.service').then(LoanService => {
        LoanService.getLoans().then(loans => {
          const pending = loans.filter((l: any) => l.currentStage === 'STAGE_2_LOAN_COMMITTEE_APPROVAL' && l.status === 'PENDING');
          setPendingApprovalsCount(pending.length);
        }).catch(() => {});
      });
      PawningService.getAllTickets().then((tickets: any[]) => {
        const pending = tickets.filter((t: any) => t.status === 'PENDING');
        setPendingPawnCount(pending.length);
        if (pending.length > 0) {
          setNotifications(prev => {
            const pawnNotifs = pending.map((t: any) => ({
              type: 'PAWN_APPROVAL',
              isRead: false,
              title: `නව උකස් අනුමැතිය අවශ්‍යයි (${t.ticketNumber})`,
              message: `ශාඛාව ${t.branchId} ගෙන් උකස් පත්‍රිකාවක් අනුමැතිය ලබා ගැනීමට ඉදිරිපත් වී ඇත.`,
              timestamp: new Date().toISOString()
            }));
            const filtered = prev.filter(n => n.type !== 'PAWN_APPROVAL');
            return [...pawnNotifs, ...filtered];
          });
        }
      }).catch(() => {});
    }

    // For FIELD_OFFICER - fetch pending loan evaluations count
    if (currentRole === 'FIELD_OFFICER' || currentRole?.includes('FIELD')) {
      import('../services/loan.service').then(LoanService => {
        LoanService.getLoans().then(loans => {
          const currentUserId = user?.userId || (user?.username === 'field_hkw' ? '5c64fca7-e8d7-454f-b882-467b904d5dbb' : null);
          const pending = loans.filter((l: any) => l.evaluatorId === currentUserId && l.evaluationStatus === 'ASSIGNED');
          setPendingEvaluationsCount(pending.length);
        }).catch(() => {});
      });
    }

    // For SENIOR_OFFICER - fetch pending field cash handovers count
    if (currentRole === 'SENIOR_OFFICER') {
      import('../services/loan.service').then(LoanService => {
        LoanService.getPendingFieldCollections(user?.branchId || 1).then((data: any[]) => {
          const pending = data.filter((item: any) => item.status === 'PENDING');
          setPendingHandoversCount(pending.length);
        }).catch(() => {});
      });
    }
  }, [user?.userId, user?.username, user?.role, user?.branchId]);

  useEffect(() => {
    let intervalId: any;
    const userRole = AuthService.getCurrentUser()?.role?.replace('ROLE_', '');
    if (['ORGANIZATION_ADMIN', 'BRANCH_MANAGER', 'AUDITOR', 'FED_ADMIN'].includes(userRole || '')) {
      const fetchAudits = () => {
        import('../services/audit.service').then(m => {
          m.default.getComments().then(comments => {
            setPendingAuditorCommentsCount(comments.filter((c: any) => c.status !== 'RESOLVED').length);
          }).catch(() => {});
        });
      };
      
      // Fetch immediately and set up polling
      fetchAudits();
      intervalId = setInterval(fetchAudits, 30000);
    }
    
    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    if (hideSidebar || !user?.branchId) return;
    AccountService.getBranchNotifications().then(async (notifs) => {
      // Fetch Pawning Tickets to check for nearing maturity
      try {
        const tickets = await PawningService.getTicketsByBranch(user.branchId);
        const pending = tickets.filter((t: any) => t.status === 'PENDING');
        setPendingPawnCount(pending.length);
        
        const nearingPawning = tickets.filter((t: any) => {
          if (t.status === 'REDEEMED' || t.status === 'OVERDUE') return false;
          const expiry = new Date(t.expiryDate);
          const diffDays = Math.ceil((expiry.getTime() - new Date().getTime()) / (1000 * 3600 * 24));
          return diffDays <= 30 && diffDays >= 0;
        });
        const pawningNotifs = nearingPawning.map((t: any) => ({
          type: 'PW_MATURITY',
          isRead: false,
          title: `උකස් පත්‍රිකාව කල්පිරීමට ආසන්නයි (${t.ticketNumber})`,
          message: `මෙම උකස් පත්‍රිකාව (${t.ticketNumber}) දින ${Math.ceil((new Date(t.expiryDate).getTime() - new Date().getTime()) / (1000 * 3600 * 24))} කින් කල් පිරේ.`
        }));
        setNotifications([...pawningNotifs, ...notifs]);
      } catch (e) {
        setNotifications(notifs);
      }
    }).catch(() => {});
  }, [user?.branchId, hideSidebar]);

  const setTab = (newTab: string) => {
    localStorage.setItem('hmcs_active_tab', newTab);
    setTabState(newTab);
  };

  const { t, language, setLanguage } = useLanguage();

  if (!user) { navigate('/login'); return null; }


  const roleConfig = ROLE_CONFIG[role]  || ROLE_CONFIG['TELLER'];
  const branchTheme = BRANCH_THEMES[user.branchId] || BRANCH_THEMES[1];
  
  const config = {
    ...roleConfig,
    bg: branchTheme.bg,
    gradient: branchTheme.gradient,
    color: branchTheme.color,
    logoBg: branchTheme.logoBg
  };



  const renderContent = () => {
    if (tab === 'rates') {
      return <div className="mt-4"><GlobalSettings currentTab='rates' readOnly={true} /></div>;
    }
    if (tab === 'audit_logs') {
      return <div className="p-8"><AuditLogsView /></div>;
    }
    if (tab === 'activity_logs') {
      const saActiveBranchStr = sessionStorage.getItem('sa_activeBranch');
      const saActiveBranch = saActiveBranchStr ? JSON.parse(saActiveBranchStr) : null;
      const activeBranchId = saActiveBranch ? saActiveBranch.branchId : user.branchId;
      return <div className="p-8 pb-32 animate-fade-in max-w-[1600px] mx-auto"><SystemSecurityLogsView branchId={activeBranchId} /></div>;
    }
    if (tab === 'auditor-comments') {
      return <div className="flex-1 min-h-0 flex flex-col"><AuditorCommentsView /></div>;
    }

    switch (role) {
      case 'BRANCH_MANAGER':
        if (['overview', 'approvals', 'loans', 'manager-approved', 'committee-approved', 'pawning_approvals'].includes(tab)) {
          return <BranchManagerView activeTab={tab} setTab={setTab} readOnly={readOnly} />;
        }
        return <CustomerServiceView activeTab={tab} onTabChange={setTab} readOnly={readOnly} confirmDialog={confirmDialog} setConfirmDialog={setConfirmDialog} />;
      case 'LOAN_COMMITTEE':       return <LoanCommitteeView activeTab={tab} />;
      case 'TELLER':               return <TellerView />;
      case 'VALUER':               return <ValuerView />;
      case 'FIELD_OFFICER':        return <FieldOfficerView activeTab={tab} setTab={setTab} />;
      case 'SENIOR_OFFICER':
        if (tab === 'overview') {
          return <BranchManagerView activeTab="overview" setTab={setTab} readOnly={readOnly} />;
        }
        return <CustomerServiceView activeTab={tab} onTabChange={setTab} readOnly={readOnly} confirmDialog={confirmDialog} setConfirmDialog={setConfirmDialog} />;
      case 'BANK_SERVICE_MANAGER': return <BankServiceManagerView />;
      default:                     return <BranchManagerView activeTab={tab} setTab={setTab} readOnly={readOnly} />;
    }
  };

  return (
    <div className={`flex ${hideSidebar ? 'flex-1 min-h-0 w-full' : 'min-h-screen bg-[#F8F7FA]'}`}>
      {/* Sidebar */}
      {!hideSidebar && (
        <aside className={`w-64 coop-gradient-sidebar flex flex-col fixed h-full z-10 border-r border-[#5A0734] shadow-xl`}>
        <div className="h-16 flex items-center px-4 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 bg-white rounded-full p-0.5 flex items-center justify-center shadow-sm overflow-hidden border border-white/25 shrink-0">
              <img src={logo} alt="Logo" className="w-full h-full object-cover rounded-full" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-white text-[14px] leading-tight truncate">{user.organizationName ? t(user.organizationName) : 'HMCS Bank'}</p>
              <p className="text-white/75 text-[10px] leading-tight truncate">{user.role === 'LOAN_COMMITTEE' ? t('Central Loan Committee') : (user.branchName ? t(user.branchName) : t(getBranchName(user.branchId)))}</p>
            </div>
          </div>
        </div>

        <div className="px-3 py-2.5 border-b border-white/10">
          <div className="bg-white/10 border border-white/15 rounded-xl px-2.5 py-2 flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-full bg-white text-[#880E4F] flex items-center justify-center font-bold text-xs shadow-sm shrink-0">
              {(user.fullName || user.username)?.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-white text-[13px] font-semibold leading-tight truncate">{user.fullName || user.username}</p>
              <p className="text-white/75 text-[10px] leading-tight truncate">{t(config.label)}</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-2 space-y-0.5 overflow-y-auto">
          {navItems.map((item, idx) => {
            if (item.isSection) {
              return (
                <div key={`sec-${idx}`} className={idx === 0 ? "mb-1.5 px-4" : "mt-4 mb-1.5 px-4"}>
                  <p className="text-[11px] font-bold uppercase tracking-widest text-white/55">{t(item.label)}</p>
                </div>
              );
            }
            if (item.subItems) {
              return (
                <div key={item.key} className="relative group">
                  <button className="flex items-center w-full px-4 py-2.5 mb-1.5 rounded-xl text-[15px] font-bold transition-all border text-left leading-tight bg-white/5 border-white/20 text-white/85 hover:bg-white/15 hover:border-white/40 hover:text-white">
                    <item.icon size={20} className="mr-3.5 shrink-0 text-white/85" />
                    <span className="flex-1">{t(item.label)}</span>
                    {item.key === 'loans-parent' && pendingApprovalsCount > 0 && (
                      <span className="bg-red-500 text-white text-[11px] font-black px-2 py-0.5 rounded-full animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.8)] mr-2">
                        {pendingApprovalsCount}
                      </span>
                    )}
                    <ChevronRight size={18} className="text-white/60 group-hover:rotate-90 transition-transform" />
                  </button>
                  <div className="hidden group-hover:block pl-8 space-y-0.5 mb-1">
                    {item.subItems.map((sub: any) => (
                      <button key={sub.key} onClick={() => setTab(sub.key)}
                        className={`flex items-center w-full px-4 py-2 mt-1 rounded-xl text-[14px] font-semibold transition-all border text-left leading-tight ${
                          tab === sub.key 
                            ? 'bg-white border-white text-[#780B46] shadow-[0_4px_12px_rgba(0,0,0,0.15)]' 
                            : 'bg-white/5 border-white/20 text-white/80 hover:text-white hover:bg-white/15'
                        }`}>
                        <div className="flex items-center flex-1">
                          {sub.icon && <sub.icon size={18} className={`mr-2.5 shrink-0 ${tab === sub.key ? 'text-[#880E4F]' : 'text-white/75'}`} />}
                          <span className="flex-1">{t(sub.label)}</span>
                        </div>
                        {sub.key === 'loans' && pendingApprovalsCount > 0 && (
                          <span className="bg-red-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.8)]">
                            {pendingApprovalsCount}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              );
            }
            return (
              <button key={item.key} onClick={() => setTab(item.key!)}
                className={`flex items-center justify-between w-full px-4 py-2.5 mb-1.5 rounded-xl text-[15px] font-bold transition-all border text-left ${
                  tab === item.key 
                    ? 'bg-white border-white text-[#780B46] shadow-[0_4px_12px_rgba(0,0,0,0.15)] scale-[1.02]' 
                    : 'bg-white/5 border-white/20 text-white/85 hover:bg-white/15 hover:border-white/40 hover:text-white'
                }`}>
                <div className="flex items-center flex-1">
                  <item.icon size={20} className={`mr-3.5 shrink-0 ${tab === item.key ? 'text-[#880E4F]' : 'text-white/80'}`} />
                  <span>{t(item.label)}</span>
                </div>
                {(item.key === 'loans' || item.key === 'approvals') && pendingApprovalsCount > 0 && (
                  <span className="bg-red-500 text-white text-[11px] font-black px-2 py-0.5 rounded-full animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.8)]">
                    {pendingApprovalsCount}
                  </span>
                )}
                {item.key === 'committee-approved' && committeeApprovedCount > 0 && (
                  <span className="bg-emerald-500 text-white text-[11px] font-black px-2 py-0.5 rounded-full shadow-sm ml-2">
                    {committeeApprovedCount}
                  </span>
                )}
                {item.key === 'pawning_approvals' && pendingPawnCount > 0 && (
                  <span className="bg-red-500 text-white text-[11px] font-black px-2 py-0.5 rounded-full animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.8)]">
                    {pendingPawnCount}
                  </span>
                )}
                {item.key === 'evaluations' && pendingEvaluationsCount > 0 && (
                  <span className="bg-red-500 text-white text-[11px] font-black px-2 py-0.5 rounded-full animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.8)]">
                    {pendingEvaluationsCount}
                  </span>
                )}
                {item.key === 'handovers' && pendingHandoversCount > 0 && (
                  <span className="bg-red-500 text-white text-[11px] font-black px-2 py-0.5 rounded-full animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.8)]">
                    {pendingHandoversCount}
                  </span>
                )}
                {item.key === 'auditor-comments' && pendingAuditorCommentsCount > 0 && (
                  <span className="bg-red-500 text-white text-[11px] font-black px-2 py-0.5 rounded-full animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.8)]">
                    {pendingAuditorCommentsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="px-3 py-2.5 border-t border-white/10">
          {onBack ? (
            <button onClick={onBack}
              className="flex items-center justify-center w-full px-3 py-2 text-[13px] font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl transition">
              <LogOut size={14} className="mr-2 rotate-180" /> {t('Back to Admin')}
            </button>
          ) : (
            <button onClick={() => { AuthService.logout(); navigate('/login'); }}
              className="flex items-center justify-center w-full px-3 py-2 text-[13px] font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl transition">
              <LogOut size={14} className="mr-2" /> {t('Sign Out')}
            </button>
          )}
        </div>
      </aside>
      )}

      {/* Main */}
      <main className={`flex-1 overflow-x-hidden bg-[#F8F7FA] relative flex flex-col min-h-0 ${!hideSidebar ? 'md:ml-64' : ''}`}>
        {/* Header — only shown in standalone branch view */}
        {!hideSidebar && (
          <header className="h-16 coop-header-bar border-b flex items-center justify-between px-8 sticky top-0 z-10 shadow-sm">
            <div>
              <h1 className="text-lg font-bold text-slate-800">
                {user.role === 'LOAN_COMMITTEE' 
                  ? `${user.organizationName ? t(user.organizationName) : 'HMCS Bank'} - ණය කමිටුව` 
                  : (user.branchName ? t(user.branchName) : t(getBranchName(user.branchId)))}
              </h1>
              <p className="text-xs text-slate-500">{t(config.label)} {t('Dashboard')}</p>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-xs font-semibold text-[#880E4F] bg-[#FDF2F8] border border-[#EBDCE5] px-3 py-1.5 rounded-full flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" /> {t('Branch Online')}
              </span>
              <div className="relative">
                <div className="relative cursor-pointer" onClick={() => setShowNotifications(!showNotifications)}>
                  <Bell size={18} className="text-slate-500 hover:text-[#880E4F] transition-colors" />
                  {notifications.filter(n => !n.isRead).length > 0 && (
                    <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>
                  )}
                </div>
                {showNotifications && (
                  <div className="absolute right-0 mt-2 w-80 bg-white border border-[#EBDCE5] shadow-lg rounded-xl z-50 py-2">
                    <div className="px-4 py-2 border-b border-slate-100 flex justify-between items-center">
                      <h4 className="font-semibold text-sm text-slate-800">Notifications</h4>
                      <span className="text-xs text-slate-400">{notifications.length}</span>
                    </div>
                    <div className="max-h-[300px] overflow-y-auto">
                      {notifications.length === 0 ? (
                        <div className="p-4 text-center text-sm text-slate-400">No new notifications</div>
                      ) : (
                        notifications.map((notif, idx) => (
                          <div key={idx} className={`p-4 border-b border-slate-50 hover:bg-[#FDF7FA] cursor-default ${notif.isRead ? 'opacity-70' : 'bg-[#FDF2F8]/50'}`}>
                            <div className="flex gap-3">
                              <div className="mt-0.5">
                                {notif.type === 'FD_MATURITY' ? <AlertTriangle size={16} className="text-amber-500" /> : 
                                 notif.type === 'PW_MATURITY' ? <Scale size={16} className="text-amber-600" /> : 
                                 <Bell size={16} className="text-[#880E4F]" />}
                              </div>
                              <div>
                                <h5 className="text-sm font-medium text-slate-800">{notif.title}</h5>
                                <p className="text-xs text-slate-500 mt-1">{notif.message}</p>
                                <span className="text-[10px] text-slate-400 mt-2 block">{new Date(notif.timestamp).toLocaleString()}</span>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            <div className="flex items-center bg-white/85 border border-[#EBDCE5] rounded-lg p-1 shadow-sm">
              <button onClick={() => setLanguage('en')} className={`px-2.5 py-1 text-xs font-bold rounded-md transition ${language === 'en' ? 'text-[#880E4F] bg-[#FCE7F3]/75 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>EN</button>
              <div className="w-px h-3.5 bg-slate-300 mx-0.5"></div>
              <button onClick={() => setLanguage('si')} className={`px-2.5 py-1 text-xs font-bold rounded-md transition ${language === 'si' ? 'text-[#880E4F] bg-[#FCE7F3]/75 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>{t(`සිංහල`)}</button>
              <div className="w-px h-3.5 bg-slate-300 mx-0.5"></div>
              <button onClick={() => setLanguage('ta')} className={`px-2.5 py-1 text-xs font-bold rounded-md transition ${language === 'ta' ? 'text-[#880E4F] bg-[#FCE7F3]/75 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>தமிழ்</button>
            </div>
            <button 
              onClick={() => {
                AuthService.logout();
                navigate('/login');
              }} 
              className="p-2 text-slate-500 hover:text-[#880E4F] rounded-lg hover:bg-[#FDF2F8] transition-colors flex items-center justify-center gap-1.5"
              title={t('Sign Out')}
            >
              <LogOut size={18} />
            </button>
            </div>
          </header>
        )}

        {/* Content */}
        <div className={`flex flex-col flex-1 min-h-0 ${hideSidebar ? 'px-6 pt-4 pb-4' : 'px-8 pt-8 pb-8'}`}>
          {/* Page title — hidden in System Admin embedded view */}
          {!hideSidebar && (
            <div className="mb-6 shrink-0">
              <h2 className="text-xl font-bold text-slate-800">
                {t(navItems.find(n => n.key === tab)?.label || 'Overview')}
              </h2>
              <p className="text-sm text-slate-500">{t('Welcome back')}, {user.fullName || user.username}. {t("Here's your work summary.")}</p>
            </div>
          )}
          <div className="flex-1 min-h-0 flex flex-col">{renderContent()}</div>
        </div>
      </main>
      <Snackbar open={snackbar.open} autoHideDuration={6000} onClose={() => setSnackbar({ ...snackbar, open: false })} anchorOrigin={{ vertical: 'top', horizontal: 'center' }}>
        <Alert onClose={() => setSnackbar({ ...snackbar, open: false })} severity={snackbar.severity} sx={{ width: '100%', fontSize: '1rem', fontWeight: 500, fontFamily: 'Noto Sans Sinhala, sans-serif' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>

      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        variant={confirmDialog.variant}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog(d => ({ ...d, isOpen: false }))}
      />
    </div>
  );
}


