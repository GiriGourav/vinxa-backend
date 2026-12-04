import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import './NewMeetingPage.css';

export const NewMeetingPage = () => {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    if (!title.trim()) {
      setError('Please enter a meeting title');
      return;
    }

    try {
      setLoading(true);
      const meeting = await api.createMeeting(title);
      navigate(`/meetings/${meeting.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create meeting');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="new-meeting-page">
      <div className="form-container">
        <div className="panel">
          <h1>Create New Meeting</h1>
          <p className="description">Give your meeting a title to get started.</p>

          {error && <div className="error-message">{error}</div>}

          <div className="form-group">
            <label htmlFor="title">Meeting Title</label>
            <input
              id="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleCreate()}
              placeholder="e.g. Q4 Planning Discussion"
              autoFocus
            />
          </div>

          <button
            className="btn btn-primary"
            onClick={handleCreate}
            disabled={loading}
          >
            {loading ? 'Creating...' : 'Create & Start Recording'}
          </button>

          <button
            className="btn btn-secondary"
            onClick={() => navigate('/meetings')}
            disabled={loading}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
