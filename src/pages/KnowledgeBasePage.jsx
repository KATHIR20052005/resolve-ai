import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Plus, ThumbsUp, ThumbsDown, CheckCircle2, BookOpen, Edit3, Archive, RotateCcw, Library } from 'lucide-react';
import { KB_CATEGORIES } from '../constants/helpdesk.js';
import { Modal } from '../components/Modal.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { useAppData } from '../context/AppDataContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatTimestamp } from '../utils/workflow.js';

export function KnowledgeBasePage() {
  const { knowledgeBase, upsertArticle, voteArticle, seedSamples } = useAppData();
  const { user, isDemoMode } = useAuth();
  const { showToast } = useToast();
  const [params, setParams] = useSearchParams();
  const [seeding, setSeeding] = useState(false);

  const isStaff = user?.role === 'engineer' || user?.role === 'admin';
  const isAdmin = user?.role === 'admin';

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [statusTab, setStatusTab] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    articleId: '',
    title: '',
    category: KB_CATEGORIES[0],
    summary: '',
    content: '',
    keywords: '',
    status: 'draft',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return knowledgeBase.filter((a) => {
      if (category !== 'All' && a.category !== category) return false;
      if (isStaff && statusTab !== 'all' && a.status !== statusTab) return false;
      if (q) {
        const hay = `${a.title} ${a.summary} ${a.category} ${(a.keywords || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [knowledgeBase, search, category, statusTab, isStaff]);

  const activeId = params.get('article');
  const activeArticle =
    knowledgeBase.find((a) => a.articleId === activeId) || filtered[0] || null;

  const openEditor = (article = null) => {
    if (article) {
      setForm({
        articleId: article.articleId,
        title: article.title,
        category: article.category,
        summary: article.summary || '',
        content: article.content,
        keywords: (article.keywords || []).join(', '),
        status: article.status,
      });
    } else {
      setForm({
        articleId: '',
        title: '',
        category: KB_CATEGORIES[0],
        summary: '',
        content: '',
        keywords: '',
        status: isAdmin ? 'published' : 'draft',
      });
    }
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (form.title.trim().length < 3 || form.content.trim().length < 10) {
      showToast('Enter a valid title and article body.', 'error');
      return;
    }
    try {
      const id = await upsertArticle({
        ...form,
        keywords: form.keywords
          .split(',')
          .map((k) => k.trim().toLowerCase())
          .filter(Boolean),
      });
      setModalOpen(false);
      setParams({ article: id });
      showToast(form.articleId ? 'Article updated.' : 'Article saved.');
    } catch (err) {
      showToast(err?.message || 'Unable to save article.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[#17233D] dark:text-white leading-tight">
            Knowledge base
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#AAB7CE] mt-1">
            Search approved IT guides, troubleshooting steps, and workplace procedures.
          </p>
        </div>

        {isStaff && (
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {isAdmin && !isDemoMode && (
              <button
                type="button"
                disabled={seeding}
                onClick={async () => {
                  setSeeding(true);
                  try {
                    const added = await seedSamples();
                    showToast(added > 0 ? `Added ${added} starter guides.` : 'All starter guides are already loaded.', 'info');
                  } catch (err) {
                    showToast(err?.message || 'Unable to load starter guides.', 'error');
                  } finally {
                    setSeeding(false);
                  }
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-white dark:bg-[#131E36] hover:bg-[#F4F7FB] dark:hover:bg-[#1E2C47] text-sm font-medium text-[#17233D] dark:text-white whitespace-nowrap disabled:opacity-60"
              >
                <Library className="w-4 h-4" />
                {seeding ? 'Loading...' : 'Load starter guides'}
              </button>
            )}
            <button
              type="button"
              onClick={() => openEditor(null)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#4D54D6] hover:bg-[#4046BD] text-white text-sm font-medium whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              New article
            </button>
          </div>
        )}
      </div>

      {/* Search & Filters */}
      <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, category, or keyword..."
            aria-label="Search knowledge base"
            className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter by category"
          className="h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
        >
          <option value="All">All categories</option>
          {KB_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        {isStaff && (
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F4F7FB] dark:bg-[#0B1220] border border-[#E1E7EF] dark:border-[#293953]">
            {['all', 'published', 'draft', 'archived'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setStatusTab(t)}
                className={`px-3 py-1 rounded-md text-xs font-medium capitalize ${
                  statusTab === t
                    ? 'bg-white dark:bg-[#131E36] text-[#17233D] dark:text-white shadow-xs'
                    : 'text-[#64748B] dark:text-[#AAB7CE]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Article List + Reader */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl overflow-hidden divide-y divide-[#E1E7EF] dark:divide-[#293953]">
          {filtered.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No articles found"
              description="Try another search query or ask Resolve Assistant for help."
            />
          ) : (
            filtered.map((article) => {
              const selected = activeArticle?.articleId === article.articleId;
              return (
                <button
                  key={article.articleId}
                  type="button"
                  onClick={() => setParams({ article: article.articleId })}
                  className={`w-full text-left p-4 transition-colors ${
                    selected
                      ? 'bg-[#EEEDFF]/60 dark:bg-[#23265A]/50'
                      : 'hover:bg-[#F4F7FB] dark:hover:bg-[#1E2C47]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
                    <span className="text-[#087F83] dark:text-[#5EEAD4] font-medium">{article.category}</span>
                    {article.status === 'draft' && (
                      <span className="px-2 py-0.5 rounded bg-[#FFF3E1] text-[#B45309] dark:bg-[#3A280A] dark:text-[#FCD34D] font-medium">
                        Draft
                      </span>
                    )}
                    {article.status === 'archived' && (
                      <span className="px-2 py-0.5 rounded bg-[#E1E7EF] text-[#475569] dark:bg-[#293953] dark:text-[#CBD5E1] font-medium">
                        Archived
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-semibold text-[#17233D] dark:text-white leading-snug">
                    {article.title}
                  </div>
                  {article.summary && (
                    <p className="text-xs text-[#64748B] dark:text-[#AAB7CE] mt-1 line-clamp-2">
                      {article.summary}
                    </p>
                  )}
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-6">
          {!activeArticle ? (
            <EmptyState icon={BookOpen} title="Select an article" description="Choose a guide from the list to read its steps." />
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#AAB7CE] mb-1">
                    <span className="text-[#087F83] dark:text-[#5EEAD4] font-medium">{activeArticle.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>Updated {formatTimestamp(activeArticle.updatedAtMs)}</span>
                    {activeArticle.status === 'draft' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#B45309] font-medium">Pending admin approval</span>
                      </>
                    )}
                    {activeArticle.status === 'archived' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#64748B] font-medium">Archived</span>
                      </>
                    )}
                  </div>
                  <h2 className="text-xl font-bold text-[#17233D] dark:text-white">
                    {activeArticle.title}
                  </h2>
                </div>
                {isStaff && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditor(activeArticle)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E1E7EF] dark:border-[#293953] text-xs font-medium hover:bg-[#F4F7FB] dark:hover:bg-[#1E2C47]"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    {isAdmin && activeArticle.status !== 'published' && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await upsertArticle({ ...activeArticle, status: 'published' });
                            showToast('Article approved and published.');
                          } catch (err) {
                            showToast(err, 'error');
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#087F83] text-white text-xs font-medium hover:bg-[#06676A]"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approve & publish
                      </button>
                    )}
                    {isAdmin && activeArticle.status !== 'archived' && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await upsertArticle({ ...activeArticle, status: 'archived' });
                            showToast('Article archived.');
                          } catch (err) {
                            showToast(err, 'error');
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E1E7EF] dark:border-[#293953] text-xs font-medium text-[#64748B] hover:text-[#17233D] dark:hover:text-white hover:bg-[#F4F7FB] dark:hover:bg-[#1E2C47]"
                      >
                        <Archive className="w-3.5 h-3.5" />
                        Archive
                      </button>
                    )}
                    {isAdmin && activeArticle.status === 'archived' && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await upsertArticle({ ...activeArticle, status: 'draft' });
                            showToast('Article restored to drafts.');
                          } catch (err) {
                            showToast(err, 'error');
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E1E7EF] dark:border-[#293953] text-xs font-medium hover:bg-[#F4F7FB] dark:hover:bg-[#1E2C47]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Restore
                      </button>
                    )}
                  </div>
                )}
              </div>

              {activeArticle.summary && (
                <p className="text-sm text-[#64748B] dark:text-[#AAB7CE] leading-relaxed">
                  {activeArticle.summary}
                </p>
              )}

              <div className="p-4 rounded-xl bg-[#F4F7FB] dark:bg-[#0B1220] border border-[#E1E7EF] dark:border-[#293953] text-sm leading-relaxed whitespace-pre-wrap text-[#17233D] dark:text-[#E2E8F0]">
                {activeArticle.content}
              </div>

              {activeArticle.status === 'published' && (
                <div className="pt-4 border-t border-[#E1E7EF] dark:border-[#293953] flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-[#64748B] dark:text-[#AAB7CE]">
                    Was this article helpful?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await voteArticle(activeArticle.articleId, true);
                          showToast('Thanks for your feedback.');
                        } catch (err) {
                          showToast(err, 'error');
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E1E7EF] dark:border-[#293953] text-xs font-medium hover:bg-[#E4F5F2] hover:text-[#087F83] tabular-nums"
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      Yes ({activeArticle.helpfulCount || 0})
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await voteArticle(activeArticle.articleId, false);
                          showToast('Thanks, we will improve this guide.');
                        } catch (err) {
                          showToast(err, 'error');
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E1E7EF] dark:border-[#293953] text-xs font-medium hover:bg-[#FEE9E7] hover:text-[#B42318] tabular-nums"
                    >
                      <ThumbsDown className="w-3.5 h-3.5" />
                      No ({activeArticle.notHelpfulCount || 0})
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Create/Edit Article Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.articleId ? 'Edit article' : 'New knowledge base article'}
        subtitle={isAdmin ? 'Admins can save drafts or publish immediately.' : 'New articles are saved as drafts for admin approval.'}
        size="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="kb-title" className="block text-xs font-medium mb-1">Title *</label>
            <input
              id="kb-title"
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="kb-cat" className="block text-xs font-medium mb-1">Category</label>
              <select
                id="kb-cat"
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
              >
                {KB_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            {isAdmin && (
              <div>
                <label htmlFor="kb-status" className="block text-xs font-medium mb-1">Status</label>
                <select
                  id="kb-status"
                  value={form.status}
                  onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                  className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            )}
          </div>
          <div>
            <label htmlFor="kb-summary" className="block text-xs font-medium mb-1">Short summary</label>
            <input
              id="kb-summary"
              type="text"
              value={form.summary}
              onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
              className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
            />
          </div>
          <div>
            <label htmlFor="kb-content" className="block text-xs font-medium mb-1">Article steps *</label>
            <textarea
              id="kb-content"
              rows={6}
              required
              value={form.content}
              onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
            />
          </div>
          <div>
            <label htmlFor="kb-keywords" className="block text-xs font-medium mb-1">Keywords (comma-separated)</label>
            <input
              id="kb-keywords"
              type="text"
              value={form.keywords}
              onChange={(e) => setForm((f) => ({ ...f, keywords: e.target.value }))}
              placeholder="vpn, timeout, macos"
              className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border border-[#E1E7EF] dark:border-[#293953] text-sm">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#4D54D6] text-white text-sm font-medium">
              Save article
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
