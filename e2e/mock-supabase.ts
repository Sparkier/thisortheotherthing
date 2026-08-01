import http from 'http';
import type { FullConfig } from '@playwright/test';

export default async function globalSetup(config: FullConfig) {
    const server = http.createServer((req, res) => {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, PATCH, DELETE');
        res.setHeader('Access-Control-Allow-Headers', 'X-Requested-With,content-type,apikey,authorization,prefer');

        if (req.method === 'OPTIONS') {
            res.writeHead(200);
            res.end();
            return;
        }

        const isSingle = req.headers.accept?.includes('application/vnd.pgrst.object+json');

        if (req.method === 'POST' && req.url?.includes('/rest/v1/polls')) {
            res.writeHead(201, { 'Content-Type': 'application/json' });
            const data = { id: '12345678-1234-1234-1234-123456789012', option_a: 'Pizza', option_b: 'Burgers' };
            res.end(JSON.stringify(isSingle ? data : [data]));
            return;
        }
        if (req.method === 'GET' && req.url?.includes('/rest/v1/polls')) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            const data = { id: '12345678-1234-1234-1234-123456789012', option_a: 'Pizza', option_b: 'Burgers' };
            res.end(JSON.stringify(isSingle ? data : [data]));
            return;
        }

        if (req.method === 'POST' && req.url?.includes('/rest/v1/votes')) {
            res.writeHead(201, { 'Content-Type': 'application/json' });
            const data = { id: 1, poll_id: '12345678-1234-1234-1234-123456789012', choice: 'A' };
            res.end(JSON.stringify(isSingle ? data : [data]));
            return;
        }

        if (req.method === 'GET' && req.url?.includes('/rest/v1/votes')) {
            res.writeHead(200, {
                'Content-Type': 'application/json',
                'Content-Range': '0-0/1'
            });
            res.end(JSON.stringify([]));
            return;
        }

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify([]));
    });

    await new Promise<void>(resolve => server.listen(8080, '127.0.0.1', resolve));

    // Expose the server to teardown
    (global as any).__SUPABASE_MOCK_SERVER__ = server;
}
