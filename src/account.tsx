import { useEffect, useState, type FormEvent } from 'react';
import { request } from './media-editor';
import portrait from './professional-portrait.jpg';

type Access = { signedIn: boolean; configured: boolean; username: string };
type Mode = 'setup' | 'login' | 'key' | 'reset-password' | 'change-password';
const titles = {
  setup: 'Set up your login', login: 'Welcome back', key: 'Use your key file',
  'reset-password': 'Reset your password', 'change-password': 'Change password',
};
const actions = {
  setup: 'Set password & sign in', login: 'Sign in', key: 'Sign in with key',
  'reset-password': 'Reset password & sign in', 'change-password': 'Change password',
};
const message = (e: unknown) => e instanceof Error ? e.message : 'Please try again.';

function PasswordField({label, name, fresh = false}: {label: string; name: string; fresh?: boolean}) {
  const [visible, setVisible] = useState(false);
  return <div className="password-field">
    <label htmlFor={name}>{label}</label>
    <div>
      <input id={name} name={name} type={visible ? 'text' : 'password'} required
        autoComplete={fresh ? 'new-password' : 'current-password'} maxLength={256} minLength={fresh ? 15 : 1}/>
      <button type="button" aria-label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()}
        onClick={() => setVisible(!visible)}>{visible ? 'Hide' : 'Show'}</button>
    </div>
  </div>;
}

function Credentials({mode, done}: {mode: Mode; done: () => Promise<void>}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const needsFile = mode === 'setup' || mode === 'key' || mode === 'reset-password';
  const fresh = mode !== 'login' && mode !== 'key';
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    setBusy(true);
    setError('');
    try {
      const data: Record<string, unknown> = {};
      if (needsFile) {
        const file = values.get('file');
        if (!(file instanceof File) || file.size > 100 || !file.size)
          throw new Error('Choose Portfolio-Admin-Key.txt from your computer.');
        data.key = (await file.text()).trim();
      }
      if (fresh && values.get('password') !== values.get('confirm'))
        throw new Error('The two passwords do not match.');
      for (const name of ['username','password','currentPassword']) {
        if (values.has(name)) data[name] = values.get(name);
      }
      data.remember = values.has('remember');
      await request(mode === 'key' ? 'login' : mode, data);
      form.reset();
      await done();
    } catch (e) { setError(message(e)); }
    finally { setBusy(false); }
  }
  return <form className="credentials" onSubmit={submit}>
    {needsFile && <label className="key-field">Admin key file
      <small>Choose Portfolio-Admin-Key.txt</small>
      <input type="file" name="file" accept=".txt" required/>
    </label>}
    {(mode === 'setup' || mode === 'login') && <label>Username
      <input name="username" autoCapitalize="none" autoComplete="username" spellCheck={false}
        required minLength={3} maxLength={40} placeholder={mode === 'setup' ? 'e.g. forhad' : 'Your username'}/>
    </label>}
    {mode === 'change-password' && <PasswordField name="currentPassword" label="Current password"/>}
    {mode !== 'key' && <PasswordField name="password" label={fresh ? 'New password' : 'Password'} fresh={fresh}/>}
    {fresh && <>
      <small>Use at least 15 characters. Try a few unrelated words.</small>
      <PasswordField name="confirm" label="Confirm new password" fresh/>
    </>}
    {mode !== 'key' && mode !== 'change-password' && <label className="toggle row">
      <input type="checkbox" name="remember"/>Remember me for 30 days
    </label>}
    {error && <div role="alert" className="alert">{error}</div>}
    <button type="submit" className="primary" disabled={busy}>{busy ? 'Please wait…' : actions[mode]}</button>
  </form>;
}

export function AccountSettings({username, onSetup}: {username: string; onSetup: () => Promise<void>}) {
  const [changed, setChanged] = useState(false);
  return <div className="panel account-card">
    <h2>{username ? 'Change password' : 'Set up your login'}</h2>
    {username ? <p>Signed in as <strong>{username}</strong>. Changing your password signs out other devices.</p>
      : <p>Choose your original key file, then set a username and password.</p>}
    {changed && <p className="saved-password" role="status">Password saved. Keep your key file for recovery.</p>}
    <Credentials key={username} mode={username ? 'change-password' : 'setup'} done={async () => {
      if (!username) await onSetup();
      setChanged(true);
    }}/>
    <p>Keep your key file private. You will need it if you forget your password.</p>
  </div>;
}

export function Login({open}: {open: (username: string) => Promise<void>}) {
  const [mode, setMode] = useState<Mode>();
  const [problem, setProblem] = useState('');
  async function start() {
    const access = await request<Access>('access');
    if (access.signedIn) await open(access.username);
    else setMode(access.configured ? 'login' : 'setup');
  }
  useEffect(() => { void start().catch(e => setProblem(message(e))); }, []);
  if (problem) return <main className="notice"><p role="alert">{problem}</p>
    <button onClick={() => location.reload()}>Try again</button></main>;
  if (!mode) return <p className="notice">Opening the editor…</p>;
  return <main className="login-panel">
    <div className="login-brand row"><img src={portrait} alt="" width="44" height="44"/>
      <div><strong>Forhad Hassan</strong><small>Portfolio admin</small></div>
    </div>
    <h1>{titles[mode]}</h1>
    {mode === 'setup' && <p>Use your key file once. Next time, sign in with your username and password.</p>}
    {mode === 'reset-password' && <p>Use your original key file to set a new password. Your username stays the same. Other devices will be signed out.</p>}
    {mode === 'key' && <p>Open the editor for 30 minutes without setting a password.</p>}
    <Credentials key={mode} mode={mode} done={async () => {
      const access = await request<Access>('access');
      if (!access.signedIn) throw new Error('Allow cookies for this site and reload the page.');
      await open(access.username);
    }}/>
    <div className="login-links row spread">
      {mode === 'login' && <button className="link" onClick={() => setMode('reset-password')}>Forgot password?</button>}
      {mode === 'reset-password' && <button className="link" onClick={() => setMode('login')}>Back to sign in</button>}
      {mode === 'setup' && <button className="link" onClick={() => setMode('key')}>Use key only</button>}
      {mode === 'key' && <button className="link" onClick={() => setMode('setup')}>Set up password</button>}
      <a href="/">Back to portfolio</a>
    </div>
  </main>;
}
