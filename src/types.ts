export type ManagedService = {
    name: string;
    registry: string;
    repository: string;
    tag: string;
    composeServices?: string[];
    /** Optional logical name from ai.logfox.castellan.group during label discovery. */
    group?: string;
};

export type Config = {
    managedServices: ManagedService[];
    compose: {
        file: string;
        /** Compose project for -p and container label filtering. */
        project: string;
        envFile?: string;
    };
    poll: {
        /** When false, periodic polling is off; use API forceCheck for deploys. */
        enabled: boolean;
        intervalMs: number;
        jitterMs: number;
    };
    rollback: {
        healthTimeoutMs: number;
        maxAttempts: number;
    };
    api: {
        enabled: boolean;
        dashboard: boolean;
        port: number;
        authToken?: string;
    };
    statePath: string;
};

export type RegistryImage = {
    registry: string;
    repository: string;
    tag: string;
};

export type RegistryManifest = {
    digest: string;
    pushedAt: Date | null;
    manifest?: string;
    mediaType?: string;
};

type ServiceState =
    | 'idle'
    | 'checking'
    | 'updating'
    | 'stable'
    | 'rollback'
    | 'failed';

export type DeploymentOutcome = 'success' | 'failed';

export type ServiceDeployment = {
    digest: string;
    at: string;
    outcome: DeploymentOutcome;
    reject?: true;
};

export type ServiceRuntime = {
    name: string;
    registry: string;
    repository: string;
    tag: string;
    state: ServiceState;
    currentDigest: string | null;
    desiredDigest: string | null;
    rejectedDigests: string[];
    lastCheckAt: Date | null;
    lastError: string | null;
    /** When false, periodic checks and forceCheck skip this service. Manual deploy sets false. */
    pollEnabled: boolean;
};

export type DeploymentEvent = {
    at: Date;
    type: 'check' | 'deploy' | 'rollback' | 'failure';
    service: string;
    message: string;
};
