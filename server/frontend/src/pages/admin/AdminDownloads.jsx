/**
 * Admin → Downloads: what customers can download from their account and the purchase email.
 *   Windows / macOS / Linux — switch on/off; upload the installer, or give a link (e.g. a GitHub release).
 *   Mobile — switch DocGen Mobile on/off (customers get the /mobile installation page).
 *   Free trial — a separate, public installer per platform (or a link) for the /free-download page. Only these files
 *   are public; the installers above stay for customers with a license.
 *   Microsoft Store package — the .msix for Partner Center (the Store signs it); admins only, never offered to customers.
 * Windows also takes a signed .msix; each .msix shows the identity and version read from the package.
 */

import { useEffect, useState } from 'react';
import { adminApi, dateTime, proxyMessage, session } from '../../api.js';
import { Check, Empty, ErrorText, Input, Pagination, Spinner, useDialog, useLoad, useToast } from '../../components/ui.jsx';

const size = (bytes) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
const MSIX = ['.msix', '.msixbundle'];

/** "MSIX · 12345Reyven.DocGenDesktop · 3.9.0.0 · signed" under an uploaded .msix. */
function MsixLine({ msix, store = false }) {
  if (!msix) return null;
  if (msix.error) return <span className="small tone-bad-text">{msix.error}</span>;
  return (
    <span className="small muted msix-line" data-testid="msix-line">
      MSIX · {msix.identityName} · version {msix.version}
      {msix.architecture ? ` · ${msix.architecture}` : ''} · {msix.signed ? 'signed' : store ? 'unsigned (the Store signs it)' : 'unsigned'}
    </span>
  );
}

/** The Store package, fetched with the admin session and saved by the browser. */
const downloadStorePackage = (fileName) => saveAdminFile('/api/admin/downloads/microsoft-store/file', fileName);

/** A file only admins may get: fetched with the admin session and saved by the browser. */
async function saveAdminFile(path, fileName) {
  const res = await fetch(path, { headers: { Authorization: `Bearer ${session.get('admin')}` } });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error?.message || proxyMessage(res.status));
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement('a'), { href: url, download: fileName });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export default function AdminDownloads() {
  const toast = useToast();
  const dialog = useDialog();
  const { data, loading, error, reload } = useLoad(() => adminApi.get('/downloads'), []);
  const [busy, setBusy] = useState('');
  const [settings, setSettings] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [uploadError, setUploadError] = useState(null);
  useEffect(() => {
    if (data) setSettings(structuredClone(data.settings));
  }, [data]);
  if (loading || !settings) return error ? <ErrorText error={error} /> : <Spinner />;

  const change = (platform, patch) => {
    setSettings({ ...settings, [platform]: { ...settings[platform], ...patch } });
    setDirty(true);
  };
  const save = async () => {
    setSaveError(null);
    try {
      const r = await adminApi.put('/downloads/settings', settings);
      setSettings(r.settings);
      setDirty(false);
      toast('Downloads updated. Customers see the change at once.');
    } catch (e) {
      setSaveError(e);
    }
  };
  const upload = async (platform, file, trial = false) => {
    if (!file) return;
    const store = platform === 'microsoft-store';
    const allowed = store ? MSIX : data?.platforms?.find((p) => p.id === platform)?.extensions || [];
    const ext = (file.name.match(/\.[^.]+$/) || [''])[0].toLowerCase();
    setUploadError(null);
    if (allowed.length && !allowed.includes(ext)) return setUploadError({ message: `This installer must be ${allowed.join(', ')} — "${file.name}" is not.` });
    if (file.size > 600 * 1024 * 1024) return setUploadError({ message: `${file.name} is larger than 600 MB. Paste a download link (e.g. a GitHub release) instead.` });
    const form = new FormData();
    form.append('file', file);
    setBusy(trial ? `trial-${platform}` : platform);
    try {
      const r = await adminApi.post(trial ? `/downloads/free-trial/${platform}` : `/downloads/${platform}`, form);
      if (store) {
        toast(
          r.storePackage?.msix?.test
            ? `${file.name} uploaded — but it is a TEST package: the Store will refuse it. Set the MSIX_* variables in GitHub and build again.`
            : `${file.name} uploaded. Download it here when you submit to the Microsoft Store.`,
          r.storePackage?.msix?.test ? 'bad' : undefined,
        );
      } else toast(trial ? `${file.name} uploaded. Anyone can download it now on the Free Download page.` : `${file.name} uploaded. Paying customers can download it now.`);
      reload();
    } catch (e) {
      setUploadError({ message: `Upload of ${file.name} failed: ${e.message}` });
    } finally {
      setBusy('');
    }
    return undefined;
  };
  const remove = async (p, installer, trial = false) => {
    const ok = await dialog.confirm({
      title: trial ? `Remove the ${p.label} free trial?` : `Remove the ${p.label} installer?`,
      message: trial ? `${installer.fileName} will no longer be offered on the Free Download page.` : `${installer.fileName} will no longer be offered to customers.`,
      confirmLabel: 'Remove',
      danger: true,
    });
    if (!ok) return;
    await adminApi.del(trial ? `/downloads/free-trial/${p.id}` : `/downloads/${p.id}`);
    toast(trial ? 'Free trial removed' : 'Installer removed');
    reload();
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Downloads</h1>
          <p className="muted">
            What customers with a license can download — in their account (Downloads), after payment and in the purchase email.
          </p>
        </div>
        <button className="btn btn-primary" onClick={save} disabled={!dirty} data-testid="save-downloads">
          Save changes
        </button>
      </div>
      <ErrorText error={saveError} />
      <div data-testid="upload-error">
        <ErrorText error={uploadError} />
      </div>
      <div className="download-admin-list">
        {data.platforms.map((p) => {
          const installer = data.installers.find((i) => i.platform === p.id);
          const s = settings[p.id];
          const offered = s.enabled && (installer || s.url);
          return (
            <section key={p.id} className="card download-admin" data-testid={`admin-download-${p.id}`}>
              <div className="download-admin-head">
                <h3>{p.label}</h3>
                <Check checked={s.enabled} onChange={(v) => change(p.id, { enabled: v })} label="Offer to customers" />
                <span className={`badge ${offered ? 'tone-good' : 'tone-muted'}`}>{offered ? 'Available' : s.enabled ? 'Nothing to download yet' : 'Hidden'}</span>
              </div>
              <div className="installer-row">
                <strong>Installer file</strong>
                <span className={installer ? '' : 'muted'}>
                  {installer ? (
                    <>
                      {installer.fileName}{' '}
                      <span className="muted small">
                        · {size(installer.size)} · uploaded {dateTime(installer.uploadedAt)}
                      </span>
                    </>
                  ) : (
                    `No file (${p.extensions.join(', ')})`
                  )}
                  <MsixLine msix={installer?.msix} />
                </span>
                <span className="row">
                  <label className={`btn btn-sm ${installer ? '' : 'btn-primary'}`}>
                    {busy === p.id ? 'Uploading…' : installer ? 'Replace' : 'Upload'}
                    <input
                      type="file"
                      hidden
                      accept={p.extensions.join(',')}
                      disabled={!!busy}
                      onChange={(e) => {
                        upload(p.id, e.target.files[0]);
                        e.target.value = '';
                      }}
                      data-testid={`upload-${p.id}`}
                    />
                  </label>
                  {installer && (
                    <button type="button" className="btn btn-sm" onClick={() => remove(p, installer)}>
                      Remove
                    </button>
                  )}
                </span>
              </div>
              <div className="installer-row">
                <strong>Or a link</strong>
                <Input
                  value={s.url}
                  onChange={(v) => change(p.id, { url: v })}
                  placeholder="https://… (used when no file is uploaded)"
                  data-testid={`link-${p.id}`}
                />
                <span />
              </div>
            </section>
          );
        })}
        <section className="card download-admin" data-testid="admin-download-trial">
          <div className="download-admin-head">
            <h3>Free trial (public, shown on /free-download)</h3>
            <span className={`badge ${(data.trialInstallers || []).length || data.platforms.some((p) => settings[p.id].trialUrl) ? 'tone-good' : 'tone-muted'}`}>
              {(data.trialInstallers || []).length || data.platforms.some((p) => settings[p.id].trialUrl) ? 'On the website' : 'Coming soon on the website'}
            </span>
          </div>
          <p className="muted small" style={{ margin: 0 }}>
            The 15-day trial build of the desktop software. Anyone can download these files from the{' '}
            <a href="/free-download" target="_blank" rel="noreferrer">
              Free Download page
            </a>{' '}
            without signing in — upload only the trial version here, never the licensed installers above. Without a file or link the page says
            “coming soon”.
          </p>
          {data.platforms.map((p) => {
            const trial = (data.trialInstallers || []).find((i) => i.platform === p.id);
            return (
              <div key={p.id} className="trial-admin-platform" data-testid={`admin-trial-${p.id}`}>
                <div className="installer-row">
                  <strong>{p.label} trial</strong>
                  <span className={trial ? '' : 'muted'}>
                    {trial ? (
                      <>
                        {trial.fileName}{' '}
                        <span className="muted small">
                          · {size(trial.size)} · uploaded {dateTime(trial.uploadedAt)}
                        </span>
                      </>
                    ) : (
                      `No file (${p.extensions.join(', ')})`
                    )}
                    <MsixLine msix={trial?.msix} />
                  </span>
                  <span className="row">
                    <label className="btn btn-sm">
                      {busy === `trial-${p.id}` ? 'Uploading…' : trial ? 'Replace' : 'Upload trial'}
                      <input
                        type="file"
                        hidden
                        accept={p.extensions.join(',')}
                        disabled={!!busy}
                        onChange={(e) => {
                          upload(p.id, e.target.files[0], true);
                          e.target.value = '';
                        }}
                        data-testid={`upload-trial-${p.id}`}
                      />
                    </label>
                    {trial && (
                      <button type="button" className="btn btn-sm" onClick={() => remove(p, trial, true)} data-testid={`remove-trial-${p.id}`}>
                        Remove
                      </button>
                    )}
                  </span>
                </div>
                <div className="installer-row">
                  <strong>Or a trial link</strong>
                  <Input
                    value={settings[p.id].trialUrl || ''}
                    onChange={(v) => change(p.id, { trialUrl: v })}
                    placeholder="https://… (used when no trial file is uploaded)"
                    data-testid={`trial-link-${p.id}`}
                  />
                  <span />
                </div>
              </div>
            );
          })}
        </section>
        <DownloadLeads />
        <StorePackage
          pkg={data.storePackage}
          busy={busy}
          onUpload={(file) => upload('microsoft-store', file)}
          onRemove={async () => {
            const ok = await dialog.confirm({
              title: 'Remove the Microsoft Store package?',
              message: `${data.storePackage.fileName} is removed from the server. The app in the Microsoft Store is not changed.`,
              confirmLabel: 'Remove',
              danger: true,
            });
            if (!ok) return;
            await adminApi.del('/downloads/microsoft-store');
            toast('Microsoft Store package removed');
            reload();
          }}
          onError={setUploadError}
        />
        <section className="card download-admin" data-testid="admin-download-mobile">
          <div className="download-admin-head">
            <h3>Mobile (DocGen Mobile)</h3>
            <Check checked={settings.mobile.enabled} onChange={(v) => change('mobile', { enabled: v })} label="Offer to customers" />
            <span className={`badge ${settings.mobile.enabled ? 'tone-good' : 'tone-muted'}`}>{settings.mobile.enabled ? 'Available' : 'Hidden'}</span>
          </div>
          <p className="muted small" style={{ margin: 0 }}>
            The installable web app for Android and iPhone, for customers with a license only. Signed-in customers get a “Get the mobile app”
            button that opens the installation page (/mobile); visitors see only DocGen for Android on Google Play there. How many phones a license may use is set per product (Products &amp; pricing) and per
            license (Licenses).
          </p>
        </section>
      </div>
      <p className="muted small">
        File links are personal: 30 minutes on the website, 7 days in emails, and only for customers with an active license. Windows takes .exe, .msi
        or a signed .msix (an unsigned .msix is refused: Windows will not install it).
      </p>
    </>
  );
}

/**
 * Microsoft Store package: the .msix from the GitHub build (DocGen_<version>_x64.msix), kept here to upload in Partner
 * Center. The Store signs it, so it is unsigned here; customers never get this file.
 */
function StorePackage({ pkg, busy, onUpload, onRemove, onError }) {
  const toast = useToast();
  const m = pkg?.msix;
  const badge = !pkg ? ['tone-muted', 'No package'] : m?.error ? ['tone-bad', 'Not an MSIX'] : m?.test ? ['tone-bad', 'TEST package — the Store will refuse it'] : ['tone-good', 'Ready for Partner Center'];
  return (
    <section className="card download-admin" data-testid="admin-download-store">
      <div className="download-admin-head">
        <h3>Microsoft Store package (MSIX)</h3>
        <span className={`badge ${badge[0]}`} data-testid="store-badge">
          {badge[1]}
        </span>
      </div>
      <p className="muted small" style={{ margin: 0 }}>
        The <strong>.msix</strong> for the Microsoft Store — from GitHub → Releases → <em>DocGen latest build</em> (DocGen_&lt;version&gt;_x64.msix). The Store
        signs it, so no certificate is needed. Only admins see it here; customers and the Free Download page never get this file. In Partner Center: the
        app → new submission → <em>Packages</em> → drop this file.
      </p>
      <div className="installer-row">
        <strong>Package</strong>
        <span className={pkg ? '' : 'muted'}>
          {pkg ? (
            <>
              {pkg.fileName}{' '}
              <span className="muted small">
                · {size(pkg.size)} · uploaded {dateTime(pkg.uploadedAt)}
              </span>
            </>
          ) : (
            'No file (.msix, .msixbundle)'
          )}
          <MsixLine msix={m} store />
        </span>
        <span className="row">
          <label className={`btn btn-sm ${pkg ? '' : 'btn-primary'}`}>
            {busy === 'microsoft-store' ? 'Uploading…' : pkg ? 'Replace' : 'Upload .msix'}
            <input
              type="file"
              hidden
              accept={MSIX.join(',')}
              disabled={!!busy}
              onChange={(e) => {
                onUpload(e.target.files[0]);
                e.target.value = '';
              }}
              data-testid="upload-store"
            />
          </label>
          {pkg && (
            <>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() =>
                  downloadStorePackage(pkg.fileName)
                    .then(() => toast(`${pkg.fileName} downloaded`))
                    .catch((e) => onError({ message: `Download failed: ${e.message}` }))
                }
                data-testid="download-store"
              >
                Download
              </button>
              <button type="button" className="btn btn-sm" onClick={onRemove} data-testid="remove-store">
                Remove
              </button>
            </>
          )}
        </span>
      </div>
      {m && !m.error && (
        <dl className="kv small msix-identity" data-testid="store-identity">
          <dt>Package/Identity/Name</dt>
          <dd>{m.identityName}</dd>
          <dt>Package/Identity/Publisher</dt>
          <dd>{m.publisher}</dd>
          <dt>Version</dt>
          <dd>{m.version}</dd>
          <dt>Display name</dt>
          <dd>{m.displayName}</dd>
        </dl>
      )}
      {m?.test && (
        <p className="small tone-bad-text" style={{ margin: 0 }}>
          Built without the Partner Center identity, so Partner Center refuses it. Run the DocGen build again (it now uses DocGen's identity from
          Partner Center → Product management → Product identity) and upload the new DocGen_&lt;version&gt;_x64.msix.
        </p>
      )}
    </section>
  );
}

/** Who downloaded the free trial: the name, email and mobile number given on /free-download. */
function DownloadLeads() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [error, setError] = useState(null);
  const { data, loading, reload } = useLoad(() => adminApi.get(`/download-leads?page=${page}&q=${encodeURIComponent(q)}`), [page, q]);
  const [syncing, setSyncing] = useState(false);
  const toast = useToast();
  const fb = data?.firebase;
  const syncNow = async () => {
    setSyncing(true);
    setError(null);
    try {
      const r = await adminApi.post('/download-leads/sync');
      toast(r.pending ? `${r.synced} copied to Firebase, ${r.pending} still waiting` : `Firebase is up to date${r.synced ? ` (${r.synced} copied)` : ''}`, r.pending ? 'bad' : 'good');
      reload();
    } catch (e) {
      setError(e);
    } finally {
      setSyncing(false);
    }
  };
  return (
    <section className="card download-admin" data-testid="admin-download-leads">
      <div className="download-admin-head">
        <h3>Free download sign-ups</h3>
        <span className="badge tone-muted">{data ? `${data.total} ${data.total === 1 ? 'person' : 'people'}` : '…'}</span>
        <button
          type="button"
          className="btn btn-sm"
          disabled={!data?.total}
          onClick={() => saveAdminFile('/api/admin/download-leads.csv', `docgen-free-downloads-${new Date().toISOString().slice(0, 10)}.csv`).catch(setError)}
          data-testid="leads-csv"
        >
          Download CSV
        </button>
      </div>
      <p className="muted small" style={{ margin: 0 }}>
        Visitors give their name, email and mobile number before the free download starts. One line per email; Downloads counts repeat downloads.
      </p>
      {fb && (
        <div className={`firebase-line ${fb.configured ? (fb.lastError ? 'tone-bad-text' : '') : 'muted'}`} data-testid="leads-firebase">
          <span>
            {fb.configured ? (
              <>
                <strong>Firebase:</strong> saved in Firestore, project <code>{fb.projectId}</code>, collection <code>{fb.collection}</code>
                {fb.lastError ? ` — last copy failed: ${fb.lastError}` : ''}
              </>
            ) : (
              <>
                <strong>Firebase is not set up.</strong> Sign-ups are kept here only. To save them in Firebase too, set FIREBASE_SERVICE_ACCOUNT on the
                server (see the server README).
              </>
            )}
          </span>
          {fb.configured && (
            <button type="button" className="btn btn-sm" onClick={syncNow} disabled={syncing} data-testid="leads-sync">
              {syncing ? 'Copying…' : 'Sync now'}
            </button>
          )}
        </div>
      )}
      <Input value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search name, email or mobile" data-testid="leads-search" />
      <ErrorText error={error} />
      {loading && !data ? (
        <Spinner />
      ) : !data?.rows.length ? (
        <Empty>{q ? 'No sign-ups match.' : 'No free downloads yet.'}</Empty>
      ) : (
        <div className="table-card">
          <table className="table compact" data-testid="leads-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Mobile</th>
                <th>Platform</th>
                <th className="right">Downloads</th>
                <th>Last download</th>
                {fb?.configured && <th>Firebase</th>}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((l) => (
                <tr key={l.id}>
                  <td>
                    {l.name}
                    {l.partnerCode ? <span className="muted small"> · partner {l.partnerCode}</span> : null}
                  </td>
                  <td>
                    <a href={`mailto:${l.email}`}>{l.email}</a>
                  </td>
                  <td className="nowrap">
                    <a href={`tel:${l.phone.replace(/[^\d+]/g, '')}`}>{l.phone}</a>
                  </td>
                  <td>{l.platform}</td>
                  <td className="right">{l.downloads}</td>
                  <td className="nowrap">{dateTime(l.lastDownloadAt)}</td>
                  {fb?.configured && <td>{l.inFirebase ? <span className="badge tone-good">Saved</span> : <span className="badge tone-warn">Waiting</span>}</td>}
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />
        </div>
      )}
    </section>
  );
}
