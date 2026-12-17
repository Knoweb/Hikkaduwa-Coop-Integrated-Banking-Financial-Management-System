import React, { useState } from 'react';
import { X, Gem, AlertTriangle, CheckCircle, FileText, Banknote } from 'lucide-react';
import { printPawnTicket } from '../utils/print';
import { useLanguage } from '../context/LanguageContext';
import { getCurrentUser } from '../services/auth.service';

export default function PawnTicketViewModal({ ticket, onClose, onPay }: { ticket: any, onClose: () => void, onPay?: () => void }) {
  const { t } = useLanguage();
  if (!ticket) return null;

  const [activeTab, setActiveTab] = useState<'details' | 'payments'>('details');

  const isExpiringSoon = ticket.status === 'ACTIVE' && 
                         new Date(ticket.expiryDate).getTime() - new Date().getTime() <= 30 * 24 * 60 * 60 * 1000;

  const handlePrint = () => {
    printPawnTicket(ticket);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-yellow-800 to-yellow-600 text-white p-5 rounded-t-2xl flex justify-between items-start shrink-0">
          <div>
            <p className="text-xs text-yellow-200 font-medium uppercase tracking-wider mb-1">{t(`උකස් පත්‍රිකාව (Pawn Ticket)`)}</p>
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Gem size={20} /> ටිකට් අංකය: {ticket.ticketNumber}
            </h2>
          </div>
          <div className="flex flex-col items-end gap-2">
            <span className={`text-xs px-3 py-1 rounded-full font-semibold ${
              ticket.status === 'ACTIVE' ? 'bg-blue-100 text-blue-700' :
              ticket.status === 'REDEEMED' ? 'bg-green-100 text-green-700' :
              'bg-red-100 text-red-700'
            }`}>{ticket.status}</span>
            <button onClick={onClose} className="p-1 hover:bg-yellow-700 rounded-lg transition"><X size={18}/></button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-200 px-6 shrink-0 bg-slate-50/50">
          <button
            onClick={() => setActiveTab('details')}
            className={`py-3 px-4 font-bold text-sm border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'details'
                ? 'border-yellow-600 text-yellow-800'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Gem size={16} /> {t(`විස්තර (Details)`)}
          </button>
          <button
            onClick={() => setActiveTab('payments')}
            className={`py-3 px-4 font-bold text-sm border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'payments'
                ? 'border-yellow-600 text-yellow-800'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <FileText size={16} /> ගෙවීම් ඉතිහාසය (Payment History)
            {ticket.payments && ticket.payments.length > 0 && (
              <span className="bg-yellow-100 text-yellow-800 text-[10px] px-2 py-0.5 rounded-full font-bold">
                {ticket.payments.length}
              </span>
            )}
            {ticket.paymentHistory && !ticket.payments && ticket.paymentHistory.length > 0 && (
              <span className="bg-yellow-100 text-yellow-800 text-[10px] px-2 py-0.5 rounded-full font-bold">
                {ticket.paymentHistory.length}
              </span>
            )}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeTab === 'details' && (
            <>
              {isExpiringSoon && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex gap-3 text-amber-800">
                  <AlertTriangle className="shrink-0" />
                  <div>
                    <p className="font-bold text-sm">{t(`කල් ඉකුත් වීමට ආසන්නයි! (Expiring Soon!)`)}</p>
                    <p className="text-xs mt-1">{t(`මෙම උකස් පත්‍රිකාව දින 30ක් ඇතුළත කල් ඉකුත් වේ. කරුණාකර ගනුදෙනුකරු දැනුවත් කරන්න.`)}</p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-x-6 gap-y-4">
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex flex-col justify-center">
                  <p className="text-xs text-slate-500 font-medium mb-1">{t(`සාමාජිකයා (Member)`)}</p>
                  <h4 className="text-sm font-bold text-slate-800">
                    {ticket.memberDetails?.nameWithInitials || ticket.memberDetails?.fullNameSinhala || ticket.memberDetails?.fullName || ticket.memberName || 'Unknown Member'}
                  </h4>
                  <p className="text-xs font-semibold text-slate-500 mt-1">
                    CID: {ticket.memberDetails?.membershipNumber || ticket.memberDetails?.membership_number || ticket.memberId}
                  </p>
                </div>
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                  <p className="text-xs text-slate-500 font-medium mb-1">{t(`නිකුත් කළ දිනය / කල් ඉකුත් වන දිනය`)}</p>
                  <p className="text-sm font-semibold text-slate-800">{ticket.issueDate} / {ticket.expiryDate}</p>
                </div>

                <div className="col-span-2 bg-slate-50 p-4 rounded-xl border border-slate-100">
                  <p className="text-xs text-slate-500 font-medium mb-1">{t(`භාණ්ඩ විස්තරය (Article Description)`)}</p>
                  <p className="text-sm font-semibold text-slate-800">{ticket.articleDescription || ticket.itemsDescription || t('විස්තරයක් දක්වා නැත.')}</p>
                  <div className="grid grid-cols-3 gap-4 mt-3 pt-3 border-t border-slate-200">
                    <div>
                      <p className="text-xs text-slate-500">{t(`දළ බර`)}</p>
                      <p className="font-mono text-sm font-semibold">{ticket.grossWeightGrams}g</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">{t(`ශුද්ධ බර`)}</p>
                      <p className="font-mono text-sm font-semibold text-blue-700">{ticket.netWeightGrams}g</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">{t(`කැරට් අගය`)}</p>
                      <p className="font-mono text-sm font-semibold">{ticket.purityKarat || '22'}K</p>
                    </div>
                  </div>
                </div>

                <div className="col-span-2 border-2 border-yellow-100 rounded-xl p-5 bg-yellow-50/30">
                  <h3 className="text-sm font-bold text-yellow-800 border-b border-yellow-200 pb-2 mb-3">{t(`මුල්‍ය විස්තර සහ ගණනය කිරීම් (Financial Details)`)}</h3>
                  
                  <div className="flex justify-between items-center py-2">
                    <span className="text-sm text-slate-600">{t(`තක්සේරු වටිනාකම (Assessed Value)`)}</span>
                    <span className="text-sm font-semibold">Rs. {Number(ticket.assessedValue || 0).toLocaleString()}</span>
                  </div>
                  
                  <div className="flex justify-between items-center py-2">
                    <span className="text-sm text-slate-600">{t(`උකස් අත්තිකාරම (Advance Amount)`)}</span>
                    <span className="text-sm font-semibold text-slate-800">Rs. {Number(ticket.advanceAmount || 0).toLocaleString()}</span>
                  </div>

                  <div className="flex justify-between items-center py-2 bg-emerald-50/50 px-2 rounded-lg my-1 text-emerald-800">
                    <span className="text-sm font-semibold">{t(`ඉතිරි මූලික මුදල (Remaining Principal)`)}</span>
                    <span className="text-sm font-bold">Rs. {Number(ticket.remainingAdvance !== undefined ? ticket.remainingAdvance : ticket.advanceAmount || 0).toLocaleString()}</span>
                  </div>

                  <div className="flex justify-between items-center py-2">
                    <span className="text-sm text-slate-600">{t(`වාර්ෂික පොලිය (Interest Rate)`)}</span>
                    <span className="text-sm font-semibold">{ticket.interestRate || 12}% වා.පො.</span>
                  </div>

                  <div className="flex justify-between items-center py-2">
                    <span className="text-sm text-slate-600">{t(`ගත වූ දින ගණන (Days Elapsed)`)}</span>
                    <span className="text-sm font-semibold">{ticket.daysElapsed || 0} Days</span>
                  </div>

                  <div className="flex justify-between items-center py-2 border-t border-slate-200 mt-2">
                    <span className="text-sm font-medium text-slate-800">{t(`එකතු වූ පොලිය (Accrued Interest)`)}</span>
                    <span className="text-sm font-bold text-red-600">+ Rs. {Number(ticket.accruedInterest || 0).toLocaleString()}</span>
                  </div>

                  <div className="flex justify-between items-center py-3 border-t-2 border-slate-800 mt-2">
                    <span className="text-base font-bold text-slate-800">{t(`මුළු ගෙවිය යුතු මුදල (Total Due)`)}</span>
                    <span className="text-xl font-bold text-blue-700">Rs. {Number(ticket.totalDue || 0).toLocaleString()}</span>
                  </div>
                  <p className="text-[10px] text-slate-400 text-center mt-2 italic">
                    * ගණනය කිරීම: (ඉතිරි මූලික මුදල × දින ගණන × {ticket.interestRate || 12}) ÷ 36,500
                  </p>
                </div>
              </div>
            </>
          )}

          {activeTab === 'payments' && (
            <div className="space-y-4">
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex justify-between items-center text-emerald-800 text-sm">
                <span className="font-semibold">{t(`වත්මන් ඉතිරි මූලික මුදල (Remaining Principal)`)}</span>
                <span className="font-bold text-base">Rs. {Number(ticket.remainingAdvance !== undefined ? ticket.remainingAdvance : ticket.advanceAmount || 0).toLocaleString(undefined, {minimumFractionDigits: 2})}</span>
              </div>

              {onPay && ticket.status !== 'REDEEMED' && ticket.status !== 'CLOSED' && (
                <div className="flex justify-center my-3">
                  <button
                    onClick={onPay}
                    className="px-8 py-3 text-base font-extrabold text-white bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 hover:from-amber-700 hover:to-orange-700 rounded-2xl shadow-lg hover:shadow-xl transition-all transform hover:-translate-y-0.5 flex items-center gap-3 border border-amber-400/30"
                  >
                    <Banknote size={20} className="text-amber-100 animate-pulse" /> {t('වාරික ගෙවීම (Pay Installment)')}
                  </button>
                </div>
              )}

              <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                {(ticket.payments && ticket.payments.length > 0) || (ticket.paymentHistory && ticket.paymentHistory.length > 0) ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                          <th className="py-2">{t(`දිනය (Date)`)}</th>
                          <th className="py-2">{t(`ලදුපත් අංකය (Receipt No)`)}</th>
                          <th className="py-2 text-right">{t(`මූලික මුදල (Principal)`)}</th>
                          <th className="py-2 text-right">{t(`පොලිය (Interest)`)}</th>
                          <th className="py-2 text-right font-bold text-slate-700">{t(`මුළු ගෙවීම (Total Paid)`)}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(ticket.payments || ticket.paymentHistory || []).map((p: any, index: number) => (
                          <tr key={p.paymentId || p.receiptNumber || index}>
                            <td className="py-2 font-medium text-slate-600">
                              {p.paymentDate ? new Date(p.paymentDate).toLocaleDateString() : 'N/A'}
                            </td>
                            <td className="py-2 text-slate-600 font-mono">
                              {p.receiptNumber || 'N/A'}
                            </td>
                            <td className="py-2 text-right text-slate-600">
                              Rs. {Number(p.principalPortion || 0).toLocaleString(undefined, {minimumFractionDigits: 2})}
                            </td>
                            <td className="py-2 text-right text-red-600">
                              Rs. {Number(p.interestPortion || 0).toLocaleString(undefined, {minimumFractionDigits: 2})}
                            </td>
                            <td className="py-2 text-right font-bold text-emerald-600">
                              Rs. {Number(p.paymentAmount || 0).toLocaleString(undefined, {minimumFractionDigits: 2})}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-12 text-slate-400 font-medium text-sm">
                    {t(`මෙම උකස් පත්‍රිකාව සඳහා තවමත් කිසිදු වාරික ගෙවීමක් සිදු කර නොමැත.`)}<br/>
                    (No payment history found for this ticket)
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-3 rounded-b-2xl animate-fade-in shrink-0">
          <button onClick={onClose} className="px-5 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition">
            Close
          </button>
          <button onClick={handlePrint} className="px-5 py-2 text-sm font-semibold text-white coop-gradient-primary hover:opacity-95 rounded-xl transition flex items-center gap-2">
            <FileText size={16} /> Print Ticket
          </button>
        </div>
      </div>
    </div>
  );
}
