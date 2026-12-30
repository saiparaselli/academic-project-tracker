import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Upload, ExternalLink, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractErrorMessage, projectsAPI, submissionsAPI } from '../services/api';
import { EmptyState, LoadingState, Modal, StatusBadge, formatDateTime } from '../components/UI';

export default function SubmissionsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [submissions, setSubmissions] = useState([]);
  const [projects, setProjects] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [form, setForm] = useState({ project: '', submission_type: 'mid_report', title: '', description: '', external_link: '', file: null });
  const [reviewForm, setReviewForm] = useState({ status: 'approved', review_comment: '' });

  const loadData = async () => {
    setLoading(true);
    try {
      const params = statusFilter ? { status: statusFilter } : {};
      const [sRes, pRes] = await Promise.all([submissionsAPI.list(params), projectsAPI.list()]);
      setSubmissions(sRes.data || []);
      setProjects(pRes.data || []);
      if (!form.project && pRes.data?.length) {
        setForm((prev) => ({ ...prev, project: pRes.data[0].id }));
      }
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter]);

  const handleUpload = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      fd.append('project', form.project);
      fd.append('submission_type', form.submission_type);
      fd.append('title', form.title);
      fd.append('description', form.description);
      if (form.external_link) fd.append('external_link', form.external_link);
      if (form.file) fd.append('file', form.file);
      await submissionsAPI.create(fd);
      setUploadOpen(false);
      setForm({ project: projects[0]?.id || '', submission_type: 'mid_report', title: '', description: '', external_link: '', file: null });
      showToast('Report submitted for faculty review!');
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleReview = async (e) => {
    e.preventDefault();
    try {
      await submissionsAPI.review(reviewTarget.id, reviewForm);
      setReviewTarget(null);
      showToast('Review decision recorded!');
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Report Submissions &amp; Reviews</h1>
          <p>Submit project reports, SRS documents, presentations, and track guide approvals.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setUploadOpen(true)} disabled={!projects.length}>
          <Upload size={16} /> Submit Report
        </button>
      </div>

      <div className="filter-bar">
        <select className="form-control" style={{ maxWidth: 220 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Review Statuses</option>
          <option value="pending">Pending Review</option>
          <option value="approved">Approved</option>
          <option value="revision_requested">Revision Requested</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {loading ? (
        <LoadingState />
      ) : submissions.length === 0 ? (
        <div className="card"><EmptyState icon={FileText} title="No submissions yet" description="Upload your proposal, SRS, mid-term, or final report to begin guide review." /></div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Project / Student</th>
                  <th>Type</th>
                  <th>Submitted</th>
                  <th>Status</th>
                  <th>File / Link</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {submissions.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.title}</strong> <span className="badge badge-neutral">v{s.version}</span>
                      {s.review_comment && <div style={{ fontSize: '0.77rem', color: 'var(--text-muted)', marginTop: 3 }}>Guide note: {s.review_comment}</div>}
                    </td>
                    <td>
                      <Link to={`/projects/${s.project}`} style={{ fontWeight: 600 }}>{s.project_title}</Link>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{s.submitted_by_detail?.full_name}</div>
                    </td>
                    <td style={{ textTransform: 'capitalize' }}>{s.submission_type.replace('_', ' ')}</td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.8rem', color: 'var(--text-muted)' }}>{formatDateTime(s.created_at)}</td>
                    <td><StatusBadge status={s.status} /></td>
                    <td>
                      {s.file_url ? (
                        <a href={s.file_url} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">Download</a>
                      ) : s.external_link ? (
                        <a href={s.external_link} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">Link <ExternalLink size={12} /></a>
                      ) : '—'}
                    </td>
                    <td>
                      {(user?.role === 'faculty' || user?.role === 'admin') && (
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => {
                            setReviewTarget(s);
                            setReviewForm({ status: 'approved', review_comment: s.review_comment || '' });
                          }}
                        >
                          <CheckCircle2 size={14} /> Review
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={uploadOpen} onClose={() => setUploadOpen(false)} title="Submit Report / Document" footer={<><button className="btn btn-secondary" onClick={() => setUploadOpen(false)}>Cancel</button><button type="submit" form="subm-form" className="btn btn-primary">Upload</button></>}>
        <form id="subm-form" onSubmit={handleUpload}>
          <div className="form-group"><label className="form-label">Project *</label><select className="form-control" required value={form.project} onChange={(e) => setForm({ ...form, project: e.target.value })}>{projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div>
          <div className="form-group"><label className="form-label">Document Type</label><select className="form-control" value={form.submission_type} onChange={(e) => setForm({ ...form, submission_type: e.target.value })}><option value="proposal">Proposal</option><option value="srs">SRS Document</option><option value="mid_report">Mid-Term Report</option><option value="final_report">Final Report</option><option value="presentation">Presentation / PPT</option><option value="code">Source Code Archive</option><option value="other">Other</option></select></div>
          <div className="form-group"><label className="form-label">Title *</label><input className="form-control" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">Notes</label><textarea className="form-control" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">Upload File</label><input type="file" className="form-control" onChange={(e) => setForm({ ...form, file: e.target.files?.[0] || null })} /></div>
          <div className="form-group"><label className="form-label">External Link</label><input type="url" className="form-control" value={form.external_link} onChange={(e) => setForm({ ...form, external_link: e.target.value })} placeholder="https://drive.google.com/..." /></div>
        </form>
      </Modal>

      <Modal open={!!reviewTarget} onClose={() => setReviewTarget(null)} title={`Review Submission: ${reviewTarget?.title}`} footer={<><button className="btn btn-secondary" onClick={() => setReviewTarget(null)}>Cancel</button><button type="submit" form="rev-modal-form" className="btn btn-primary">Save Decision</button></>}>
        <form id="rev-modal-form" onSubmit={handleReview}>
          <div className="form-group"><label className="form-label">Decision</label><select className="form-control" value={reviewForm.status} onChange={(e) => setReviewForm({ ...reviewForm, status: e.target.value })}><option value="approved">Approve Submission</option><option value="revision_requested">Request Revision</option><option value="rejected">Reject Submission</option></select></div>
          <div className="form-group"><label className="form-label">Feedback Comment *</label><textarea className="form-control" required value={reviewForm.review_comment} onChange={(e) => setReviewForm({ ...reviewForm, review_comment: e.target.value })} placeholder="Provide actionable feedback for the student..." /></div>
        </form>
      </Modal>
    </div>
  );
}
