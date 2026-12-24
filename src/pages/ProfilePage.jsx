import { useState, useEffect } from 'react';
import { ShieldCheck, MailCheck, RefreshCw } from 'lucide-react';
import { DEPARTMENTS, ROLE_LABELS } from '../constants/helpdesk.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export function ProfilePage() {
  const { user, isDemoMode, resendVerification, refreshVerificationStatus, updateOwnProfile } = useAuth();
  const { showToast } = useToast();

  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [department, setDepartment] = useState(user?.department || 'Operations');
  const [jobTitle, setJobTitle] = useState(user?.jobTitle || '');
  const [availability, setAvailability] = useState(user?.availability || 'Available');
  const [saving, setSaving] = useState(false);
  const [checkingVerify, setCheckingVerify] = useState(false);

  useEffect(() => {
    setDisplayName(user?.displayName || '');
    setDepartment(user?.department || 'Operations');
    setJobTitle(user?.jobTitle || '');
    setAvailability(user?.availability || 'Available');
  }, [user?.displayName, user?.department, user?.jobTitle, user?.availability]);

  const handleSave = async (e) => {
    e.preventDefault();
    const cleanName = displayName.trim();
    if (!cleanName) {
      showToast('Display name cannot be empty.', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateOwnProfile({ displayName: cleanName, department, jobTitle: jobTitle.trim(), availability });
      showToast('Profile preferences updated.');
    } catch (err) {
      showToast(err, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-[28px] font-bold tracking-tight text-[#17233D] dark:text-white leading-tight">
          Profile
        </h1>
        <p className="text-sm text-[#64748B] dark:text-[#AAB7CE] mt-1">
          Manage your display name, department, and support availability.
        </p>
      </div>

      <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E1E7EF] dark:border-[#293953]">
          <div>
            <div className="text-base font-semibold text-[#17233D] dark:text-white">{user?.displayName}</div>
            <div className="text-xs text-[#64748B] dark:text-[#AAB7CE]">{user?.email}</div>
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EEEDFF] dark:bg-[#23265A] text-[#4D54D6] dark:text-[#C7CBFF] text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            {ROLE_LABELS[user?.role] || 'Employee'}
          </div>
        </div>

        {!isDemoMode && !user?.emailVerified && (
          <div className="rounded-lg bg-[#FFF3E1] dark:bg-[#3A280A] border border-[#F8DFB4] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#B45309] dark:text-[#FCD34D]">
            <span>Your email address is not yet verified.</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={checkingVerify}
                onClick={async () => {
                  setCheckingVerify(true);
                  try {
                    const verified = await refreshVerificationStatus();
                    showToast(verified ? 'Email verified.' : 'Still awaiting verification. Check your inbox.');
                  } catch (err) {
                    showToast(err, 'error');
                  } finally {
                    setCheckingVerify(false);
                  }
                }}
                className="inline-flex items-center gap-1 font-semibold underline disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checkingVerify ? 'animate-spin' : ''}`} />
                I&apos;ve verified
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await resendVerification();
                    showToast('Verification email sent.');
                  } catch (err) {
                    showToast(err, 'error');
                  }
                }}
                className="inline-flex items-center gap-1 font-semibold underline"
              >
                <MailCheck className="w-3.5 h-3.5" />
                Resend link
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium mb-1">Display name</label>
            <input
              id="prof-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-dept" className="block text-xs font-medium mb-1">Department</label>
              <select
                id="prof-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
              >
                {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="prof-title" className="block text-xs font-medium mb-1">Job title</label>
              <input
                id="prof-title"
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
              />
            </div>
          </div>
          {(user?.role === 'engineer' || user?.role === 'admin') && (
            <div>
              <label htmlFor="prof-avail" className="block text-xs font-medium mb-1">Support availability</label>
              <select
                id="prof-avail"
                value={availability}
                onChange={(e) => setAvailability(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
              >
                <option value="Available">Available</option>
                <option value="Busy">Busy</option>
                <option value="Away">Away</option>
                <option value="Offline">Offline</option>
              </select>
            </div>
          )}
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-[#4D54D6] hover:bg-[#4046BD] text-white text-sm font-medium disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save profile'}
          </button>
        </form>
      </div>
    </div>
  );
}
