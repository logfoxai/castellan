import {test} from 'kizu';
import {setTimeout as sleep} from 'timers/promises';
import {withEnv} from './test-env.js';

test('withEnv runs one caller at a time when several are queued', async (assert) => {

    let active = 0;
    let overlapped = false;

    const hold = async (): Promise<void> => {

        active += 1;
        overlapped ||= active > 1;
        await sleep(5);
        active -= 1;

};

    await Promise.all([
        withEnv({CASTELLAN_TEST_ENV_A: '1'}, hold),
        withEnv({CASTELLAN_TEST_ENV_B: '1'}, hold),
        withEnv({CASTELLAN_TEST_ENV_C: '1'}, hold),
    ]);

    assert.equal(overlapped, false);

});
