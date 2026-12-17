import {useEffect, useState, useCallback, useRef} from 'react';

type PollingResult<T> = {
    data: T | null;
    error: Error | null;
    loading: boolean;
    refresh: () => void;
};

type PollHandlers<T> = {
    setData: (data: T) => void;
    setError: (error: Error | null) => void;
    setLoading: (loading: boolean) => void;
};

export function usePolling<T>(fn: () => Promise<T>, intervalMs: number): PollingResult<T> {

    const [data, setData] = useState<T | null>(null);
    const [error, setError] = useState<Error | null>(null);
    const [loading, setLoading] = useState(true);
    const [tick, setTick] = useState(0);
    const refresh = useCallback(() => setTick((t) => t + 1), []);
    const fnRef = useRef(fn);

    fnRef.current = fn;

    useEffect(
        () => startPolling(() => fnRef.current(), intervalMs, {setData, setError, setLoading}),
        [intervalMs, tick],
    );

    return {data, error, loading, refresh};

}

function startPolling<T>(fn: () => Promise<T>, intervalMs: number, handlers: PollHandlers<T>): () => void {

    let cancelled = false;

    const load = async (): Promise<void> => {

        handlers.setLoading(true);

        try {

            const result = await fn();

            if (!cancelled) {

                handlers.setData(result);
                handlers.setError(null);

            }

        } catch (err) {

            if (!cancelled) {

                handlers.setError(err instanceof Error ? err : new Error(String(err)));

            }

        } finally {

            if (!cancelled) {

                handlers.setLoading(false);

            }

        }

    };

    load();

    const id = setInterval(load, intervalMs);

    return (): void => {

        cancelled = true;
        clearInterval(id);

    };

}
