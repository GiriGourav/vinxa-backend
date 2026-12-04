import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../api';
import type { Meeting, MeetingNotes, ActionItem, TranscriptLine } from '../types';
import './ReviewPage.css';

export const ReviewPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [notes, setNotes] = useState<MeetingNotes | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingActionId, setEditingActionId] = useState<string | null>(null);
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [shareLink, setShareLink] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showSourceHighlight, setShowSourceHighlight] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    loadData();
  }, [id]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [meetingData, notesData] = await Promise.all([
        api.getMeeting(id!),
        api.getNotes(id!).catch(() => null),
      ]);
      setMeeting(meetingData);
      setNotes(notesData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load meeting');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateActionItem = async (action: ActionItem) => {
    if (!notes) return;
    try {
      const updated = await api.updateNotes(id!, {
        actionItems: (notes.actionItems || []).map((item) =>
          item.id === action.id ? action : item
        ),
      });
      setNotes(updated);
      setEditingActionId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update action item');
    }
  };

  const handleExportMarkdown = () => {
    if (!meeting || !notes) return;

    let markdown = `# ${meeting.title}\n\n`;
    markdown += `**Date:** ${new Date(meeting.createdAt).toLocaleDateString()}\n\n`;

    if (notes.summary) {
      markdown += `## Summary\n\n${notes.summary}\n\n`;
    }

    if (notes.decisions) {
      markdown += `## Decisions\n\n${notes.decisions}\n\n`;
    }

    if (notes.actionItems && notes.actionItems.length > 0) {
      markdown += `## Action Items\n\n`;
      notes.actionItems.forEach((item) => {
        markdown += `- [ ] ${item.task}`;
        if (item.owner) markdown += ` (Owner: ${item.owner})`;
        if (item.dueDate) markdown += ` - Due: ${new Date(item.dueDate).toLocaleDateString()}`;
        markdown += '\n';
      });
    }

    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${meeting.title.replace(/\s+/g, '-')}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleShare = async () => {
    try {
      const link = await api.createShareLink(id!, {
        selectedFields: ['summary', 'decisions', 'actionItems'],
        expiryDays: 7,
      });
      const url = `${window.location.origin}/shared/${link.token}`;
      setShareLink(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create share link');
    }
  };

  const handleDeleteMeeting = async () => {
    try {
      await api.deleteMeeting(id!);
      navigate('/meetings');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete meeting');
    }
  };

  const handleGenerateNotes = async () => {
    try {
      setLoading(true);
      const generated = await api.generateNotes(id!);
      setNotes(generated);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate notes');
    } finally {
      setLoading(false);
    }
  };

  const getSourceText = (sourceId?: string): TranscriptLine | null => {
    if (!sourceId || !meeting) return null;
    return meeting.transcriptLines?.find((line) => line.id === sourceId) || null;
  };

  if (loading) {
    return (
      <div className="review-page">
        <div className="container">
          <div className="loading-state">Loading meeting...</div>
        </div>
      </div>
    );
  }

  if (!meeting || !notes) {
    return (
      <div className="review-page">
        <div className="container">
          <div className="error-state">Meeting or notes not found</div>
        </div>
      </div>
    );
  }

  return (
    <div className="review-page">
      <div className="container">
        <div className="review-header">
          <div>
            <h1>{meeting.title}</h1>
            <p className="meeting-date">
              {new Date(meeting.createdAt).toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
          </div>
          <div className="header-actions">
            <button className="btn btn-primary" onClick={handleGenerateNotes}>
              Generate notes with OpenAI
            </button>
            <button className="btn btn-primary" onClick={handleExportMarkdown}>
              📄 Export Markdown
            </button>
            <button className="btn btn-secondary" onClick={() => setShowShareDialog(true)}>
              🔗 Share
            </button>
            <button className="btn btn-danger" onClick={() => setShowDeleteConfirm(true)}>
              🗑️ Delete
            </button>
          </div>
        </div>

        {error && (
          <div className="error-banner">
            <p>{error}</p>
            <button onClick={() => setError(null)}>Dismiss</button>
          </div>
        )}

        <div className="review-content">
          <section className="review-section">
            <h2>Summary</h2>
            <div className="section-content">
              <p className={!notes.summary ? 'empty' : ''}>
                {notes.summary || 'No summary generated yet'}
              </p>
            </div>
          </section>

          <section className="review-section">
            <h2>Decisions</h2>
            <div className="section-content">
              <p className={!notes.decisions ? 'empty' : ''}>
                {notes.decisions || 'No decisions recorded'}
              </p>
            </div>
          </section>

          <section className="review-section action-items-section">
            <h2>Action Items</h2>
            {!notes.actionItems || notes.actionItems.length === 0 ? (
              <p className="empty">No action items yet</p>
            ) : (
              <div className="action-items-list">
                {notes.actionItems.map((action) => (
                  <div
                    key={action.id}
                    className={`action-item ${editingActionId === action.id ? 'editing' : ''}`}
                  >
                    {editingActionId === action.id ? (
                      <ActionItemEditor
                        action={action}
                        onSave={(updated) => handleUpdateActionItem(updated)}
                        onCancel={() => setEditingActionId(null)}
                      />
                    ) : (
                      <>
                        <div className="action-task">
                          <span className="task-text">{action.task}</span>
                          <button
                            className="btn btn-sm btn-secondary"
                            onClick={() => setEditingActionId(action.id)}
                          >
                            Edit
                          </button>
                        </div>
                        <div className="action-details">
                          {action.owner && (
                            <div className="detail">
                              <span className="label">Owner:</span>
                              <span className="value">{action.owner}</span>
                            </div>
                          )}
                          {action.dueDate && (
                            <div className="detail">
                              <span className="label">Due:</span>
                              <span className="value">
                                {new Date(action.dueDate).toLocaleDateString()}
                              </span>
                            </div>
                          )}
                        </div>
                        {action.sourceId && (
                          <button
                            className="btn btn-sm btn-link"
                            onClick={() =>
                              setShowSourceHighlight(
                                showSourceHighlight === action.sourceId
                                  ? null
                                  : (action.sourceId ?? null)
                              )
                            }
                          >
                            Show source
                          </button>
                        )}
                        {showSourceHighlight === action.sourceId && (
                          <SourceHighlight line={getSourceText(action.sourceId)} />
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="review-section transcript-section">
            <h2>Transcript</h2>
            <p className="section-hint">
              Private - not shared. Transcript is used to generate insights.
            </p>
            {meeting.transcriptLines && meeting.transcriptLines.length > 0 ? (
              <div className="transcript-view">
                <div className="transcript-list">
                  {meeting.transcriptLines.map((line) => (
                    <div key={line.id} className="transcript-entry">
                      <span className="speaker">{line.speaker || 'Unknown'}:</span>
                      <span className="text">{line.text}</span>
                      <span className="timestamp">
                        {Math.floor(line.timestamp / 1000)}s
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="empty">No transcript available</p>
            )}
          </section>
        </div>

        {showShareDialog && (
          <div className="modal-overlay" onClick={() => setShowShareDialog(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <h2>Share Meeting Notes</h2>
              <p>
                Create a shareable link to this meeting's summary, decisions, and action items.
                The link will expire in 7 days.
              </p>

              {!shareLink ? (
                <button className="btn btn-primary" onClick={handleShare}>
                  Generate Share Link
                </button>
              ) : (
                <>
                  <div className="share-link-box">
                    <input type="text" readOnly value={shareLink} />
                    <button
                      className="btn btn-sm"
                      onClick={() => {
                        navigator.clipboard.writeText(shareLink);
                        alert('Link copied!');
                      }}
                    >
                      Copy
                    </button>
                  </div>
                  <p className="share-info">
                    Recipients can view the summary, decisions, and action items. Transcripts and
                    source IDs are not shared.
                  </p>
                </>
              )}

              <div className="modal-actions">
                <button className="btn btn-secondary" onClick={() => setShowShareDialog(false)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {showDeleteConfirm && (
          <div className="modal-overlay" onClick={() => setShowDeleteConfirm(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <h2>Delete Meeting?</h2>
              <p>
                This will permanently delete "{meeting.title}" and all associated data. This
                action cannot be undone.
              </p>
              <div className="modal-actions">
                <button className="btn btn-secondary" onClick={() => setShowDeleteConfirm(false)}>
                  Cancel
                </button>
                <button className="btn btn-danger" onClick={handleDeleteMeeting}>
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface ActionItemEditorProps {
  action: ActionItem;
  onSave: (action: ActionItem) => void;
  onCancel: () => void;
}

const ActionItemEditor = ({ action, onSave, onCancel }: ActionItemEditorProps) => {
  const [task, setTask] = useState(action.task);
  const [owner, setOwner] = useState(action.owner || '');
  const [dueDate, setDueDate] = useState(action.dueDate || '');

  return (
    <div className="action-edit-form">
      <div className="form-group">
        <label>Task</label>
        <input
          type="text"
          value={task}
          onChange={(e) => setTask(e.target.value)}
          placeholder="Action item description"
        />
      </div>
      <div className="form-group">
        <label>Owner</label>
        <input
          type="text"
          value={owner}
          onChange={(e) => setOwner(e.target.value)}
          placeholder="Person responsible"
        />
      </div>
      <div className="form-group">
        <label>Due Date</label>
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
        />
      </div>
      <div className="edit-actions">
        <button className="btn btn-sm btn-secondary" onClick={onCancel}>
          Cancel
        </button>
        <button
          className="btn btn-sm btn-primary"
          onClick={() => onSave({ ...action, task, owner, dueDate })}
        >
          Save
        </button>
      </div>
    </div>
  );
};

interface SourceHighlightProps {
  line: TranscriptLine | null;
}

const SourceHighlight = ({ line }: SourceHighlightProps) => {
  if (!line) return null;

  return (
    <div className="source-highlight">
      <p className="source-text">
        <span className="speaker">{line.speaker || 'Speaker'}:</span>
        {line.text}
      </p>
    </div>
  );
};
