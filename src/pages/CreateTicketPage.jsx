import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Cpu, Paperclip, AlertCircle, CheckCircle2, X } from 'lucide-react';
import {
  TICKET_CATEGORIES,
  PRIORITIES,
  IMPACTS,
  URGENCIES,
  DEPARTMENTS,
  DEVICE_TYPES,
  OPERATING_SYSTEMS,
  CONTACT_PREFERENCES,
} from '../constants/helpdesk.js';
import { validateTicketInput, validateAttachmentFile } from '../utils/validation.js';
import { suggestPriorityByImpactUrgency } from '../utils/workflow.js';
import { classifyTicketWithAi } from '../services/aiService.js';
import { uploadTicketAttachment } from '../services/helpdeskService.js';
import { useAppData } from '../context/AppDataContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getUserFriendlyError } from '../utils/errors.js';

export function CreateTicketPage() {
  const { createTicket } = useAppData();
  const { user, orgId, isDemoMode } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    subject: '',
    description: '',
    category: 'Network and Wi-Fi',
    department: user?.department || 'Operations',
    impact: 'Medium',
    urgency: 'Medium',
    priority: 'Medium',
    deviceType: 'Laptop',
    operatingSystem: 'Windows 11',
    contactPreference: 'In-app ticket thread',
  });
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [aiError, setAiError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [uploadStatus, setUploadStatus] = useState({ fileName: '', percent: 0 });
  const aiAbortRef = useRef(null);

  useEffect(() => {
    return () => {
      aiAbortRef.current?.abort();
    };
  }, []);

  const updateField = (field, value) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'impact' || field === 'urgency') {
        next.priority = suggestPriorityByImpactUrgency(next.impact, next.urgency);
      }
      return next;
    });
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const handleCancelAnalyze = () => {
    aiAbortRef.current?.abort();
    aiAbortRef.current = null;
    setAnalyzing(false);
    setAiError('AI triage canceled. You can adjust fields and submit manually.');
  };

  const handleAnalyze = async () => {
    if (analyzing) return;
    setAiError('');
    if (form.subject.trim().length < 3 || form.description.trim().length < 5) {
      setAiError('Enter a subject and short description before running AI analysis.');
      return;
    }
    aiAbortRef.current?.abort();
    const controller = new AbortController();
    aiAbortRef.current = controller;
    setAnalyzing(true);
    try {
      const result = await classifyTicketWithAi(
        {
          subject: form.subject,
          description: form.description,
          impact: form.impact,
          urgency: form.urgency,
        },
        { signal: controller.signal }
      );
      setAiAnalysis(result);
      setForm((prev) => ({
        ...prev,
        category: result.suggestedCategory || prev.category,
        impact: result.suggestedImpact && IMPACTS.includes(result.suggestedImpact) ? result.suggestedImpact : prev.impact,
        urgency: result.suggestedUrgency && URGENCIES.includes(result.suggestedUrgency) ? result.suggestedUrgency : prev.urgency,
        priority: result.suggestedPriority || prev.priority,
      }));
      showToast('Resolve AI triage applied. Review before submitting.', 'info');
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setAiError(getUserFriendlyError(err, 'AI analysis is currently unavailable. You can still submit manually.'));
    } finally {
      if (aiAbortRef.current === controller) {
        aiAbortRef.current = null;
      }
      setAnalyzing(false);
    }
  };

  const handleFileChange = (e) => {
    const selected = Array.from(e.target.files || []);
    const accepted = [];
    for (const file of selected) {
      const check = validateAttachmentFile(file);
      if (!check.valid) {
        showToast(`${file.name}: ${check.error}`, 'error');
      } else {
        accepted.push(file);
      }
    }
    setFiles((prev) => [...prev, ...accepted].slice(0, 5));
    e.target.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const check = validateTicketInput(form);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    setSubmitting(true);
    setUploadStatus({ fileName: '', percent: 0 });
    try {
      const ticketId = await createTicket({ form: check.sanitized, aiAnalysis });
      if (!isDemoMode && files.length > 0) {
        for (const file of files) {
          setUploadStatus({ fileName: file.name, percent: 0 });
          await uploadTicketAttachment({
            orgId,
            ticketId,
            user,
            file,
            onProgress: (percent) => setUploadStatus({ fileName: file.name, percent }),
          }).catch((err) => {
            showToast(`Attachment ${file.name} failed: ${getUserFriendlyError(err, 'Upload failed.')}`, 'error');
          });
        }
      }
      showToast(`Ticket ${ticketId} created successfully.`);
      navigate(`/tickets/${ticketId}`);
    } catch (err) {
      showToast(err?.message || 'Unable to create ticket.', 'error');
    } finally {
      setSubmitting(false);
      setUploadStatus({ fileName: '', percent: 0 });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Go back"
          className="p-2 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-white dark:bg-[#131E36] text-[#64748B] hover:text-[#17233D] dark:hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[#17233D] dark:text-white leading-tight">
            Create IT support ticket
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#AAB7CE] mt-0.5">
            Describe your technical issue and optionally let Resolve AI suggest category and priority.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-8 bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-6 space-y-5"
        >
          <div>
            <label htmlFor="ticket-subject" className="block text-xs font-medium text-[#17233D] dark:text-[#E2E8F0] mb-1.5">
              Ticket subject *
            </label>
            <input
              id="ticket-subject"
              type="text"
              maxLength={200}
              value={form.subject}
              onChange={(e) => updateField('subject', e.target.value)}
              placeholder="e.g., Cannot connect to company VPN from home"
              className="w-full h-10 px-3.5 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm text-[#17233D] dark:text-white"
            />
            {errors.subject && <p className="text-xs text-[#B42318] mt-1">{errors.subject}</p>}
          </div>

          <div>
            <label htmlFor="ticket-description" className="block text-xs font-medium text-[#17233D] dark:text-[#E2E8F0] mb-1.5">
              Detailed description *
            </label>
            <textarea
              id="ticket-description"
              rows={5}
              maxLength={5000}
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Share what happened, any error messages, when it started, and what you already tried. Never include passwords or OTP codes."
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm text-[#17233D] dark:text-white"
            />
            {errors.description && <p className="text-xs text-[#B42318] mt-1">{errors.description}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ticket-category" className="block text-xs font-medium text-[#17233D] dark:text-[#E2E8F0] mb-1.5">
                Issue category
              </label>
              <select
                id="ticket-category"
                value={form.category}
                onChange={(e) => updateField('category', e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm text-[#17233D] dark:text-white"
              >
                {TICKET_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="ticket-department" className="block text-xs font-medium text-[#17233D] dark:text-[#E2E8F0] mb-1.5">
                Department
              </label>
              <select
                id="ticket-department"
                value={form.department}
                onChange={(e) => updateField('department', e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm text-[#17233D] dark:text-white"
              >
                {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="ticket-impact" className="block text-xs font-medium text-[#17233D] dark:text-[#E2E8F0] mb-1.5">
                Impact level
              </label>
              <select
                id="ticket-impact"
                value={form.impact}
                onChange={(e) => updateField('impact', e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm text-[#17233D] dark:text-white"
              >
                {IMPACTS.map((i) => <option key={i} value={i}>{i}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="ticket-urgency" className="block text-xs font-medium text-[#17233D] dark:text-[#E2E8F0] mb-1.5">
                Urgency level
              </label>
              <select
                id="ticket-urgency"
                value={form.urgency}
                onChange={(e) => updateField('urgency', e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm text-[#17233D] dark:text-white"
              >
                {URGENCIES.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="ticket-priority" className="block text-xs font-medium text-[#17233D] dark:text-[#E2E8F0] mb-1.5">
                Priority
              </label>
              <select
                id="ticket-priority"
                value={form.priority}
                onChange={(e) => updateField('priority', e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm text-[#17233D] dark:text-white"
              >
                {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="ticket-device" className="block text-xs font-medium text-[#17233D] dark:text-[#E2E8F0] mb-1.5">
                Device type
              </label>
              <select
                id="ticket-device"
                value={form.deviceType}
                onChange={(e) => updateField('deviceType', e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm text-[#17233D] dark:text-white"
              >
                {DEVICE_TYPES.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="ticket-os" className="block text-xs font-medium text-[#17233D] dark:text-[#E2E8F0] mb-1.5">
                Operating system
              </label>
              <select
                id="ticket-os"
                value={form.operatingSystem}
                onChange={(e) => updateField('operatingSystem', e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm text-[#17233D] dark:text-white"
              >
                {OPERATING_SYSTEMS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="ticket-contact" className="block text-xs font-medium text-[#17233D] dark:text-[#E2E8F0] mb-1.5">
                Contact preference
              </label>
              <select
                id="ticket-contact"
                value={form.contactPreference}
                onChange={(e) => updateField('contactPreference', e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm text-[#17233D] dark:text-white"
              >
                {CONTACT_PREFERENCES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>

          {/* Optional Attachments */}
          <div>
            <label htmlFor="ticket-files" className="block text-xs font-medium text-[#17233D] dark:text-[#E2E8F0] mb-1.5">
              Attachments (optional · PNG, JPG, WEBP, PDF, TXT · max 10 MB)
            </label>
            <div className="flex items-center gap-3">
              <label
                htmlFor="ticket-files"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-dashed border-[#CBD5E1] dark:border-[#3A4C6E] bg-[#F4F7FB] dark:bg-[#0B1220] text-xs font-medium text-[#17233D] dark:text-[#E2E8F0] cursor-pointer hover:border-[#4D54D6]"
              >
                <Paperclip className="w-3.5 h-3.5" />
                Choose files
              </label>
              <input
                id="ticket-files"
                type="file"
                multiple
                accept=".png,.jpg,.jpeg,.webp,.pdf,.txt"
                onChange={handleFileChange}
                className="hidden"
              />
              {isDemoMode && files.length > 0 && (
                <span className="text-[11px] text-[#B45309]">Demo mode validates files locally without uploading to Storage.</span>
              )}
            </div>
            {files.length > 0 && (
              <div className="mt-2 space-y-1.5">
                {files.map((f, idx) => (
                  <div key={idx} className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#F4F7FB] dark:bg-[#0B1220] text-xs">
                    <span className="truncate">{f.name} · {(f.size / 1024).toFixed(0)} KB</span>
                    <button
                      type="button"
                      onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Remove ${f.name}`}
                      className="text-[#64748B] hover:text-[#B42318]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {uploadStatus.fileName && (
              <div className="mt-2.5 space-y-1">
                <div className="flex items-center justify-between text-[11px] text-[#64748B] dark:text-[#AAB7CE]">
                  <span className="truncate">Uploading {uploadStatus.fileName}...</span>
                  <span className="tabular-nums font-medium">{uploadStatus.percent}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#E1E7EF] dark:bg-[#293953] overflow-hidden">
                  <div
                    className="h-full bg-[#4D54D6] transition-all duration-150"
                    style={{ width: `${uploadStatus.percent}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-[#E1E7EF] dark:border-[#293953] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="px-4 py-2.5 rounded-lg border border-[#E1E7EF] dark:border-[#293953] text-sm font-medium text-[#17233D] dark:text-white hover:bg-[#F4F7FB] dark:hover:bg-[#1E2C47]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-lg bg-[#4D54D6] hover:bg-[#4046BD] text-white text-sm font-medium transition-colors disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit ticket'}
            </button>
          </div>
        </form>

        {/* Right: Resolve AI Classification Preview */}
        <div className="lg:col-span-4 bg-[#E4F5F2] dark:bg-[#0B2D2E] border border-[#BDE5DE] dark:border-[#145355] rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#087F83] text-white flex items-center justify-center shrink-0">
              <Cpu className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#17233D] dark:text-white">
                Resolve AI triage
              </h2>
              <p className="text-[11px] text-[#087F83] dark:text-[#5EEAD4]">
                Powered by Gemini API
              </p>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-[#17233D]/85 dark:text-[#D5F2ED]">
            Run AI triage to classify your issue, suggest a priority based on impact and urgency, and generate safe initial troubleshooting steps before submission.
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAnalyze}
              disabled={analyzing}
              className="flex-1 h-10 inline-flex items-center justify-center gap-2 rounded-lg bg-[#087F83] hover:bg-[#06676A] text-white text-sm font-medium transition-colors disabled:opacity-60"
            >
              <Cpu className="w-4 h-4" />
              {analyzing ? 'Analyzing issue...' : 'Analyze with Resolve AI'}
            </button>
            {analyzing && (
              <button
                type="button"
                onClick={handleCancelAnalyze}
                className="h-10 px-3 rounded-lg border border-[#BDE5DE] dark:border-[#1B6668] bg-white/80 dark:bg-[#103B3D] text-xs font-medium text-[#B42318] dark:text-[#FCA5A5] hover:bg-white"
              >
                Cancel
              </button>
            )}
          </div>

          {aiError && (
            <div className="rounded-lg bg-[#FEE9E7] dark:bg-[#3D1816] border border-[#F8C8C4] dark:border-[#7F1D1D] px-3 py-2.5 text-xs text-[#B42318] dark:text-[#FCA5A5] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{aiError}</span>
            </div>
          )}

          {aiAnalysis && (
            <div className="space-y-3 pt-2 border-t border-[#BDE5DE] dark:border-[#1B6668] text-xs">
              <div className="flex items-center gap-1.5 text-[#087F83] dark:text-[#5EEAD4] font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                Suggestions applied to form
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-white/75 dark:bg-[#103B3D] rounded-lg p-2.5">
                  <div className="text-[#64748B] dark:text-[#9FDAD1] text-[11px]">Category</div>
                  <div className="font-semibold text-[#17233D] dark:text-white mt-0.5">{aiAnalysis.suggestedCategory}</div>
                </div>
                <div className="bg-white/75 dark:bg-[#103B3D] rounded-lg p-2.5">
                  <div className="text-[#64748B] dark:text-[#9FDAD1] text-[11px]">Priority</div>
                  <div className="font-semibold text-[#17233D] dark:text-white mt-0.5">{aiAnalysis.suggestedPriority}</div>
                </div>
              </div>
              {aiAnalysis.recommendedTeam && (
                <div className="bg-white/75 dark:bg-[#103B3D] rounded-lg p-2.5">
                  <div className="text-[#64748B] dark:text-[#9FDAD1] text-[11px]">Recommended team</div>
                  <div className="font-semibold text-[#17233D] dark:text-white mt-0.5">{aiAnalysis.recommendedTeam}</div>
                </div>
              )}
              {aiAnalysis.troubleshootingSteps?.length > 0 && (
                <div>
                  <div className="font-semibold text-[#087F83] dark:text-[#5EEAD4] mb-1">
                    Try these steps first:
                  </div>
                  <ol className="list-decimal pl-4 space-y-1 text-[#17233D] dark:text-[#E6F7F4]">
                    {aiAnalysis.troubleshootingSteps.map((s, i) => <li key={i}>{s}</li>)}
                  </ol>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
