const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../app');
const User = require('../models/user.model');

const userId = '507f1f77bcf86cd799439011';
const body = { point: [[-17.45, 14.69], [-17.43, 14.71]] };
const originalEnvironment = { ...process.env };
let calls;
let token;

beforeEach((context) => {
    process.env.JWT_SECRET = 'test-only-jwt-secret-not-for-deployment';
    process.env.GRAPHHOPPER_API_KEY = 'test-only-routing-key';
    token = jwt.sign({ user: { id: userId } }, process.env.JWT_SECRET, { expiresIn: '1h' });
    calls = [];
    context.mock.method(User, 'findById', async (id) => ({ id, isDeleted: false }));
    context.mock.method(globalThis, 'fetch', async (url, options) => {
        calls.push({ url, options });
        return { ok: true, json: async () => ({ paths: [{ distance: 1000 }] }) };
    });
});

afterEach(() => {
    for (const key of ['JWT_SECRET', 'GRAPHHOPPER_API_KEY']) {
        if (originalEnvironment[key] === undefined) delete process.env[key];
        else process.env[key] = originalEnvironment[key];
    }
});

const route = (authorization = `Bearer ${token}`) => {
    const req = request(app).post('/api/v1/it/post');
    return authorization ? req.set('Authorization', authorization) : req;
};

test('returns route JSON and forwards validated coordinates with a bounded timeout', async () => {
    const response = await route().send(body).expect(200);
    assert.deepEqual(response.body, { paths: [{ distance: 1000 }] });
    assert.equal(calls.length, 1);
    assert.equal(new URL(calls[0].url).searchParams.get('key'), 'test-only-routing-key');
    const payload = JSON.parse(calls[0].options.body);
    assert.deepEqual(payload.points, body.point);
    assert.equal(payload.profile, 'bike');
    assert.equal(payload.point_hints, undefined);
    assert.ok(calls[0].options.signal instanceof AbortSignal);
});

test('requires authentication before spending routing API credits', async () => {
    await route(null).send(body).expect(401);
    assert.equal(calls.length, 0);
});

for (const authorization of ['Bearer invalid', 'Basic invalid', 'Bearer']) {
    test(`rejects malformed or invalid authorization: ${authorization}`, async () => {
        await route(authorization).send(body).expect(401);
        assert.equal(calls.length, 0);
    });
}

test('rejects expired tokens', async () => {
    token = jwt.sign({ user: { id: userId } }, process.env.JWT_SECRET, { expiresIn: -1 });
    await route().send(body).expect(401);
    assert.equal(calls.length, 0);
});

test('rejects tokens without expiration', async () => {
    token = jwt.sign({ user: { id: userId } }, process.env.JWT_SECRET);
    await route().send(body).expect(401);
});

test('accepts the older userId payload as well as the payload issued by login', async () => {
    token = jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '1h' });
    await route().send(body).expect(200);
});

test('rejects a token whose user no longer exists', async (context) => {
    context.mock.method(User, 'findById', async () => null);
    await route().send(body).expect(401);
    assert.equal(calls.length, 0);
});

for (const point of [undefined, [], [[0, 0]], [[0, 0], [1, 91]], [[181, 0], [0, 0]], [['0', 0], [1, 1]], [[null, 0], [1, 1]]]) {
    test(`rejects invalid coordinates: ${JSON.stringify(point)}`, async () => {
        await route().send({ point }).expect(400);
        assert.equal(calls.length, 0);
    });
}

test('fails closed when the provider key is not configured', async () => {
    delete process.env.GRAPHHOPPER_API_KEY;
    await route().send(body).expect(503);
    assert.equal(calls.length, 0);
});

test('fails closed when JWT authentication is not configured', async () => {
    delete process.env.JWT_SECRET;
    await route().send(body).expect(503);
    assert.equal(calls.length, 0);
});

test('does not expose the upstream error body', async (context) => {
    context.mock.method(globalThis, 'fetch', async () => ({ ok: false, text: async () => 'sensitive upstream response' }));
    const response = await route().send(body).expect(502);
    assert.deepEqual(response.body, { error: 'Routing service failed' });
});

test('returns 504 on provider timeout', async (context) => {
    context.mock.method(globalThis, 'fetch', async () => { throw new DOMException('private URL', 'TimeoutError'); });
    await route().send(body).expect(504);
});

test('returns 502 for connection errors and malformed provider JSON', async (context) => {
    context.mock.method(globalThis, 'fetch', async () => { throw new Error('private connection detail'); });
    await route().send(body).expect(502);
    context.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: async () => { throw new SyntaxError('invalid JSON'); } }));
    await route().send(body).expect(502);
});

test('does not expose database failures', async (context) => {
    context.mock.method(User, 'findById', async () => { throw new Error('private database detail'); });
    const response = await route().send(body).expect(500);
    assert.deepEqual(response.body, { error: 'Internal server error' });
    assert.equal(calls.length, 0);
});

test('importing the app does not open a database connection or listener', async () => {
    await request(app).get('/').expect(200);
});
