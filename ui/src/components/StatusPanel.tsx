import {useEffect, useRef, useState, type RefObject} from 'react';
import {usePolling} from '../hooks/usePolling.js';
import {rpc, type DeploymentRecord, type ServiceStatus} from '../api.js';
import {formatDigestShort, formatServiceImageRef, serviceVersionNote} from '../serviceDisplay.js';

export function StatusPanel(): JSX.Element {

    const {data, error, loading, refresh} = usePolling(() => rpc('status'), 5000);

    if (loading && !data) return <section className="panel status-panel">Loading status...</section>;
    if (error) return <section className="panel panel-error status-panel">Error loading status: {error.message}</section>;

    const paused = data?.paused ?? false;

    return (
        <section className="panel status-panel">
            <div className="panel-head">
                <h2>Service Status</h2>
                <span className={`auto-state${paused ? ' paused' : ''}`}>
                    {paused ? 'Updates paused' : 'Watching registries'}
                </span>
            </div>
            <div className="status-grid">
                {(data?.services ?? []).map((service) => (
                    <ServiceCard key={service.name} service={service} onMutate={refresh} />
                ))}
            </div>
            <StatusActions paused={paused} onMutate={refresh} />
        </section>
    );

}

function StatusActions({paused, onMutate}: {paused: boolean; onMutate: () => void}): JSX.Element {

    const act = async (method: 'forceCheck' | 'pause' | 'resume'): Promise<void> => {

        await rpc(method);
        onMutate();

    };

    return (
        <div className="actions">
            <button title="Check registries for auto-update services right now." onClick={() => act('forceCheck')}>
                Check now
            </button>
            {paused ? (
                <button title="Resume automatic updates for all services." onClick={() => act('resume')}>
                    Resume all
                </button>
            ) : (
                <button title="Pause automatic updates for all services until you resume." onClick={() => act('pause')}>
                    Pause all
                </button>
            )}
        </div>
    );

}

function ServiceCard({service, onMutate}: {service: ServiceStatus; onMutate: () => void}): JSX.Element {

    const [detailOpen, setDetailOpen] = useState(false);

    return (
        <>
            <div className={`status-card status-${service.state}${service.pollEnabled ? '' : ' auto-disabled'}`}>
                <div className="status-card-header">
                    <strong>{service.name}</strong>
                    <span className="status-badge">{service.state}</span>
                    <AutoBadge enabled={service.pollEnabled} />
                </div>
                <ServiceCardDetails service={service} />
                <div className="status-card-actions">
                    <button onClick={() => setDetailOpen(true)}>Manage</button>
                </div>
            </div>
            {detailOpen ? (
                <ServiceDetailDialog service={service} onClose={() => setDetailOpen(false)} onMutate={onMutate} />
            ) : null}
        </>
    );

}

function ServiceCardDetails({service}: {service: ServiceStatus}): JSX.Element {

    return (
        <>
            <div className="status-version">
                <code className="status-image-ref">{formatServiceImageRef(service)}</code>
                <span className="status-version-note">{serviceVersionNote(service)}</span>
            </div>
            <div className="status-meta">
                <span>
                    Last check: {service.lastCheckAt ? new Date(service.lastCheckAt).toLocaleTimeString() : 'never'}
                </span>
                {service.lastError ? <span className="status-error">{service.lastError}</span> : null}
            </div>
        </>
    );

}

function AutoBadge({enabled}: {enabled: boolean}): JSX.Element {

    return (
        <span className={`auto-badge${enabled ? ' auto-on' : ' auto-off'}`}>
            {enabled ? 'Auto' : 'Manual'}
        </span>
    );

}

function useModal(): RefObject<HTMLDialogElement> {

    const dialogRef = useRef<HTMLDialogElement>(null);

    useEffect(() => {

        dialogRef.current?.showModal();

    }, []);

    return dialogRef;

}

function ServiceDetailDialog({service, onClose, onMutate}: {
    service: ServiceStatus;
    onClose: () => void;
    onMutate: () => void;
}): JSX.Element {

    const dialogRef = useModal();

    return (
        <dialog ref={dialogRef} className="service-detail-dialog" onCancel={onClose} onClose={onClose}>
            <form method="dialog" className="service-detail-body">
                <div className="service-detail-head">
                    <div>
                        <h3>{service.name}</h3>
                        <p className="service-detail-subtitle">
                            <code>{formatServiceImageRef(service)}</code>
                            {' · '}
                            <AutoBadge enabled={service.pollEnabled} />
                        </p>
                    </div>
                    <button type="button" className="dialog-close" aria-label="Close" onClick={onClose}>×</button>
                </div>
                <div className="service-detail-section">
                    <AutoToggle service={service} onMutate={onMutate} />
                    <ServiceDigests service={service} />
                </div>
                <ServiceDeployments service={service} onMutate={onMutate} />
            </form>
        </dialog>
    );

}

function AutoToggle({service, onMutate}: {service: ServiceStatus; onMutate: () => void}): JSX.Element {

    const [busy, setBusy] = useState(false);

    const toggle = async (): Promise<void> => {

        setBusy(true);

        try {

            await rpc('setPollEnabled', {service: service.name, enabled: !service.pollEnabled});
            onMutate();

        } finally {

            setBusy(false);

        }

    };

    return (
        <div className="service-detail-toolbar">
            <button type="button" disabled={busy} onClick={toggle}>
                {service.pollEnabled ? 'Switch to manual' : 'Enable auto updates'}
            </button>
        </div>
    );

}

function ServiceDigests({service}: {service: ServiceStatus}): JSX.Element {

    const {currentDigest, desiredDigest} = service;

    return (
        <dl className="service-detail-dl">
            <DetailRow term="Watched tag">{service.tag}</DetailRow>
            <DetailRow term="Full image">{`${service.registry}/${formatServiceImageRef(service)}`}</DetailRow>
            <DetailRow term="Running digest">{currentDigest ?? 'unknown'}</DetailRow>
            <DetailRow term="Registry digest">{desiredDigest ?? 'unknown'}</DetailRow>
            {currentDigest && desiredDigest && currentDigest !== desiredDigest ? (
                <div>
                    <dt>Change</dt>
                    <dd>
                        <code>{formatDigestShort(currentDigest)}</code>
                        {' → '}
                        <code>{formatDigestShort(desiredDigest)}</code>
                    </dd>
                </div>
            ) : null}
        </dl>
    );

}

function DetailRow({term, children}: {term: string; children: string}): JSX.Element {

    return (
        <div>
            <dt>{term}</dt>
            <dd><code>{children}</code></dd>
        </div>
    );

}

type DeploymentActions = {
    busyDigest: string | null;
    confirmDigest: string | null;
    setConfirmDigest: (digest: string | null) => void;
    run: (method: 'deploy' | 'reject', digest: string) => Promise<void>;
};

function useDeploymentActions(service: ServiceStatus, onMutate: () => void): DeploymentActions {

    const [busyDigest, setBusyDigest] = useState<string | null>(null);
    const [confirmDigest, setConfirmDigest] = useState<string | null>(null);

    const run = async (method: 'deploy' | 'reject', digest: string): Promise<void> => {

        setConfirmDigest(null);
        setBusyDigest(digest);

        try {

            await rpc(method, {service: service.name, digest});
            onMutate();

        } finally {

            setBusyDigest(null);

        }

    };

    return {busyDigest, confirmDigest, setConfirmDigest, run};

}

function ServiceDeployments({service, onMutate}: {service: ServiceStatus; onMutate: () => void}): JSX.Element {

    const {data} = usePolling(() => rpc('deployments', {service: service.name}), 10000);
    const deployments = data?.deployments ?? [];

    if (deployments.length === 0) {

        return <p className="deployments-empty">No deployments recorded yet.</p>;

    }

    return <DeploymentHistory deployments={deployments} service={service} onMutate={onMutate} />;

}

type DeploymentHistoryProps = {
    deployments: DeploymentRecord[];
    service: ServiceStatus;
    onMutate: () => void;
};

function DeploymentHistory({deployments, service, onMutate}: DeploymentHistoryProps): JSX.Element {

    const {busyDigest, confirmDigest, setConfirmDigest, run} = useDeploymentActions(service, onMutate);

    return (
        <div className="deployments-list">
            <h3>Past deployments</h3>
            {confirmDigest ? (
                <DeployConfirmDialog
                    digest={confirmDigest}
                    serviceName={service.name}
                    busy={busyDigest === confirmDigest}
                    onCancel={() => setConfirmDigest(null)}
                    onConfirm={() => run('deploy', confirmDigest)}
                />
            ) : null}
            <ul>
                {deployments.map((deployment) => (
                    <DeploymentItem
                        key={`${deployment.at}-${deployment.digest}`}
                        deployment={deployment}
                        isCurrent={deployment.digest === service.currentDigest}
                        busy={busyDigest === deployment.digest}
                        onDeploy={() => setConfirmDigest(deployment.digest)}
                        onReject={() => run('reject', deployment.digest)}
                    />
                ))}
            </ul>
        </div>
    );

}

function DeploymentItem({deployment, isCurrent, busy, onDeploy, onReject}: {
    deployment: DeploymentRecord;
    isCurrent: boolean;
    busy: boolean;
    onDeploy: () => void;
    onReject: () => void;
}): JSX.Element {

    const flags = [
        isCurrent ? 'current' : null,
        deployment.outcome === 'failed' ? 'failed' : null,
        deployment.reject ? 'rejected' : null,
    ].filter(Boolean);

    return (
        <li className="deployment-row">
            <div className="deployment-main">
                <code>{formatDigestShort(deployment.digest)}</code>
                <time>{new Date(deployment.at).toLocaleString()}</time>
                {flags.length > 0 ? <span className="deployment-flags">{flags.join(' · ')}</span> : null}
            </div>
            <div className="deployment-actions">
                {!isCurrent ? <button type="button" disabled={busy} onClick={onDeploy}>Deploy</button> : null}
                {!deployment.reject ? <button type="button" disabled={busy} onClick={onReject}>Reject</button> : null}
            </div>
        </li>
    );

}

function DeployConfirmDialog({digest, serviceName, busy, onCancel, onConfirm}: {
    digest: string;
    serviceName: string;
    busy: boolean;
    onCancel: () => void;
    onConfirm: () => void;
}): JSX.Element {

    const dialogRef = useModal();

    return (
        <dialog ref={dialogRef} className="confirm-dialog" onCancel={onCancel} onClose={onCancel}>
            <form method="dialog" className="confirm-dialog-body">
                <h4>Deploy this version?</h4>
                <p>
                    You are about to deploy <code>{formatDigestShort(digest)}</code> for{' '}
                    <strong>{serviceName}</strong>.
                </p>
                <p className="confirm-dialog-warning">
                    Manual deploy switches this service to manual mode until you re-enable auto updates.
                </p>
                <div className="confirm-dialog-actions">
                    <button type="button" disabled={busy} onClick={onCancel}>Cancel</button>
                    <button type="button" disabled={busy} className="confirm-dialog-primary" onClick={onConfirm}>
                        {busy ? 'Deploying…' : 'Deploy'}
                    </button>
                </div>
            </form>
        </dialog>
    );

}
