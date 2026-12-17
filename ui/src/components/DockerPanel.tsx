import {useState, type ReactNode} from 'react';
import {usePolling} from '../hooks/usePolling.js';
import {rpc, type ContainerRow, type ContainerStat} from '../api.js';
import {parseUsagePercent} from '../parseUsagePercent.js';
import {UsageRing} from './UsageRing.js';

export function DockerPanel(): JSX.Element {

    const {data: containerData} = usePolling(() => rpc('dockerContainers'), 10000);
    const {data: statsData} = usePolling(() => rpc('dockerStatsAll'), 10000);
    const [selected, setSelected] = useState<string | null>(null);

    const containers = containerData?.containers ?? [];
    const statsByName = new Map<string, ContainerStat>(
        (statsData?.stats ?? []).map((stat) => [stat.name, stat]),
    );

    return (
        <section className="panel docker-panel">
            <h2>Containers</h2>
            {containers.length === 0 ? (
                <p className="empty">No containers found.</p>
            ) : (
                <ContainerTable containers={containers} statsByName={statsByName} onSelect={setSelected} />
            )}
            {selected && <LogViewer containerId={selected} />}
        </section>
    );

}

function ContainerTable({containers, statsByName, onSelect}: {
    containers: ContainerRow[];
    statsByName: Map<string, ContainerStat>;
    onSelect: (containerId: string) => void;
}): JSX.Element {

    return (
        <div className="docker-table">
            <div className="docker-head">
                <span>Name</span>
                <span className="num">CPU</span>
                <span className="num">Memory</span>
                <span className="num">Disk</span>
            </div>
            {containers.map((container) => (
                <ContainerListItem
                    key={container.id}
                    container={container}
                    stat={statsByName.get(container.name)}
                    onSelect={onSelect}
                />
            ))}
        </div>
    );

}

function ContainerListItem({container, stat, onSelect}: {
    container: ContainerRow;
    stat: ContainerStat | undefined;
    onSelect: (containerId: string) => void;
}): JSX.Element {

    return (
        <div className="docker-row">
            <button className="docker-name" title={container.name} onClick={() => onSelect(container.id)}>
                <span className="docker-name-main">{container.displayName}</span>
                <span className={`docker-state state state-${container.state}`}>
                    {container.state}
                </span>
                <span className="docker-image">{container.image}</span>
            </button>
            <UsageMetric label="CPU" percent={parseUsagePercent(stat?.cpu)} tone="cpu">
                {stat?.cpu ?? '—'}
            </UsageMetric>
            <UsageMetric label="Mem" percent={parseUsagePercent(stat?.memPerc)} tone="memory">
                {stat ? stat.mem : '—'}
                {stat && stat.memPerc !== '—' ? <em>{stat.memPerc}</em> : null}
            </UsageMetric>
            <span className="num">
                <i className="mlabel">Disk</i>
                {container.disk}
            </span>
        </div>
    );

}

function UsageMetric({label, percent, tone, children}: {
    label: string;
    percent: number | null;
    tone: 'cpu' | 'memory';
    children: ReactNode;
}): JSX.Element {

    return (
        <span className="num docker-metric">
            <i className="mlabel">{label}</i>
            <UsageRing percent={percent} tone={tone} />
            <span className="docker-metric-value">{children}</span>
        </span>
    );

}

function LogViewer({containerId}: { containerId: string }): JSX.Element {

    const {data, loading} = usePolling(() => rpc('dockerLogs', {containerId, tail: 100}), 5000);

    return (
        <div className="log-viewer">
            <h3>Logs: {containerId.slice(0, 12)}</h3>
            {loading && !data ? 'Loading...' : null}
            <pre>{(data?.logs ?? '').trim()}</pre>
        </div>
    );

}
