import type {DockerClient} from './docker.js';
import {listComposeProjects} from './compose-containers.js';
import type {Config, ManagedService} from './types.js';
import {discoverManagedServices} from './label-discovery.js';

type Env = Record<string, string | undefined>;

export async function loadConfig(docker: DockerClient, env: Env = process.env): Promise<Config> {

    const pollIntervalMs = envNumber(env, 'CASTELLAN_POLL_INTERVAL_MS', 60000);
    const project = await resolveComposeProject(docker, envString(env, 'CASTELLAN_COMPOSE_PROJECT'));
    const managedServices = await discoverManagedServices(docker, project);

    warnIfNoManagedServices(managedServices);

    return {
        managedServices,
        compose: {
            file: envString(env, 'CASTELLAN_COMPOSE_FILE') ?? '/app/docker-compose.yml',
            project,
            envFile: envString(env, 'CASTELLAN_COMPOSE_ENV_FILE'),
        },
        poll: {
            enabled: envBool(env, 'CASTELLAN_POLL_ENABLED', true) && pollIntervalMs > 0,
            intervalMs: pollIntervalMs,
            jitterMs: envNumber(env, 'CASTELLAN_POLL_JITTER_MS', 5000),
        },
        rollback: {
            healthTimeoutMs: envNumber(env, 'CASTELLAN_ROLLBACK_HEALTH_TIMEOUT_MS', 120000),
            maxAttempts: envNumber(env, 'CASTELLAN_ROLLBACK_MAX_ATTEMPTS', 1),
        },
        api: {
            enabled: envBool(env, 'CASTELLAN_API_ENABLED', true),
            dashboard: envBool(env, 'CASTELLAN_DASHBOARD_ENABLED', true),
            port: envNumber(env, 'PORT', envNumber(env, 'CASTELLAN_API_PORT', 3003)),
            authToken: envString(env, 'CASTELLAN_AUTH_TOKEN'),
        },
        statePath: envString(env, 'CASTELLAN_STATE') ?? '/app/state/state.json',
    };

}

function warnIfNoManagedServices(managedServices: ManagedService[]): void {

    if (managedServices.length > 0) return;

    console.warn(
        'No labeled services found yet. Add ai.logfox.castellan.autoupdate to compose services '
        + 'you want Castellan to manage. Will keep checking on each poll.',
    );

}

function envString(env: Env, name: string): string | undefined {

    return env[name] || undefined;

}

function envNumber(env: Env, name: string, defaultValue: number): number {

    const raw = envString(env, name);

    if (raw === undefined) return defaultValue;

    const value = Number(raw);

    if (!Number.isFinite(value)) throw new Error(`Expected ${name} to be a number`);

    return value;

}

function envBool(env: Env, name: string, defaultValue: boolean): boolean {

    const raw = envString(env, name);

    if (raw === undefined) return defaultValue;
    if (raw === 'true' || raw === '1') return true;
    if (raw === 'false' || raw === '0') return false;

    throw new Error(`Expected ${name} to be true or false`);

}

async function resolveComposeProject(
    docker: DockerClient,
    fromEnv: string | undefined,
): Promise<string> {

    if (fromEnv) {

        return fromEnv;

    }

    const projects = listComposeProjects(await docker.listContainers());

    if (projects.length === 1) {

        console.info(
            `CASTELLAN_COMPOSE_PROJECT unset; using the only compose project on this host: ${projects[0]}`,
        );

        return projects[0];

    }

    if (projects.length === 0) {

        throw new Error(
            'Could not resolve compose project. Set CASTELLAN_COMPOSE_PROJECT to your stack name '
            + '(same as compose `name:`, `docker compose -p`, or label com.docker.compose.project — '
            + 'see `docker compose ls`).',
        );

    }

    throw new Error(
        `Could not resolve compose project: found multiple on this host (${projects.join(', ')}). `
        + 'Set CASTELLAN_COMPOSE_PROJECT to the one Castellan should manage '
        + '(see `docker compose ls`).',
    );

}
