import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api';
import type { SharedNotesResponse } from '../types';
import './SharedNotesPage.css';

export const SharedNotesPage = () => {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<SharedNotesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError('Invalid share link');
      setLoading(false);
      return;
    }
    loadSharedNotes();
  }, [token]);

  const loadSharedNotes = async () => {
    try {
      setLoading(true);
      const response = await api.getSharedNotes(token!);
      setData(response);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load shared notes';
      if (message.includes('404') || message.includes('expired') || message.includes('revoked')) {
        setError('This link is unavailable. It may have expired or been revoked.');
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="shared-notes-page">
        <div className="container">
          <div className="loading-state">Loading shared notes...</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="shared-notes-page">
        <div className="container">
          <div className="unavailable-state">
            <h1>Unavailable</h1>
            <p>{error}</p>
            <p className="subtitle">The shared link may have expired, been revoked, or is invalid.</p>
          </div>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="shared-notes-page">
        <div className="container">
          <div className="unavailable-state">
            <h1>Notes Not Found</h1>
            <p>Could not retrieve the shared notes.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="shared-notes-page">
      <div className="container">
        <div className="shared-header">
          <div>
            <h1>{data.meeting.title}</h1>
            <p className="meeting-date">
              {new Date(data.meeting.createdAt).toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
            </p>
          </div>
          <div className="shared-badge">
            <span>🔗 Shared Notes</span>
          </div>
        </div>

        <div className="shared-content">
          {data.notes.summary && (
            <section className="shared-section">
              <h2>Summary</h2>
              <div className="section-text">
                <p>{data.notes.summary}</p>
              </div>
            </section>
          )}

          {data.notes.decisions && (
            <section className="shared-section">
              <h2>Decisions</h2>
              <div className="section-text">
                <p>{data.notes.decisions}</p>
              </div>
            </section>
          )}

          {data.notes.actionItems && data.notes.actionItems.length > 0 && (
            <section className="shared-section">
              <h2>Action Items</h2>
              <div className="action-items-list">
                {data.notes.actionItems.map((item) => (
                  <div key={item.id} className="shared-action-item">
                    <div className="action-task">
                      <span className="task-text">{item.task}</span>
                    </div>
                    <div className="action-details">
                      {item.owner && (
                        <div className="detail">
                          <span className="label">Owner:</span>
                          <span className="value">{item.owner}</span>
                        </div>
                      )}
                      {item.dueDate && (
                        <div className="detail">
                          <span className="label">Due:</span>
                          <span className="value">
                            {new Date(item.dueDate).toLocaleDateString()}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <div className="shared-footer">
          <p className="footer-note">
            This is a shared, read-only view. Only summary, decisions, and action items are
            visible.
          </p>
        </div>
      </div>
    </div>
  );
};
