import {test} from 'kizu';
import {mkdtemp, writeFile, rm} from 'fs/promises';
import os from 'os';
import path from 'path';
import {loadConfig} from './config.js';
import type {DockerClient} from './docker.js';
import {CASTELLAN_AUTOUPDATE_LABEL} from './label-discovery.js';

async function tempDir(): Promise<string> {

    return mkdtemp(path.join(os.tmpdir(), 'castellan-config-'));

}

async function cleanup(dir: string): Promise<void> {

    await rm(dir, {recursive: true, force: true});

}

function labeledContainer(
    id: string,
    project: string,
    service: string,
    image: string,
): {
    Id: string;
    Names: string[];
    Image: string;
    ImageID: string;
    Labels: Record<string, string>;
    State: string;
    Status: string;
} {

    return {
        Id: id,
        Names: [`/${project}_${service}_1`],
        Image: image,
        ImageID: `sha256:${id}`,
        Labels: {
            'com.docker.compose.service': service,
            'com.docker.compose.project': project,
            [CASTELLAN_AUTOUPDATE_LABEL]: 'true',
        },
        State: 'running',
        Status: 'Up',
    };

}

function labeledWorkerDocker(): DockerClient {

    return {
        listContainers: async () => [
            labeledContainer(
                'abc123',
                'myapp',
                'worker',
                '123456789.dkr.ecr.us-east-1.amazonaws.com/worker:prime',
            ),
        ],
    } as unknown as DockerClient;

}

test('loadConfig merges env settings with discovered services', async (assert) => {

    const dir = await tempDir();
    const composeFile = path.join(dir, 'docker-compose.yml');

    await writeFile(composeFile, 'services:\n', 'utf8');

    const config = await loadConfig(labeledWorkerDocker(), {
        CASTELLAN_COMPOSE_FILE: composeFile,
        CASTELLAN_COMPOSE_PROJECT: 'myapp',
        CASTELLAN_POLL_INTERVAL_MS: '30000',
        CASTELLAN_AUTH_TOKEN: 'secret',
    });

    assert.equal(config.managedServices.length, 1);
    assert.equal(config.managedServices[0].name, 'worker');
    assert.equal(config.compose.file, composeFile);
    assert.equal(config.compose.project, 'myapp');
    assert.equal(config.poll.intervalMs, 30000);
    assert.equal(config.api.authToken, 'secret');

    await cleanup(dir);

});

test('loadConfig returns empty managedServices when none are labeled yet', async (assert) => {

    const dir = await tempDir();
    const composeFile = path.join(dir, 'docker-compose.yml');

    await writeFile(composeFile, 'services:\n', 'utf8');

    const docker = {
        listContainers: async () => [
            {
                Id: 'c1',
                Names: ['/empty_db_1'],
                Image: 'postgres:16',
                ImageID: 'sha256:c1',
                Labels: {
                    'com.docker.compose.service': 'db',
                    'com.docker.compose.project': 'empty',
                },
                State: 'running',
                Status: 'Up',
            },
        ],
    } as unknown as DockerClient;

    const config = await loadConfig(docker, {
        CASTELLAN_COMPOSE_FILE: composeFile,
        CASTELLAN_COMPOSE_PROJECT: 'empty',
    });

    assert.equal(config.managedServices.length, 0);
    assert.equal(config.compose.project, 'empty');

    await cleanup(dir);

});

test('loadConfig uses the only compose project on Docker when env is unset', async (assert) => {

    const dir = await tempDir();
    const composeFile = path.join(dir, 'docker-compose.yml');

    await writeFile(composeFile, 'services:\n', 'utf8');

    const docker = {
        listContainers: async () => [
            labeledContainer('mine', 'solo', 'worker', 'example.com/worker:prime'),
        ],
    } as unknown as DockerClient;

    const config = await loadConfig(docker, {CASTELLAN_COMPOSE_FILE: composeFile});

    assert.equal(config.compose.project, 'solo');
    assert.equal(config.managedServices.length, 1);

    await cleanup(dir);

});

test('loadConfig throws when project unset and no compose projects on Docker', async (assert) => {

    const dir = await tempDir();
    const composeFile = path.join(dir, 'docker-compose.yml');

    await writeFile(composeFile, 'name: ignored\nservices:\n', 'utf8');

    const docker = {
        listContainers: async () => [],
    } as unknown as DockerClient;

    await assert.throws(
        () => loadConfig(docker, {CASTELLAN_COMPOSE_FILE: composeFile}),
        /CASTELLAN_COMPOSE_PROJECT/,
    );

    await cleanup(dir);

});

test('loadConfig throws when project unset and multiple compose projects exist', async (assert) => {

    const dir = await tempDir();
    const composeFile = path.join(dir, 'docker-compose.yml');

    await writeFile(composeFile, 'services:\n', 'utf8');

    const docker = {
        listContainers: async () => [
            labeledContainer('a', 'alpha', 'worker', 'example.com/worker:prime'),
            labeledContainer('b', 'beta', 'api', 'example.com/api:prime'),
        ],
    } as unknown as DockerClient;

    await assert.throws(
        () => loadConfig(docker, {CASTELLAN_COMPOSE_FILE: composeFile}),
        /multiple/,
    );

    await cleanup(dir);

});

test('loadConfig does not use compose file name: for project', async (assert) => {

    const dir = await tempDir();
    const composeFile = path.join(dir, 'docker-compose.yml');

    await writeFile(composeFile, 'name: fromfile\nservices:\n', 'utf8');

    const docker = {
        listContainers: async () => [
            labeledContainer('mine', 'fromdocker', 'worker', 'example.com/worker:prime'),
        ],
    } as unknown as DockerClient;

    const config = await loadConfig(docker, {CASTELLAN_COMPOSE_FILE: composeFile});

    assert.equal(config.compose.project, 'fromdocker');

    await cleanup(dir);

});

test('loadConfig discovers only containers in the resolved compose project', async (assert) => {

    const dir = await tempDir();
    const composeFile = path.join(dir, 'docker-compose.yml');

    await writeFile(composeFile, 'services:\n', 'utf8');

    const docker = {
        listContainers: async () => [
            labeledContainer('mine', 'myapp', 'worker', 'example.com/worker:prime'),
            labeledContainer('other', 'otherstack', 'api', 'example.com/api:prime'),
        ],
    } as unknown as DockerClient;

    const config = await loadConfig(docker, {
        CASTELLAN_COMPOSE_FILE: composeFile,
        CASTELLAN_COMPOSE_PROJECT: 'myapp',
    });

    assert.equal(config.managedServices.length, 1);
    assert.equal(config.managedServices[0].name, 'worker');
    assert.equal(config.compose.project, 'myapp');

    await cleanup(dir);

});

test('loadConfig uses defaults when env is empty', async (assert) => {

    const config = await loadConfig(labeledWorkerDocker(), {});

    assert.equal(config.compose.file, '/app/docker-compose.yml');
    assert.equal(config.compose.envFile, undefined);
    assert.equal(config.poll.enabled, true);
    assert.equal(config.poll.intervalMs, 60000);
    assert.equal(config.poll.jitterMs, 5000);
    assert.equal(config.rollback.healthTimeoutMs, 120000);
    assert.equal(config.rollback.maxAttempts, 1);
    assert.equal(config.api.enabled, true);
    assert.equal(config.api.dashboard, true);
    assert.equal(config.api.port, 3003);
    assert.equal(config.api.authToken, undefined);
    assert.equal(config.statePath, '/app/state/state.json');

});

test('loadConfig applies env overrides', async (assert) => {

    const config = await loadConfig(labeledWorkerDocker(), {
        CASTELLAN_COMPOSE_FILE: '/opt/compose.yml',
        CASTELLAN_COMPOSE_PROJECT: 'logfox',
        CASTELLAN_COMPOSE_ENV_FILE: '/opt/.env',
        CASTELLAN_POLL_ENABLED: 'false',
        CASTELLAN_POLL_INTERVAL_MS: '1800000',
        CASTELLAN_ROLLBACK_MAX_ATTEMPTS: '3',
        CASTELLAN_API_ENABLED: 'false',
        CASTELLAN_DASHBOARD_ENABLED: 'false',
        CASTELLAN_API_PORT: '4000',
        CASTELLAN_AUTH_TOKEN: 'token',
        CASTELLAN_STATE: '/data/state.json',
    });

    assert.equal(config.compose.file, '/opt/compose.yml');
    assert.equal(config.compose.project, 'logfox');
    assert.equal(config.compose.envFile, '/opt/.env');
    assert.equal(config.poll.enabled, false);
    assert.equal(config.poll.intervalMs, 1800000);
    assert.equal(config.rollback.maxAttempts, 3);
    assert.equal(config.api.enabled, false);
    assert.equal(config.api.dashboard, false);
    assert.equal(config.api.port, 4000);
    assert.equal(config.api.authToken, 'token');
    assert.equal(config.statePath, '/data/state.json');

});

test('loadConfig disables poll when interval is zero', async (assert) => {

    const config = await loadConfig(labeledWorkerDocker(), {CASTELLAN_POLL_INTERVAL_MS: '0'});

    assert.equal(config.poll.enabled, false);
    assert.equal(config.poll.intervalMs, 0);

});

test('loadConfig prefers PORT over CASTELLAN_API_PORT', async (assert) => {

    const config = await loadConfig(labeledWorkerDocker(), {PORT: '8080', CASTELLAN_API_PORT: '4000'});

    assert.equal(config.api.port, 8080);

});

test('loadConfig rejects a malformed number with the variable name', async (assert) => {

    await assert.throws(
        () => loadConfig(labeledWorkerDocker(), {CASTELLAN_POLL_INTERVAL_MS: 'soon'}),
        /CASTELLAN_POLL_INTERVAL_MS/,
    );

});
