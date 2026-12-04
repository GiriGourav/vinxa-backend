import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './SecuritySettingsPage.css';

interface SecuritySettings {
  email?: string;
  twoFactorEnabled: boolean;
  passkeysEnrolled: boolean;
  enrolledPasskeys: Array<{ id: string; name: string; createdAt: string }>;
  recoveryCodesGenerated: boolean;
  lastPasswordChange: string;
}

export const SecuritySettingsPage = () => {
  const navigate = useNavigate();
  const [settings, setSettings] = useState<SecuritySettings>({
    twoFactorEnabled: false,
    passkeysEnrolled: false,
    enrolledPasskeys: [],
    recoveryCodesGenerated: false,
    lastPasswordChange: '',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showPasskeyForm, setShowPasskeyForm] = useState(false);
  const [passkey2FADialog, setPasskey2FADialog] = useState<'enable' | 'disable' | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      setLoading(true);
      // TODO: Fetch actual settings from backend
      const mockSettings: SecuritySettings = {
        email: 'user@example.com',
        twoFactorEnabled: false,
        passkeysEnrolled: false,
        enrolledPasskeys: [],
        recoveryCodesGenerated: false,
        lastPasswordChange: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      };
      setSettings(mockSettings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  };

  const handleEnable2FA = async () => {
    try {
      // TODO: Implement 2FA setup
      setSettings((prev) => ({ ...prev, twoFactorEnabled: true }));
      setPasskey2FADialog(null);
      // Generate recovery codes
      setRecoveryCodes(generateRecoveryCodes());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to enable 2FA');
    }
  };

  const handleDisable2FA = async () => {
    try {
      // TODO: Implement 2FA disable
      setSettings((prev) => ({ ...prev, twoFactorEnabled: false }));
      setPasskey2FADialog(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to disable 2FA');
    }
  };

  const handleAddPasskey = async () => {
    try {
      // TODO: Implement actual passkey enrollment
      const newPasskey = {
        id: `passkey-${Date.now()}`,
        name: `Security Key (${new Date().toLocaleDateString()})`,
        createdAt: new Date().toISOString(),
      };
      setSettings((prev) => ({
        ...prev,
        enrolledPasskeys: [...prev.enrolledPasskeys, newPasskey],
        passkeysEnrolled: true,
      }));
      setShowPasskeyForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add passkey');
    }
  };

  const handleRemovePasskey = (id: string) => {
    setSettings((prev) => ({
      ...prev,
      enrolledPasskeys: prev.enrolledPasskeys.filter((pk) => pk.id !== id),
      passkeysEnrolled: prev.enrolledPasskeys.length > 1,
    }));
  };

  const handleChangePassword = async () => {
    // TODO: Implement password change
    alert('Password change feature coming soon - redirecting to auth flow');
  };

  const generateRecoveryCodes = (): string[] => {
    const codes: string[] = [];
    for (let i = 0; i < 10; i++) {
      const code = Array.from({ length: 8 }, () =>
        Math.floor(Math.random() * 36).toString(36).toUpperCase()
      ).join('');
      codes.push(code);
    }
    return codes;
  };

  if (loading) {
    return (
      <div className="security-settings-page">
        <div className="container">
          <div className="loading-state">Loading security settings...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="security-settings-page">
      <div className="container">
        <div className="page-header">
          <h1>Security Settings</h1>
          <p className="subtitle">Manage your account security and authentication methods</p>
        </div>

        {error && (
          <div className="error-banner">
            <p>{error}</p>
            <button onClick={() => setError(null)}>Dismiss</button>
          </div>
        )}

        <div className="settings-grid">
          <section className="settings-section">
            <div className="section-header">
              <h2>Account Email</h2>
            </div>
            <div className="section-content">
              <p className="setting-value">{settings.email || 'No email set'}</p>
              <button className="btn btn-sm btn-secondary" disabled>
                Change Email (Coming Soon)
              </button>
            </div>
          </section>

          <section className="settings-section">
            <div className="section-header">
              <h2>Two-Factor Authentication (2FA)</h2>
              <span className={`status-badge ${settings.twoFactorEnabled ? 'enabled' : 'disabled'}`}>
                {settings.twoFactorEnabled ? '✓ Enabled' : '○ Disabled'}
              </span>
            </div>
            <div className="section-content">
              <p className="setting-description">
                {settings.twoFactorEnabled
                  ? 'Your account is protected with 2FA. Sign in requires a verification code.'
                  : 'Add an extra layer of security to your account with two-factor authentication.'}
              </p>
              {settings.twoFactorEnabled && !recoveryCodes ? (
                <button
                  className="btn btn-sm btn-danger"
                  onClick={() => setPasskey2FADialog('disable')}
                >
                  Disable 2FA
                </button>
              ) : (
                <button
                  className="btn btn-sm btn-primary"
                  onClick={() => setPasskey2FADialog('enable')}
                >
                  {settings.twoFactorEnabled ? 'Reconfigure' : 'Enable'} 2FA
                </button>
              )}
            </div>
          </section>

          <section className="settings-section">
            <div className="section-header">
              <h2>Passkeys</h2>
              <span className={`status-badge ${settings.passkeysEnrolled ? 'enabled' : 'disabled'}`}>
                {settings.enrolledPasskeys.length > 0
                  ? `${settings.enrolledPasskeys.length} Enrolled`
                  : 'None'}
              </span>
            </div>
            <div className="section-content">
              <p className="setting-description">
                Use biometric or platform authenticators for passwordless sign-in.
              </p>

              {settings.enrolledPasskeys.length > 0 && (
                <div className="passkeys-list">
                  {settings.enrolledPasskeys.map((passkey) => (
                    <div key={passkey.id} className="passkey-item">
                      <div className="passkey-info">
                        <p className="passkey-name">{passkey.name}</p>
                        <p className="passkey-date">
                          Added {new Date(passkey.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <button
                        className="btn btn-sm btn-danger"
                        onClick={() => handleRemovePasskey(passkey.id)}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {!showPasskeyForm ? (
                <button className="btn btn-sm btn-primary" onClick={() => setShowPasskeyForm(true)}>
                  Add Passkey
                </button>
              ) : (
                <div className="passkey-form">
                  <input
                    type="text"
                    placeholder="Passkey name (e.g., iPhone Face ID)"
                    className="form-input"
                  />
                  <div className="form-actions">
                    <button
                      className="btn btn-sm btn-secondary"
                      onClick={() => setShowPasskeyForm(false)}
                    >
                      Cancel
                    </button>
                    <button className="btn btn-sm btn-primary" onClick={handleAddPasskey}>
                      Add Passkey
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="settings-section">
            <div className="section-header">
              <h2>Recovery Codes</h2>
            </div>
            <div className="section-content">
              <p className="setting-description">
                {settings.recoveryCodesGenerated
                  ? 'Save these codes in a safe place. Each code can be used once if you lose access to your authentication methods.'
                  : 'Generate backup codes to regain access to your account if you lose your authentication devices.'}
              </p>

              {recoveryCodes && (
                <div className="recovery-codes-box">
                  <div className="codes-list">
                    {recoveryCodes.map((code, idx) => (
                      <code key={idx} className="recovery-code">
                        {code}
                      </code>
                    ))}
                  </div>
                  <div className="codes-actions">
                    <button
                      className="btn btn-sm"
                      onClick={() => {
                        const text = recoveryCodes.join('\n');
                        navigator.clipboard.writeText(text);
                        alert('Codes copied to clipboard');
                      }}
                    >
                      Copy
                    </button>
                    <button
                      className="btn btn-sm"
                      onClick={() => {
                        const text = recoveryCodes.join('\n');
                        const blob = new Blob([text], { type: 'text/plain' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = 'vinxa-recovery-codes.txt';
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        URL.revokeObjectURL(url);
                      }}
                    >
                      Download
                    </button>
                  </div>
                </div>
              )}

              {!settings.recoveryCodesGenerated && (
                <button
                  className="btn btn-sm btn-primary"
                  onClick={() => setRecoveryCodes(generateRecoveryCodes())}
                >
                  Generate Recovery Codes
                </button>
              )}
            </div>
          </section>

          <section className="settings-section">
            <div className="section-header">
              <h2>Password</h2>
            </div>
            <div className="section-content">
              <p className="setting-description">
                {settings.lastPasswordChange
                  ? `Last changed ${new Date(settings.lastPasswordChange).toLocaleDateString()}`
                  : 'No password set yet'}
              </p>
              <button className="btn btn-sm btn-primary" onClick={handleChangePassword}>
                Change Password
              </button>
            </div>
          </section>

          <section className="settings-section">
            <div className="section-header">
              <h2>Sessions</h2>
            </div>
            <div className="section-content">
              <p className="setting-description">
                Manage your active sessions across all devices. Sign out from devices you no longer
                use.
              </p>
              <button className="btn btn-sm btn-secondary" disabled>
                Manage Sessions (Coming Soon)
              </button>
            </div>
          </section>
        </div>

        <div className="settings-footer">
          <button className="btn btn-secondary" onClick={() => navigate('/meetings')}>
            Back to Meetings
          </button>
        </div>

        {passkey2FADialog && (
          <div className="modal-overlay" onClick={() => setPasskey2FADialog(null)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <h2>
                {passkey2FADialog === 'enable' ? 'Enable 2FA' : 'Disable 2FA'}
              </h2>
              <p>
                {passkey2FADialog === 'enable'
                  ? 'Two-factor authentication adds an extra layer of security to your account. You will need to verify with a code when signing in.'
                  : 'Are you sure you want to disable 2FA? Your account will be less secure.'}
              </p>
              <div className="modal-actions">
                <button
                  className="btn btn-secondary"
                  onClick={() => setPasskey2FADialog(null)}
                >
                  Cancel
                </button>
                <button
                  className={`btn ${passkey2FADialog === 'enable' ? 'btn-primary' : 'btn-danger'}`}
                  onClick={
                    passkey2FADialog === 'enable' ? handleEnable2FA : handleDisable2FA
                  }
                >
                  {passkey2FADialog === 'enable' ? 'Enable' : 'Disable'} 2FA
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
