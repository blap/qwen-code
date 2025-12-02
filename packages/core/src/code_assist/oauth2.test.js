/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { clearCachedCredentialFile, getOauthClient, resetOauthClientForTesting, } from './oauth2.ts';
import { UserAccountManager } from '../utils/userAccountManager.ts';
import { OAuth2Client, Compute } from 'google-auth-library';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as http from 'node:http';
import open from 'open';
import * as crypto from 'node:crypto';
import * as os from 'node:os';
import { AuthType } from '../core/contentGenerator.ts';
import * as readline from 'node:readline';
import { FORCE_ENCRYPTED_FILE_ENV_VAR } from '../mcp/token-storage/index.ts';
import { QWEN_DIR } from '../utils/paths.ts';
// Simple mock implementations
class MockOAuth2Client {
    options;
    constructor(options) {
        this.options = options;
    }
    generateAuthUrl = vi.fn();
    getToken = vi.fn();
    setCredentials = vi.fn();
    getAccessToken = vi.fn();
    on = vi.fn();
    credentials = null;
    request = vi.fn();
    revokeCredentials = vi.fn();
    refreshAccessToken = vi.fn();
    getFederatedSignonCerts = vi.fn();
    getIapPublicKeys = vi.fn();
    verifyIdToken = vi.fn();
    verifySignedJwtWithCerts = vi.fn();
    verifySignedJwtWithCertsAsync = vi.fn();
    createAuthUrl = vi.fn();
    generateCodeVerifier = vi.fn();
    generateCodeVerifierAsync = vi.fn();
    getTokenInfo = vi.fn();
    hasScopes = vi.fn();
    authorize = vi.fn();
    obtainAccessToken = vi.fn();
    fetchIdToken = vi.fn();
}
class MockComputeClient {
    options;
    constructor(options) {
        this.options = options;
    }
    getAccessToken = vi.fn();
    credentials = null;
    request = vi.fn();
    revokeCredentials = vi.fn();
    refreshAccessToken = vi.fn();
    getFederatedSignonCerts = vi.fn();
    getIapPublicKeys = vi.fn();
    verifyIdToken = vi.fn();
    verifySignedJwtWithCerts = vi.fn();
    verifySignedJwtWithCertsAsync = vi.fn();
    createAuthUrl = vi.fn();
    generateCodeVerifier = vi.fn();
    generateCodeVerifierAsync = vi.fn();
    getTokenInfo = vi.fn();
    hasScopes = vi.fn();
    on = vi.fn();
    authorize = vi.fn();
    obtainAccessToken = vi.fn();
    fetchIdToken = vi.fn();
}
// Mock external dependencies properly
vi.mock('google-auth-library', () => ({
    OAuth2Client: MockOAuth2Client,
    Compute: MockComputeClient,
}));
vi.mock('http', () => ({
    createServer: vi.fn((options, requestListener) => {
        // Handle both signatures: createServer() and createServer(options)
        let actualListener = requestListener;
        if (typeof options === 'function') {
            actualListener = options;
            options = undefined;
        }
        // This will be replaced with actual mock implementation in tests
        if (actualListener) {
            /* Use the listener */
        }
        return createServerMock({
            listen: vi.fn().mockReturnThis(),
            close: vi.fn().mockReturnThis(),
            address: vi.fn(),
            setTimeout: vi.fn().mockReturnThis(),
            addListener: vi.fn().mockReturnThis(),
            emit: vi.fn().mockReturnValue(true),
            on: vi.fn().mockReturnThis(),
            once: vi.fn().mockReturnThis(),
            prependListener: vi.fn().mockReturnThis(),
            prependOnceListener: vi.fn().mockReturnThis(),
            removeListener: vi.fn().mockReturnThis(),
            off: vi.fn().mockReturnThis(),
            removeAllListeners: vi.fn().mockReturnThis(),
            setMaxListeners: vi.fn().mockReturnThis(),
            getMaxListeners: vi.fn().mockReturnValue(10),
            listeners: vi.fn().mockReturnValue([]),
            rawListeners: vi.fn().mockReturnValue([]),
            listenerCount: vi.fn().mockReturnValue(0),
            eventNames: vi.fn().mockReturnValue([]),
            maxHeadersCount: undefined,
            maxRequestsPerSocket: undefined,
            timeout: 120000,
            headersTimeout: 60000,
            requestTimeout: 300000,
            keepAliveTimeout: 5000,
            maxConnections: undefined,
            closeAllConnections: vi.fn().mockReturnThis(),
            closeIdleConnections: vi.fn().mockReturnThis(),
            getConnections: vi.fn(),
            ref: vi.fn().mockReturnThis(),
            unref: vi.fn().mockReturnThis(),
            connections: 0,
            listening: false,
            [Symbol.asyncDispose]: vi.fn(),
        });
    }),
}));
vi.mock('open', () => ({
    default: vi.fn(),
}));
vi.mock('crypto', () => ({
    randomBytes: vi.fn(() => Buffer.from('test-state')),
}));
vi.mock('node:readline', () => ({
    createInterface: vi.fn(),
}));
vi.mock('../utils/browser.js', () => ({
    shouldAttemptBrowserLaunch: () => true,
}));
vi.mock('./oauth-credential-storage.js', () => ({
    OAuthCredentialStorage: {
        saveCredentials: vi.fn(),
        loadCredentials: vi.fn(),
        clearCredentials: vi.fn(),
    },
}));
// Helper function to create a proper Response mock
function createResponseMock(response) {
    return {
        ok: response.ok,
        status: response.status ?? (response.ok ? 200 : 500),
        statusText: response.statusText ?? (response.ok ? 'OK' : 'Error'),
        headers: response.headers || new Headers(),
        json: response.json || vi.fn().mockResolvedValue({}),
        text: vi.fn().mockResolvedValue(''),
        blob: vi.fn(),
        arrayBuffer: vi.fn(),
        formData: vi.fn(),
        body: null,
        bodyUsed: false,
        redirected: false,
        type: 'basic',
        url: '',
        clone: vi.fn(),
        bytes: vi.fn().mockResolvedValue(new Uint8Array()),
        trailer: Promise.resolve(new Headers()),
    };
}
// Helper function to create a proper Server mock
function createServerMock(serverImplementation) {
    const mockServer = {
        // EventEmitter methods
        addListener: serverImplementation.addListener || vi.fn().mockReturnThis(),
        emit: serverImplementation.emit || vi.fn().mockReturnValue(true),
        on: serverImplementation.on || vi.fn().mockReturnThis(),
        once: serverImplementation.once || vi.fn().mockReturnThis(),
        prependListener: serverImplementation.prependListener || vi.fn().mockReturnThis(),
        prependOnceListener: serverImplementation.prependOnceListener || vi.fn().mockReturnThis(),
        removeListener: serverImplementation.removeListener || vi.fn().mockReturnThis(),
        off: serverImplementation.off || vi.fn().mockReturnThis(),
        removeAllListeners: serverImplementation.removeAllListeners || vi.fn().mockReturnThis(),
        setMaxListeners: serverImplementation.setMaxListeners || vi.fn().mockReturnThis(),
        getMaxListeners: serverImplementation.getMaxListeners || vi.fn().mockReturnValue(10),
        listeners: serverImplementation.listeners || vi.fn().mockReturnValue([]),
        rawListeners: serverImplementation.rawListeners || vi.fn().mockReturnValue([]),
        listenerCount: serverImplementation.listenerCount || vi.fn().mockReturnValue(0),
        eventNames: serverImplementation.eventNames || vi.fn().mockReturnValue([]),
        // Server methods
        listen: serverImplementation.listen || vi.fn().mockReturnThis(),
        close: serverImplementation.close || vi.fn().mockReturnThis(),
        address: serverImplementation.address || vi.fn(),
        setTimeout: serverImplementation.setTimeout || vi.fn().mockReturnThis(),
        maxHeadersCount: serverImplementation.maxHeadersCount ?? 2000,
        maxRequestsPerSocket: serverImplementation.maxRequestsPerSocket ?? undefined,
        timeout: serverImplementation.timeout ?? 120000,
        headersTimeout: serverImplementation.headersTimeout ?? 60000,
        requestTimeout: serverImplementation.requestTimeout ?? 300000,
        keepAliveTimeout: serverImplementation.keepAliveTimeout ?? 5000,
        maxConnections: serverImplementation.maxConnections ?? undefined,
        closeAllConnections: serverImplementation.closeAllConnections || vi.fn().mockReturnThis(),
        closeIdleConnections: serverImplementation.closeIdleConnections || vi.fn().mockReturnThis(),
        getConnections: serverImplementation.getConnections || vi.fn(),
        ref: serverImplementation.ref || vi.fn().mockReturnThis(),
        unref: serverImplementation.unref || vi.fn().mockReturnThis(),
        connections: serverImplementation.connections ?? 0,
        listening: serverImplementation.listening ?? false,
        [Symbol.asyncDispose]: serverImplementation[Symbol.asyncDispose] || vi.fn(),
    };
    return mockServer;
}
// Helper function to create a proper readline.Interface mock
function createReadlineInterfaceMock(implementation = {}) {
    const mockInterface = {
        // EventEmitter methods
        addListener: implementation.addListener || vi.fn().mockReturnThis(),
        emit: implementation.emit || vi.fn().mockReturnValue(true),
        on: implementation.on || vi.fn().mockReturnThis(),
        once: implementation.once || vi.fn().mockReturnThis(),
        prependListener: implementation.prependListener || vi.fn().mockReturnThis(),
        prependOnceListener: implementation.prependOnceListener || vi.fn().mockReturnThis(),
        removeListener: implementation.removeListener || vi.fn().mockReturnThis(),
        off: implementation.off || vi.fn().mockReturnThis(),
        removeAllListeners: implementation.removeAllListeners || vi.fn().mockReturnThis(),
        setMaxListeners: implementation.setMaxListeners || vi.fn().mockReturnThis(),
        getMaxListeners: implementation.getMaxListeners || vi.fn().mockReturnValue(10),
        listeners: implementation.listeners || vi.fn().mockReturnValue([]),
        rawListeners: implementation.rawListeners || vi.fn().mockReturnValue([]),
        listenerCount: implementation.listenerCount || vi.fn().mockReturnValue(0),
        eventNames: implementation.eventNames || vi.fn().mockReturnValue([]),
        // Interface methods and properties
        question: implementation.question ||
            ((query, callbackOrOptions, callback) => {
                if (typeof callbackOrOptions === 'function') {
                    // Signature: question(query: string, callback: (answer: string) => void): void
                    callbackOrOptions('');
                    return undefined;
                }
                else if (callback && typeof callback === 'function') {
                    // Signature: question(query: string, options: Abortable, callback: (answer: string) => void): void
                    callback('');
                    return undefined;
                }
                return undefined;
            }),
        close: implementation.close || vi.fn(),
        pause: implementation.pause || vi.fn().mockReturnThis(),
        resume: implementation.resume || vi.fn().mockReturnThis(),
        write: implementation.write || vi.fn().mockReturnThis(),
        // Interface properties
        terminal: implementation.terminal ?? false,
        line: implementation.line ?? '',
        cursor: implementation.cursor ?? 0,
        // Additional Interface methods required by the type
        setPrompt: implementation.setPrompt || vi.fn(),
        getPrompt: implementation.getPrompt || vi.fn().mockReturnValue('> '),
        prompt: implementation.prompt || vi.fn(),
        getCursorPos: implementation.getCursorPos ||
            vi.fn().mockReturnValue({ rows: 0, cols: 0 }),
        // Symbol methods
        [Symbol.asyncIterator]: implementation[Symbol.asyncIterator] || vi.fn(),
    };
    // Add additional properties that are not in the base interface
    const extendedMockInterface = mockInterface;
    extendedMockInterface.getLine =
        'getLine' in implementation
            ? implementation.getLine
            : vi.fn().mockReturnValue('');
    extendedMockInterface.getHistory =
        'getHistory' in implementation
            ? implementation.getHistory
            : vi.fn().mockReturnValue([]);
    extendedMockInterface.setHistory =
        'setHistory' in implementation
            ? implementation.setHistory
            : vi.fn().mockReturnThis();
    extendedMockInterface.clearLine =
        'clearLine' in implementation
            ? implementation.clearLine
            : vi.fn().mockReturnThis();
    extendedMockInterface.clearScreenDown =
        'clearScreenDown' in implementation
            ? implementation.clearScreenDown
            : vi.fn().mockReturnThis();
    extendedMockInterface.addHistory =
        'addHistory' in implementation
            ? implementation.addHistory
            : vi.fn();
    extendedMockInterface.moveCursor =
        'moveCursor' in implementation
            ? implementation.moveCursor
            : vi.fn().mockReturnThis();
    return mockInterface;
}
// Helper function to create a proper ChildProcess mock
function createChildProcessMock(implementation) {
    return {
        // Core ChildProcess properties
        kill: implementation.kill || vi.fn(),
        send: implementation.send || vi.fn().mockReturnValue(true),
        disconnect: implementation.disconnect || vi.fn(),
        unref: implementation.unref || vi.fn(),
        ref: implementation.ref || vi.fn(),
        stdin: implementation.stdin || null,
        stdout: implementation.stdout || null,
        stderr: implementation.stderr || null,
        pid: implementation.pid || 1234,
        connected: implementation.connected || false,
        killed: implementation.killed || false,
        signalCode: implementation.signalCode || null,
        exitCode: implementation.exitCode || null,
        spawnfile: implementation.spawnfile || '',
        spawnargs: implementation.spawnargs || [],
        stdio: implementation.stdio || [null, null, null, null, null],
        channel: implementation.channel || undefined,
        // EventEmitter methods
        addListener: implementation.addListener || vi.fn().mockReturnThis(),
        emit: implementation.emit || vi.fn().mockReturnValue(true),
        on: implementation.on || vi.fn().mockReturnThis(),
        once: implementation.once || vi.fn().mockReturnThis(),
        prependListener: implementation.prependListener || vi.fn().mockReturnThis(),
        prependOnceListener: implementation.prependOnceListener || vi.fn().mockReturnThis(),
        removeListener: implementation.removeListener || vi.fn().mockReturnThis(),
        off: implementation.off || vi.fn().mockReturnThis(),
        removeAllListeners: implementation.removeAllListeners || vi.fn().mockReturnThis(),
        setMaxListeners: implementation.setMaxListeners || vi.fn().mockReturnThis(),
        getMaxListeners: implementation.getMaxListeners || vi.fn().mockReturnValue(10),
        listeners: implementation.listeners || vi.fn().mockReturnValue([]),
        rawListeners: implementation.rawListeners || vi.fn().mockReturnValue([]),
        listenerCount: implementation.listenerCount || vi.fn().mockReturnValue(0),
        eventNames: implementation.eventNames || vi.fn().mockReturnValue([]),
        // Symbol methods
        [Symbol.dispose]: implementation[Symbol.dispose] || vi.fn(),
    };
}
// Mock fetch globally
global.fetch = vi.fn();
const mockConfig = {
    getNoBrowser: () => false,
    getProxy: () => 'http://test.proxy.com:8080',
    isBrowserLaunchSuppressed: () => false,
};
describe('oauth2', () => {
    describe('with encrypted flag false', () => {
        let tempHomeDir;
        beforeEach(() => {
            process.env[FORCE_ENCRYPTED_FILE_ENV_VAR] = 'false';
            tempHomeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qwen-code-test-home-'));
            vi.spyOn(os, 'homedir').mockReturnValue(tempHomeDir);
        });
        afterEach(() => {
            fs.rmSync(tempHomeDir, { recursive: true, force: true });
            vi.clearAllMocks();
            resetOauthClientForTesting();
            vi.unstubAllEnvs();
        });
        it('should perform a web login', async () => {
            const mockAuthUrl = 'https://example.com/auth';
            const mockCode = 'test-code';
            const mockState = 'test-state';
            const mockTokens = {
                access_token: 'test-access-token',
                refresh_token: 'test-refresh-token',
            };
            const mockGenerateAuthUrl = vi.fn().mockReturnValue(mockAuthUrl);
            const mockGetToken = vi.fn().mockResolvedValue({ tokens: mockTokens });
            const mockSetCredentials = vi.fn();
            const mockGetAccessToken = vi
                .fn()
                .mockResolvedValue({ token: 'mock-access-token' });
            const mockOn = vi.fn();
            const mockOAuth2Client = {
                generateAuthUrl: mockGenerateAuthUrl,
                getToken: mockGetToken,
                setCredentials: mockSetCredentials,
                getAccessToken: mockGetAccessToken,
                on: mockOn,
                credentials: mockTokens,
            };
            vi.mocked(OAuth2Client).mockImplementation(() => mockOAuth2Client);
            vi.mocked(crypto.randomBytes).mockImplementation(() => Buffer.from(mockState, 'utf8'));
            vi.mocked(open).mockImplementation(async () => createChildProcessMock({
                kill: vi.fn(),
                send: vi.fn(),
                disconnect: vi.fn(),
                unref: vi.fn(),
                ref: vi.fn(),
                stdin: null,
                stdout: null,
                stderr: null,
                pid: 1234,
                connected: true,
                killed: false,
                signalCode: null,
                exitCode: null,
                spawnfile: '',
                spawnargs: [],
                stdio: [null, null, null, null, null],
                addListener: vi.fn(),
                emit: vi.fn(),
                on: vi.fn(),
                once: vi.fn(),
                prependListener: vi.fn(),
                prependOnceListener: vi.fn(),
                removeListener: vi.fn(),
                off: vi.fn(),
                removeAllListeners: vi.fn(),
                setMaxListeners: vi.fn(),
                getMaxListeners: vi.fn(),
                listeners: vi.fn(),
                rawListeners: vi.fn(),
                listenerCount: vi.fn(),
                eventNames: vi.fn(),
                channel: undefined,
                [Symbol.dispose]: vi.fn(),
            }));
            // Mock the UserInfo API response
            vi.mocked(global.fetch).mockResolvedValue(createResponseMock({
                ok: true,
                json: vi
                    .fn()
                    .mockResolvedValue({ email: 'test-google-account@gmail.com' }),
            }));
            let requestCallback = () => { };
            let serverListeningCallback;
            const serverListeningPromise = new Promise((resolve) => (serverListeningCallback = resolve));
            let capturedPort = 0;
            const mockHttpServerImplementation = {
                listen: vi.fn().mockImplementation(function (portOrCallback, hostnameOrCallback, backlogOrCallback, callback) {
                    // Handle different signatures for listen function
                    let actualCallback;
                    let actualPort;
                    let actualHostname;
                    let actualBacklog;
                    if (typeof portOrCallback === 'function') {
                        // Signature: listen(callback)
                        actualCallback = portOrCallback;
                    }
                    else if (typeof hostnameOrCallback === 'function') {
                        // Signature: listen(port, callback)
                        actualPort = portOrCallback;
                        actualCallback = hostnameOrCallback;
                    }
                    else if (typeof hostnameOrCallback === 'number' &&
                        typeof backlogOrCallback === 'function') {
                        // Signature: listen(port, backlog, callback) - check this before the general backlogOrCallback function check
                        actualPort = portOrCallback;
                        actualBacklog = hostnameOrCallback;
                        actualCallback = backlogOrCallback;
                    }
                    else if (typeof backlogOrCallback === 'function') {
                        // Signature: listen(port, hostname, callback)
                        actualPort = portOrCallback;
                        actualHostname = hostnameOrCallback;
                        actualCallback = backlogOrCallback;
                    }
                    else if (typeof callback === 'function') {
                        // Signature: listen(port, hostname, backlog, callback)
                        actualPort = portOrCallback;
                        actualHostname = hostnameOrCallback;
                        actualBacklog = backlogOrCallback;
                        actualCallback = callback;
                    }
                    capturedPort = actualPort || 0;
                    if (actualCallback)
                        actualCallback();
                    serverListeningCallback(undefined);
                    // Use the variables to avoid unused warnings
                    if (actualHostname !== undefined || actualBacklog !== undefined) {
                        // This is just to use the variables and avoid warnings
                    }
                    return this;
                }),
                close: vi.fn().mockImplementation(function (callback) {
                    if (callback)
                        callback();
                    return this;
                }),
                address: () => ({
                    port: capturedPort,
                    address: '127.0.0.1',
                    family: 'IPv4',
                }),
                setTimeout: vi.fn().mockReturnThis(),
                addListener: vi.fn().mockReturnThis(),
                emit: vi.fn().mockReturnValue(true),
                on: vi.fn().mockReturnThis(),
                once: vi.fn().mockReturnThis(),
                prependListener: vi.fn().mockReturnThis(),
                prependOnceListener: vi.fn().mockReturnThis(),
                removeListener: vi.fn().mockReturnThis(),
                off: vi.fn().mockReturnThis(),
                removeAllListeners: vi.fn().mockReturnThis(),
                setMaxListeners: vi.fn().mockReturnThis(),
                getMaxListeners: vi.fn().mockReturnValue(10),
                listeners: vi.fn().mockReturnValue([]),
                rawListeners: vi.fn().mockReturnValue([]),
                listenerCount: vi.fn().mockReturnValue(0),
                eventNames: vi.fn().mockReturnValue([]),
                maxHeadersCount: undefined,
                maxRequestsPerSocket: undefined,
                timeout: 120000,
                headersTimeout: 60000,
                requestTimeout: 300000,
                keepAliveTimeout: 5000,
                maxConnections: undefined,
                closeAllConnections: vi.fn().mockReturnThis(),
                closeIdleConnections: vi.fn().mockReturnThis(),
                getConnections: vi.fn(),
                ref: vi.fn().mockReturnThis(),
                unref: vi.fn().mockReturnThis(),
                connections: 0,
                listening: false,
                [Symbol.asyncDispose]: vi.fn(),
            };
            vi.mocked(http.createServer).mockImplementation(((options, cb) => {
                // Handle both signatures: createServer() and createServer(options)
                let actualListener = cb;
                if (typeof options === 'function') {
                    actualListener = options;
                    options = undefined;
                }
                if (actualListener)
                    requestCallback = actualListener;
                return createServerMock(mockHttpServerImplementation);
            }));
            const clientPromise = getOauthClient(AuthType.LOGIN_WITH_GOOGLE, mockConfig);
            // wait for server to start listening.
            await serverListeningPromise;
            const mockReq = {
                url: `/oauth2callback?code=${mockCode}&state=${mockState}`,
                headers: {},
                httpVersion: '1.1',
                method: 'GET',
                readable: true,
                socket: {},
                destroy: vi.fn(),
                on: vi.fn().mockReturnThis(),
                setEncoding: vi.fn(),
                setTimeout: vi.fn(),
                unpipe: vi.fn(),
                addListener: vi.fn().mockReturnThis(),
                emit: vi.fn().mockReturnValue(true),
                once: vi.fn().mockReturnThis(),
                prependListener: vi.fn().mockReturnThis(),
                prependOnceListener: vi.fn().mockReturnThis(),
                removeListener: vi.fn().mockReturnThis(),
                off: vi.fn().mockReturnThis(),
                removeAllListeners: vi.fn().mockReturnThis(),
                setMaxListeners: vi.fn().mockReturnThis(),
                getMaxListeners: vi.fn().mockReturnValue(10),
                listeners: vi.fn().mockReturnValue([]),
                rawListeners: vi.fn().mockReturnValue([]),
                listenerCount: vi.fn().mockReturnValue(0),
                eventNames: vi.fn().mockReturnValue([]),
                aborted: false,
                complete: true,
                connection: {},
                bytesRead: 0,
                rawHeaders: [],
                rawTrailers: [],
                trailers: {},
                readableDidRead: false,
                readableEncoding: null,
                readableEnded: false,
                readableFlowing: null,
                readableHighWaterMark: 0,
                readableLength: 0,
                readableObjectMode: false,
                destroyed: false,
                pipelineClose: false,
                pipelineAborted: false,
                httpVersionMajor: 1,
                httpVersionMinor: 1,
            };
            const mockRes = {
                writeHead: vi.fn().mockReturnThis(),
                end: vi.fn().mockReturnThis(),
                headersSent: false,
                writable: true,
                destroy: vi.fn().mockReturnThis(),
                on: vi.fn().mockReturnThis(),
                addListener: vi.fn().mockReturnThis(),
                emit: vi.fn().mockReturnValue(true),
                once: vi.fn().mockReturnThis(),
                prependListener: vi.fn().mockReturnThis(),
                prependOnceListener: vi.fn().mockReturnThis(),
                removeListener: vi.fn().mockReturnThis(),
                off: vi.fn().mockReturnThis(),
                removeAllListeners: vi.fn().mockReturnThis(),
                setMaxListeners: vi.fn().mockReturnThis(),
                getMaxListeners: vi.fn().mockReturnValue(10),
                listeners: vi.fn().mockReturnValue([]),
                rawListeners: vi.fn().mockReturnValue([]),
                listenerCount: vi.fn().mockReturnValue(0),
                eventNames: vi.fn().mockReturnValue([]),
                setHeader: vi.fn().mockReturnThis(),
                getHeader: vi.fn(),
                getHeaders: vi.fn().mockReturnValue({}),
                getHeaderNames: vi.fn().mockReturnValue([]),
                hasHeader: vi.fn().mockReturnValue(false),
                removeHeader: vi.fn(),
                addTrailers: vi.fn().mockReturnThis(),
                flushHeaders: vi.fn(),
                setTimeout: vi.fn().mockReturnThis(),
                socket: {},
                assignSocket: vi.fn(),
                detachSocket: vi.fn(),
                write: vi.fn().mockReturnValue(true),
                write100: vi.fn(),
                writeContinue: vi.fn(),
                writeProcessing: vi.fn(),
                appendHeader: vi.fn().mockReturnThis(),
                writableObjectMode: false,
                writableEnded: false,
                writableFinished: false,
                writableHighWaterMark: 0,
                writableLength: 0,
                writableNeedDrain: false,
                writableCorked: 0,
                writableDestroyed: false,
                destroyed: false,
                cork: vi.fn(),
                uncork: vi.fn(),
                setDefaultEncoding: vi.fn().mockReturnThis(),
                strictContentLength: false,
                req: {},
                chunkedEncoding: false,
                shouldKeepAlive: true,
                useChunkedEncodingByDefault: true,
                sendDate: true,
                finished: false,
                headers: {},
                connection: {},
                _header: null,
                _headers: null,
                _headerNames: null,
                _removedHeader: null,
            };
            await requestCallback(mockReq, mockRes);
            const client = await clientPromise;
            expect(client).toBe(mockOAuth2Client);
            expect(open).toHaveBeenCalledWith(mockAuthUrl);
            expect(mockGetToken).toHaveBeenCalledWith({
                code: mockCode,
                redirect_uri: `http://localhost:${capturedPort}/oauth2callback`,
            });
            expect(mockSetCredentials).toHaveBeenCalledWith(mockTokens);
            // Verify Google Account was cached
            const googleAccountPath = path.join(tempHomeDir, QWEN_DIR, 'google_accounts.json');
            expect(fs.existsSync(googleAccountPath)).toBe(true);
            const cachedGoogleAccount = fs.readFileSync(googleAccountPath, 'utf-8');
            expect(JSON.parse(cachedGoogleAccount)).toEqual({
                active: 'test-google-account@gmail.com',
                old: [],
            });
            // Verify the getCachedGoogleAccount function works
            const userAccountManager = new UserAccountManager();
            expect(userAccountManager.getCachedGoogleAccount()).toBe('test-google-account@gmail.com');
        });
        it('should perform login with user code', async () => {
            const mockConfigWithNoBrowser = {
                getNoBrowser: () => true,
                getProxy: () => 'http://test.proxy.com:8080',
                isBrowserLaunchSuppressed: () => true,
            };
            const mockCodeVerifier = {
                codeChallenge: 'test-challenge',
                codeVerifier: 'test-verifier',
            };
            const mockAuthUrl = 'https://example.com/auth-user-code';
            const mockCode = 'test-user-code';
            const mockTokens = {
                access_token: 'test-access-token-user-code',
                refresh_token: 'test-refresh-token-user-code',
            };
            const mockGenerateAuthUrl = vi.fn().mockReturnValue(mockAuthUrl);
            const mockGetToken = vi.fn().mockResolvedValue({ tokens: mockTokens });
            const mockSetCredentials = vi.fn();
            const mockGenerateCodeVerifierAsync = vi
                .fn()
                .mockResolvedValue(mockCodeVerifier);
            const mockOAuth2Client = {
                generateAuthUrl: mockGenerateAuthUrl,
                getToken: mockGetToken,
                setCredentials: mockSetCredentials,
                generateCodeVerifierAsync: mockGenerateCodeVerifierAsync,
                on: vi.fn(),
            };
            vi.mocked(OAuth2Client).mockImplementation(() => mockOAuth2Client);
            const mockReadlineImplementation = {
                question: vi.fn((query, callbackOrOptions, callback) => {
                    if (typeof callbackOrOptions === 'function') {
                        // Signature: question(query: string, callback: (answer: string) => void): void
                        callbackOrOptions(mockCode);
                        return undefined;
                    }
                    else if (callback && typeof callback === 'function') {
                        // Signature: question(query: string, options: Abortable, callback: (answer: string) => void): void
                        callback(mockCode);
                        return undefined;
                    }
                    return undefined;
                }),
                close: vi.fn(),
                on: vi.fn().mockReturnThis(),
                addListener: vi.fn().mockReturnThis(),
                emit: vi.fn().mockReturnValue(true),
                once: vi.fn().mockReturnThis(),
                prependListener: vi.fn().mockReturnThis(),
                prependOnceListener: vi.fn().mockReturnThis(),
                removeListener: vi.fn().mockReturnThis(),
                off: vi.fn().mockReturnThis(),
                removeAllListeners: vi.fn().mockReturnThis(),
                setMaxListeners: vi.fn().mockReturnThis(),
                getMaxListeners: vi.fn().mockReturnValue(10),
                listeners: vi.fn().mockReturnValue([]),
                rawListeners: vi.fn().mockReturnValue([]),
                listenerCount: vi.fn().mockReturnValue(0),
                eventNames: vi.fn().mockReturnValue([]),
                terminal: true,
                line: '',
                cursor: 0,
            };
            vi.mocked(readline.createInterface).mockReturnValue(createReadlineInterfaceMock(mockReadlineImplementation));
            const consoleLogSpy = vi
                .spyOn(console, 'log')
                .mockImplementation(() => { });
            const client = await getOauthClient(AuthType.LOGIN_WITH_GOOGLE, mockConfigWithNoBrowser);
            expect(client).toBe(mockOAuth2Client);
            // Verify the auth flow
            expect(mockGenerateCodeVerifierAsync).toHaveBeenCalled();
            expect(mockGenerateAuthUrl).toHaveBeenCalled();
            expect(consoleLogSpy).toHaveBeenCalledWith(expect.stringContaining(mockAuthUrl));
            expect(mockReadlineImplementation.question).toHaveBeenCalledWith('Enter the authorization code: ', expect.any(Function));
            expect(mockGetToken).toHaveBeenCalledWith({
                code: mockCode,
                codeVerifier: mockCodeVerifier.codeVerifier,
                redirect_uri: 'https://codeassist.google.com/authcode',
            });
            expect(mockSetCredentials).toHaveBeenCalledWith(mockTokens);
            consoleLogSpy.mockRestore();
        });
        describe('in Cloud Shell', () => {
            let mockGetAccessToken;
            let mockComputeClient;
            beforeEach(() => {
                mockGetAccessToken = vi.fn();
                mockGetAccessToken.mockResolvedValue({ token: 'test-access-token' });
                mockComputeClient = {
                    credentials: { refresh_token: 'test-refresh-token' },
                    getAccessToken: mockGetAccessToken,
                    request: vi.fn(),
                    revokeCredentials: vi.fn(),
                    refreshAccessToken: vi.fn(),
                    getFederatedSignonCerts: vi.fn(),
                    getIapPublicKeys: vi.fn(),
                    verifyIdToken: vi.fn(),
                    verifySignedJwtWithCerts: vi.fn(),
                    verifySignedJwtWithCertsAsync: vi.fn(),
                    createAuthUrl: vi.fn(),
                    generateCodeVerifier: vi.fn(),
                    generateCodeVerifierAsync: vi.fn(),
                    getTokenInfo: vi.fn(),
                    hasScopes: vi.fn(),
                    on: vi.fn(),
                    authorize: vi.fn(),
                    obtainAccessToken: vi.fn(),
                    fetchIdToken: vi.fn(),
                };
                vi.mocked(Compute).mockImplementation(() => mockComputeClient);
            });
            it('should attempt to load cached credentials first', async () => {
                const cachedCreds = { refresh_token: 'cached-token' };
                const credsPath = path.join(tempHomeDir, '.qwen', 'oauth_creds.json');
                await fs.promises.mkdir(path.dirname(credsPath), { recursive: true });
                await fs.promises.writeFile(credsPath, JSON.stringify(cachedCreds));
                const mockClient = {
                    setCredentials: vi.fn(),
                    getAccessToken: vi.fn().mockResolvedValue({ token: 'test-token' }),
                    getTokenInfo: vi.fn().mockResolvedValue({}),
                    on: vi.fn(),
                    credentials: null,
                    generateAuthUrl: vi.fn(),
                    getToken: vi.fn(),
                    generateCodeVerifierAsync: vi.fn(),
                };
                // Mock the new OAuth2Client() inside the function
                vi.mocked(OAuth2Client).mockImplementation(() => mockClient);
                await getOauthClient(AuthType.LOGIN_WITH_GOOGLE, mockConfig);
                expect(mockClient.setCredentials).toHaveBeenCalledWith(cachedCreds);
                expect(mockClient.getAccessToken).toHaveBeenCalled();
                expect(mockClient.getTokenInfo).toHaveBeenCalled();
                expect(Compute).not.toHaveBeenCalled(); // Should not fetch new client if cache is valid
            });
            it('should use Compute to get a client if no cached credentials exist', async () => {
                await getOauthClient(AuthType.CLOUD_SHELL, mockConfig);
                expect(Compute).toHaveBeenCalledWith({});
                expect(mockGetAccessToken).toHaveBeenCalled();
            });
            it('should not cache the credentials after fetching them via ADC', async () => {
                const newCredentials = { refresh_token: 'new-adc-token' };
                mockComputeClient.credentials = newCredentials;
                mockGetAccessToken.mockResolvedValue({ token: 'new-adc-token' });
                await getOauthClient(AuthType.CLOUD_SHELL, mockConfig);
                const credsPath = path.join(tempHomeDir, '.qwen', 'oauth_creds.json');
                expect(fs.existsSync(credsPath)).toBe(false);
            });
            it('should return the Compute client on successful ADC authentication', async () => {
                const client = await getOauthClient(AuthType.CLOUD_SHELL, mockConfig);
                expect(client).toBe(mockComputeClient);
            });
            it('should throw an error if ADC fails', async () => {
                const testError = new Error('ADC Failed');
                mockGetAccessToken.mockRejectedValue(testError);
                await expect(getOauthClient(AuthType.CLOUD_SHELL, mockConfig)).rejects.toThrow('Could not authenticate using Cloud Shell credentials. Please select a different authentication method or ensure you are in a properly configured environment. Error: ADC Failed');
            });
        });
        describe('credential loading order', () => {
            it('should prioritize default cached credentials over GOOGLE_APPLICATION_CREDENTIALS', async () => {
                // Setup default cached credentials
                const defaultCreds = { refresh_token: 'default-cached-token' };
                const defaultCredsPath = path.join(tempHomeDir, '.qwen', 'oauth_creds.json');
                await fs.promises.mkdir(path.dirname(defaultCredsPath), {
                    recursive: true,
                });
                await fs.promises.writeFile(defaultCredsPath, JSON.stringify(defaultCreds));
                // Setup credentials via environment variable
                const envCreds = { refresh_token: 'env-var-token' };
                const envCredsPath = path.join(tempHomeDir, 'env_creds.json');
                await fs.promises.writeFile(envCredsPath, JSON.stringify(envCreds));
                vi.stubEnv('GOOGLE_APPLICATION_CREDENTIALS', envCredsPath);
                const mockClient = {
                    setCredentials: vi.fn(),
                    getAccessToken: vi.fn().mockResolvedValue({ token: 'test-token' }),
                    getTokenInfo: vi.fn().mockResolvedValue({}),
                    on: vi.fn(),
                };
                vi.mocked(OAuth2Client).mockImplementation(() => mockClient);
                await getOauthClient(AuthType.LOGIN_WITH_GOOGLE, mockConfig);
                // Assert the correct credentials were used
                expect(mockClient.setCredentials).toHaveBeenCalledWith(defaultCreds);
                expect(mockClient.setCredentials).not.toHaveBeenCalledWith(envCreds);
            });
            it('should fall back to GOOGLE_APPLICATION_CREDENTIALS if default cache is missing', async () => {
                // Setup credentials via environment variable
                const envCreds = { refresh_token: 'env-var-token' };
                const envCredsPath = path.join(tempHomeDir, 'env_creds.json');
                await fs.promises.writeFile(envCredsPath, JSON.stringify(envCreds));
                vi.stubEnv('GOOGLE_APPLICATION_CREDENTIALS', envCredsPath);
                const mockClient = {
                    setCredentials: vi.fn(),
                    getAccessToken: vi.fn().mockResolvedValue({ token: 'test-token' }),
                    getTokenInfo: vi.fn().mockResolvedValue({}),
                    on: vi.fn(),
                };
                vi.mocked(OAuth2Client).mockImplementation(() => mockClient);
                await getOauthClient(AuthType.LOGIN_WITH_GOOGLE, mockConfig);
                // Assert the correct credentials were used
                expect(mockClient.setCredentials).toHaveBeenCalledWith(envCreds);
            });
        });
        describe('with GCP environment variables', () => {
            it('should use GOOGLE_CLOUD_ACCESS_TOKEN when GOOGLE_GENAI_USE_GCA is true', async () => {
                vi.stubEnv('GOOGLE_GENAI_USE_GCA', 'true');
                vi.stubEnv('GOOGLE_CLOUD_ACCESS_TOKEN', 'gcp-access-token');
                const mockSetCredentials = vi.fn();
                const mockGetAccessToken = vi
                    .fn()
                    .mockResolvedValue({ token: 'gcp-access-token' });
                const mockOAuth2Client = {
                    setCredentials: mockSetCredentials,
                    getAccessToken: mockGetAccessToken,
                    on: vi.fn(),
                    credentials: null,
                    generateAuthUrl: vi.fn(),
                    getToken: vi.fn(),
                    generateCodeVerifierAsync: vi.fn(),
                    getTokenInfo: vi.fn(),
                };
                vi.mocked(OAuth2Client).mockImplementation(() => mockOAuth2Client);
                // Mock the UserInfo API response for fetchAndCacheUserInfo
                vi.mocked(global.fetch).mockResolvedValue(createResponseMock({
                    ok: true,
                    json: vi
                        .fn()
                        .mockResolvedValue({ email: 'test-gcp-account@gmail.com' }),
                }));
                const client = await getOauthClient(AuthType.LOGIN_WITH_GOOGLE, mockConfig);
                expect(client).toBe(mockOAuth2Client);
                expect(mockSetCredentials).toHaveBeenCalledWith({
                    access_token: 'gcp-access-token',
                });
                // Verify fetchAndCacheUserInfo was effectively called
                expect(mockGetAccessToken).toHaveBeenCalled();
                expect(global.fetch).toHaveBeenCalledWith('https://www.googleapis.com/oauth2/v2/userinfo', {
                    headers: {
                        Authorization: 'Bearer gcp-access-token',
                    },
                });
                // Verify Google Account was cached
                const googleAccountPath = path.join(tempHomeDir, '.qwen', 'google_accounts.json');
                const cachedContent = fs.readFileSync(googleAccountPath, 'utf-8');
                expect(JSON.parse(cachedContent)).toEqual({
                    active: 'test-gcp-account@gmail.com',
                    old: [],
                });
            });
            it('should not use GCP token if GOOGLE_CLOUD_ACCESS_TOKEN is not set', async () => {
                vi.stubEnv('GOOGLE_GENAI_USE_GCA', 'true');
                const mockSetCredentials = vi.fn();
                const mockGetAccessToken = vi
                    .fn()
                    .mockResolvedValue({ token: 'cached-access-token' });
                const mockGetTokenInfo = vi.fn().mockResolvedValue({});
                const mockOAuth2Client = {
                    setCredentials: mockSetCredentials,
                    getAccessToken: mockGetAccessToken,
                    getTokenInfo: mockGetTokenInfo,
                    on: vi.fn(),
                    credentials: null,
                    generateAuthUrl: vi.fn(),
                    getToken: vi.fn(),
                    generateCodeVerifierAsync: vi.fn(),
                };
                vi.mocked(OAuth2Client).mockImplementation(() => mockOAuth2Client);
                // Make it fall through to cached credentials path
                const cachedCreds = { refresh_token: 'cached-token' };
                const credsPath = path.join(tempHomeDir, '.qwen', 'oauth_creds.json');
                await fs.promises.mkdir(path.dirname(credsPath), { recursive: true });
                await fs.promises.writeFile(credsPath, JSON.stringify(cachedCreds));
                await getOauthClient(AuthType.LOGIN_WITH_GOOGLE, mockConfig);
                // It should be called with the cached credentials, not the GCP access token.
                expect(mockSetCredentials).toHaveBeenCalledTimes(1);
                expect(mockSetCredentials).toHaveBeenCalledWith(cachedCreds);
            });
            it('should not use GCP token if GOOGLE_GENAI_USE_GCA is not set', async () => {
                vi.stubEnv('GOOGLE_CLOUD_ACCESS_TOKEN', 'gcp-access-token');
                const mockSetCredentials = vi.fn();
                const mockGetAccessToken = vi
                    .fn()
                    .mockResolvedValue({ token: 'cached-access-token' });
                const mockGetTokenInfo = vi.fn().mockResolvedValue({});
                const mockOAuth2Client = {
                    setCredentials: mockSetCredentials,
                    getAccessToken: mockGetAccessToken,
                    getTokenInfo: mockGetTokenInfo,
                    on: vi.fn(),
                    credentials: null,
                    generateAuthUrl: vi.fn(),
                    getToken: vi.fn(),
                    generateCodeVerifierAsync: vi.fn(),
                };
                vi.mocked(OAuth2Client).mockImplementation(() => mockOAuth2Client);
                // Make it fall through to cached credentials path
                const cachedCreds = { refresh_token: 'cached-token' };
                const credsPath = path.join(tempHomeDir, '.qwen', 'oauth_creds.json');
                await fs.promises.mkdir(path.dirname(credsPath), { recursive: true });
                await fs.promises.writeFile(credsPath, JSON.stringify(cachedCreds));
                await getOauthClient(AuthType.LOGIN_WITH_GOOGLE, mockConfig);
                // It should be called with the cached credentials, not the GCP access token.
                expect(mockSetCredentials).toHaveBeenCalledTimes(1);
                expect(mockSetCredentials).toHaveBeenCalledWith(cachedCreds);
            });
        });
        describe('error handling', () => {
            it('should handle browser launch failure with FatalAuthenticationError', async () => {
                const mockError = new Error('Browser launch failed');
                vi.mocked(open).mockRejectedValue(mockError);
                const mockOAuth2Client = {
                    generateAuthUrl: vi.fn().mockReturnValue('https://example.com/auth'),
                    on: vi.fn(),
                    credentials: null,
                    getToken: vi.fn(),
                    setCredentials: vi.fn(),
                    getAccessToken: vi.fn(),
                    generateCodeVerifierAsync: vi.fn(),
                    getTokenInfo: vi.fn(),
                };
                vi.mocked(OAuth2Client).mockImplementation(() => mockOAuth2Client);
                await expect(getOauthClient(AuthType.LOGIN_WITH_GOOGLE, mockConfig)).rejects.toThrow('Failed to open browser: Browser launch failed');
            });
            it('should handle authentication timeout with proper error message', async () => {
                const mockAuthUrl = 'https://example.com/auth';
                const mockOAuth2Client = {
                    generateAuthUrl: vi.fn().mockReturnValue(mockAuthUrl),
                    on: vi.fn(),
                    credentials: null,
                    getToken: vi.fn(),
                    setCredentials: vi.fn(),
                    getAccessToken: vi.fn(),
                    generateCodeVerifierAsync: vi.fn(),
                    getTokenInfo: vi.fn(),
                };
                vi.mocked(OAuth2Client).mockImplementation(() => mockOAuth2Client);
                vi.mocked(open).mockImplementation(async () => ({
                    kill: vi.fn(),
                    send: vi.fn(),
                    disconnect: vi.fn(),
                    unref: vi.fn(),
                    ref: vi.fn(),
                    stdin: null,
                    stdout: null,
                    stderr: null,
                    pid: 1234,
                    connected: true,
                    killed: false,
                    signalCode: null,
                    exitCode: null,
                    spawnfile: '',
                    spawnargs: [],
                }));
                const mockHttpServerImplementation = {
                    listen: vi.fn(),
                    close: vi.fn(),
                    address: () => ({ port: 3000, address: '127.0.0.1', family: 'IPv4' }),
                    setTimeout: vi.fn().mockReturnThis(),
                    addListener: vi.fn().mockReturnThis(),
                    emit: vi.fn().mockReturnValue(true),
                    on: vi.fn().mockReturnThis(),
                    once: vi.fn().mockReturnThis(),
                    prependListener: vi.fn().mockReturnThis(),
                    prependOnceListener: vi.fn().mockReturnThis(),
                    removeListener: vi.fn().mockReturnThis(),
                    off: vi.fn().mockReturnThis(),
                    removeAllListeners: vi.fn().mockReturnThis(),
                    setMaxListeners: vi.fn().mockReturnThis(),
                    getMaxListeners: vi.fn().mockReturnValue(10),
                    listeners: vi.fn().mockReturnValue([]),
                    rawListeners: vi.fn().mockReturnValue([]),
                    listenerCount: vi.fn().mockReturnValue(0),
                    eventNames: vi.fn().mockReturnValue([]),
                };
                vi.mocked(http.createServer).mockImplementation(((options, _cb) => {
                    // Handle both signatures: createServer() and createServer(options)
                    let actualListener = _cb;
                    if (typeof options === 'function') {
                        actualListener = options;
                        options = undefined;
                    }
                    if (actualListener) {
                        /* Use the listener */
                    }
                    return createServerMock(mockHttpServerImplementation);
                }));
                // Mock setTimeout to trigger timeout immediately
                const originalSetTimeout = global.setTimeout;
                global.setTimeout = vi.fn((callback) => (callback(), {}));
                await expect(getOauthClient(AuthType.LOGIN_WITH_GOOGLE, mockConfig)).rejects.toThrow('Authentication timed out after 5 minutes. The browser tab may have gotten stuck in a loading state. Please try again or use NO_BROWSER=true for manual authentication.');
                global.setTimeout = originalSetTimeout;
            });
            it('should handle OAuth callback errors with descriptive messages', async () => {
                const mockAuthUrl = 'https://example.com/auth';
                const mockOAuth2Client = {
                    generateAuthUrl: vi.fn().mockReturnValue(mockAuthUrl),
                    on: vi.fn(),
                };
                vi.mocked(OAuth2Client).mockImplementation(() => mockOAuth2Client);
                vi.mocked(open).mockImplementation(async () => ({
                    kill: vi.fn(),
                    send: vi.fn(),
                    disconnect: vi.fn(),
                    unref: vi.fn(),
                    ref: vi.fn(),
                    stdin: null,
                    stdout: null,
                    stderr: null,
                    pid: 1234,
                    connected: true,
                    killed: false,
                    signalCode: null,
                    exitCode: null,
                    spawnfile: '',
                    spawnargs: [],
                }));
                let requestCallback;
                let serverListeningCallback;
                const serverListeningPromise = new Promise((resolve) => (serverListeningCallback = resolve));
                const mockHttpServerImplementation = {
                    listen: vi.fn().mockImplementation(function (port, hostname, backlogOrCallback, callback) {
                        // Handle different signatures for listen function
                        let actualCallback;
                        let actualPort;
                        let actualHostname;
                        if (typeof port === 'function') {
                            // Signature: listen(callback)
                            actualCallback = port;
                        }
                        else if (typeof hostname === 'function') {
                            // Signature: listen(port, callback)
                            actualPort = port;
                            actualCallback = hostname;
                        }
                        else if (typeof backlogOrCallback === 'function') {
                            // Signature: listen(port, hostname, callback)
                            actualPort = port;
                            actualHostname = hostname;
                            actualCallback = backlogOrCallback;
                        }
                        else if (typeof callback === 'function') {
                            // Signature: listen(port, hostname, backlog, callback)
                            actualPort = port;
                            actualHostname = hostname;
                            actualCallback = callback;
                        }
                        if (actualCallback)
                            actualCallback();
                        serverListeningCallback(undefined);
                        // Use the variables to avoid unused warnings
                        if (actualPort !== undefined || actualHostname !== undefined) {
                            // This is just to use the variables and avoid warnings
                        }
                        return this;
                    }),
                    close: vi.fn(),
                    address: () => ({ port: 3000, address: '127.0.0.1', family: 'IPv4' }),
                    setTimeout: vi.fn().mockReturnThis(),
                    addListener: vi.fn().mockReturnThis(),
                    emit: vi.fn().mockReturnValue(true),
                    on: vi.fn().mockReturnThis(),
                    once: vi.fn().mockReturnThis(),
                    prependListener: vi.fn().mockReturnThis(),
                    prependOnceListener: vi.fn().mockReturnThis(),
                    removeListener: vi.fn().mockReturnThis(),
                    off: vi.fn().mockReturnThis(),
                    removeAllListeners: vi.fn().mockReturnThis(),
                    setMaxListeners: vi.fn().mockReturnThis(),
                    getMaxListeners: vi.fn().mockReturnValue(10),
                    listeners: vi.fn().mockReturnValue([]),
                    rawListeners: vi.fn().mockReturnValue([]),
                    listenerCount: vi.fn().mockReturnValue(0),
                    eventNames: vi.fn().mockReturnValue([]),
                };
                vi.mocked(http.createServer).mockImplementation(((options, cb) => {
                    // Handle both signatures: createServer() and createServer(options)
                    let actualListener = cb;
                    if (typeof options === 'function') {
                        actualListener = options;
                        options = undefined;
                    }
                    if (actualListener)
                        requestCallback = actualListener;
                    return createServerMock(mockHttpServerImplementation);
                }));
                const clientPromise = getOauthClient(AuthType.LOGIN_WITH_GOOGLE, mockConfig);
                await serverListeningPromise;
                // Test OAuth error with description
                const mockReq = {
                    url: '/oauth2callback?error=access_denied&error_description=User+denied+access',
                    headers: {},
                    httpVersion: '1.1',
                    method: 'GET',
                    readable: true,
                    socket: {},
                    destroy: vi.fn(),
                    on: vi.fn().mockReturnThis(),
                    setEncoding: vi.fn(),
                    setTimeout: vi.fn(),
                    unpipe: vi.fn(),
                    addListener: vi.fn().mockReturnThis(),
                    emit: vi.fn().mockReturnValue(true),
                    once: vi.fn().mockReturnThis(),
                    prependListener: vi.fn().mockReturnThis(),
                    prependOnceListener: vi.fn().mockReturnThis(),
                    removeListener: vi.fn().mockReturnThis(),
                    off: vi.fn().mockReturnThis(),
                    removeAllListeners: vi.fn().mockReturnThis(),
                    setMaxListeners: vi.fn().mockReturnThis(),
                    getMaxListeners: vi.fn().mockReturnValue(10),
                    listeners: vi.fn().mockReturnValue([]),
                    rawListeners: vi.fn().mockReturnValue([]),
                    listenerCount: vi.fn().mockReturnValue(0),
                    eventNames: vi.fn().mockReturnValue([]),
                    aborted: false,
                    complete: true,
                    connection: {},
                    bytesRead: 0,
                    rawHeaders: [],
                    rawTrailers: [],
                    trailers: {},
                    readableDidRead: false,
                    readableEncoding: null,
                    readableEnded: false,
                    readableFlowing: null,
                    readableHighWaterMark: 0,
                    readableLength: 0,
                    readableObjectMode: false,
                    destroyed: false,
                    pipelineClose: false,
                    pipelineAborted: false,
                    httpVersionMajor: 1,
                    httpVersionMinor: 1,
                };
                const mockRes = {
                    writeHead: vi.fn().mockReturnThis(),
                    end: vi.fn().mockReturnThis(),
                    headersSent: false,
                    writable: true,
                    destroy: vi.fn().mockReturnThis(),
                    on: vi.fn().mockReturnThis(),
                    addListener: vi.fn().mockReturnThis(),
                    emit: vi.fn().mockReturnValue(true),
                    once: vi.fn().mockReturnThis(),
                    prependListener: vi.fn().mockReturnThis(),
                    prependOnceListener: vi.fn().mockReturnThis(),
                    removeListener: vi.fn().mockReturnThis(),
                    off: vi.fn().mockReturnThis(),
                    removeAllListeners: vi.fn().mockReturnThis(),
                    setMaxListeners: vi.fn().mockReturnThis(),
                    getMaxListeners: vi.fn().mockReturnValue(10),
                    listeners: vi.fn().mockReturnValue([]),
                    rawListeners: vi.fn().mockReturnValue([]),
                    listenerCount: vi.fn().mockReturnValue(0),
                    eventNames: vi.fn().mockReturnValue([]),
                    setHeader: vi.fn().mockReturnThis(),
                    getHeader: vi.fn(),
                    getHeaders: vi.fn().mockReturnValue({}),
                    getHeaderNames: vi.fn().mockReturnValue([]),
                    hasHeader: vi.fn().mockReturnValue(false),
                    removeHeader: vi.fn(),
                    addTrailers: vi.fn().mockReturnThis(),
                    flushHeaders: vi.fn(),
                    setTimeout: vi.fn().mockReturnThis(),
                    socket: {},
                    assignSocket: vi.fn(),
                    detachSocket: vi.fn(),
                    write: vi.fn().mockReturnValue(true),
                    write100: vi.fn(),
                    writeContinue: vi.fn(),
                    writeProcessing: vi.fn(),
                    appendHeader: vi.fn().mockReturnThis(),
                    writableObjectMode: false,
                    writableEnded: false,
                    writableFinished: false,
                    writableHighWaterMark: 0,
                    writableLength: 0,
                    writableNeedDrain: false,
                    writableCorked: 0,
                    writableDestroyed: false,
                    destroyed: false,
                    cork: vi.fn(),
                    uncork: vi.fn(),
                    setDefaultEncoding: vi.fn().mockReturnThis(),
                    strictContentLength: false,
                    req: {},
                    chunkedEncoding: false,
                    shouldKeepAlive: true,
                    useChunkedEncodingByDefault: true,
                    sendDate: true,
                    finished: false,
                    headers: {},
                    connection: {},
                    _header: null,
                    _headers: null,
                    _headerNames: null,
                    _removedHeader: null,
                };
                await expect(async () => {
                    await requestCallback(mockReq, mockRes);
                    await clientPromise;
                }).rejects.toThrow('Google OAuth error: access_denied. User denied access');
            });
            it('should handle OAuth error without description', async () => {
                const mockAuthUrl = 'https://example.com/auth';
                const mockOAuth2Client = {
                    generateAuthUrl: vi.fn().mockReturnValue(mockAuthUrl),
                    on: vi.fn(),
                };
                vi.mocked(OAuth2Client).mockImplementation(() => mockOAuth2Client);
                vi.mocked(open).mockImplementation(async () => ({
                    kill: vi.fn(),
                    send: vi.fn(),
                    disconnect: vi.fn(),
                    unref: vi.fn(),
                    ref: vi.fn(),
                    stdin: null,
                    stdout: null,
                    stderr: null,
                    pid: 1234,
                    connected: true,
                    killed: false,
                    signalCode: null,
                    exitCode: null,
                    spawnfile: '',
                    spawnargs: [],
                }));
                let requestCallback;
                let serverListeningCallback;
                const serverListeningPromise = new Promise((resolve) => (serverListeningCallback = resolve));
                const mockHttpServerImplementation = {
                    listen: vi.fn().mockImplementation(function (port, hostname, backlogOrCallback, callback) {
                        // Handle different signatures for listen function
                        let actualCallback;
                        let actualPort;
                        let actualHostname;
                        if (typeof port === 'function') {
                            // Signature: listen(callback)
                            actualCallback = port;
                        }
                        else if (typeof hostname === 'function') {
                            // Signature: listen(port, callback)
                            actualPort = port;
                            actualCallback = hostname;
                        }
                        else if (typeof backlogOrCallback === 'function') {
                            // Signature: listen(port, hostname, callback)
                            actualPort = port;
                            actualHostname = hostname;
                            actualCallback = backlogOrCallback;
                        }
                        else if (typeof callback === 'function') {
                            // Signature: listen(port, hostname, backlog, callback)
                            actualPort = port;
                            actualHostname = hostname;
                            actualCallback = callback;
                        }
                        if (actualCallback)
                            actualCallback();
                        serverListeningCallback(undefined);
                        // Use the variables to avoid unused warnings
                        if (actualPort !== undefined || actualHostname !== undefined) {
                            // This is just to use the variables and avoid warnings
                        }
                        return this;
                    }),
                    close: vi.fn(),
                    address: () => ({ port: 3000, address: '127.0.0.1', family: 'IPv4' }),
                    setTimeout: vi.fn().mockReturnThis(),
                    addListener: vi.fn().mockReturnThis(),
                    emit: vi.fn().mockReturnValue(true),
                    on: vi.fn().mockReturnThis(),
                    once: vi.fn().mockReturnThis(),
                    prependListener: vi.fn().mockReturnThis(),
                    prependOnceListener: vi.fn().mockReturnThis(),
                    removeListener: vi.fn().mockReturnThis(),
                    off: vi.fn().mockReturnThis(),
                    removeAllListeners: vi.fn().mockReturnThis(),
                    setMaxListeners: vi.fn().mockReturnThis(),
                    getMaxListeners: vi.fn().mockReturnValue(10),
                    listeners: vi.fn().mockReturnValue([]),
                    rawListeners: vi.fn().mockReturnValue([]),
                    listenerCount: vi.fn().mockReturnValue(0),
                    eventNames: vi.fn().mockReturnValue([]),
                };
                vi.mocked(http.createServer).mockImplementation(((options, cb) => {
                    // Handle both signatures: createServer() and createServer(options)
                    let actualListener = cb;
                    if (typeof options === 'function') {
                        actualListener = options;
                        options = undefined;
                    }
                    if (actualListener)
                        requestCallback = actualListener;
                    return createServerMock(mockHttpServerImplementation);
                }));
                const clientPromise = getOauthClient(AuthType.LOGIN_WITH_GOOGLE, mockConfig);
                await serverListeningPromise;
                // Test OAuth error without description
                const mockReq = {
                    url: '/oauth2callback?error=server_error',
                    headers: {},
                    httpVersion: '1.1',
                    method: 'GET',
                    readable: true,
                    socket: {},
                    destroy: vi.fn(),
                    on: vi.fn().mockReturnThis(),
                    setEncoding: vi.fn(),
                    setTimeout: vi.fn(),
                    unpipe: vi.fn(),
                    addListener: vi.fn().mockReturnThis(),
                    emit: vi.fn().mockReturnValue(true),
                    once: vi.fn().mockReturnThis(),
                    prependListener: vi.fn().mockReturnThis(),
                    prependOnceListener: vi.fn().mockReturnThis(),
                    removeListener: vi.fn().mockReturnThis(),
                    off: vi.fn().mockReturnThis(),
                    removeAllListeners: vi.fn().mockReturnThis(),
                    setMaxListeners: vi.fn().mockReturnThis(),
                    getMaxListeners: vi.fn().mockReturnValue(10),
                    listeners: vi.fn().mockReturnValue([]),
                    rawListeners: vi.fn().mockReturnValue([]),
                    listenerCount: vi.fn().mockReturnValue(0),
                    eventNames: vi.fn().mockReturnValue([]),
                    aborted: false,
                    complete: true,
                    connection: {},
                    bytesRead: 0,
                    rawHeaders: [],
                    rawTrailers: [],
                    trailers: {},
                    readableDidRead: false,
                    readableEncoding: null,
                    readableEnded: false,
                    readableFlowing: null,
                    readableHighWaterMark: 0,
                    readableLength: 0,
                    readableObjectMode: false,
                    destroyed: false,
                    pipelineClose: false,
                    pipelineAborted: false,
                    httpVersionMajor: 1,
                    httpVersionMinor: 1,
                };
                const mockRes = {
                    writeHead: vi.fn().mockReturnThis(),
                    end: vi.fn().mockReturnThis(),
                    headersSent: false,
                    writable: true,
                    destroy: vi.fn().mockReturnThis(),
                    on: vi.fn().mockReturnThis(),
                    addListener: vi.fn().mockReturnThis(),
                    emit: vi.fn().mockReturnValue(true),
                    once: vi.fn().mockReturnThis(),
                    prependListener: vi.fn().mockReturnThis(),
                    prependOnceListener: vi.fn().mockReturnThis(),
                    removeListener: vi.fn().mockReturnThis(),
                    off: vi.fn().mockReturnThis(),
                    removeAllListeners: vi.fn().mockReturnThis(),
                    setMaxListeners: vi.fn().mockReturnThis(),
                    getMaxListeners: vi.fn().mockReturnValue(10),
                    listeners: vi.fn().mockReturnValue([]),
                    rawListeners: vi.fn().mockReturnValue([]),
                    listenerCount: vi.fn().mockReturnValue(0),
                    eventNames: vi.fn().mockReturnValue([]),
                    setHeader: vi.fn().mockReturnThis(),
                    getHeader: vi.fn(),
                    getHeaders: vi.fn().mockReturnValue({}),
                    getHeaderNames: vi.fn().mockReturnValue([]),
                    hasHeader: vi.fn().mockReturnValue(false),
                    removeHeader: vi.fn(),
                    addTrailers: vi.fn().mockReturnThis(),
                    flushHeaders: vi.fn(),
                    setTimeout: vi.fn().mockReturnThis(),
                    socket: {},
                    assignSocket: vi.fn(),
                    detachSocket: vi.fn(),
                    write: vi.fn().mockReturnValue(true),
                    write100: vi.fn(),
                    writeContinue: vi.fn(),
                    writeProcessing: vi.fn(),
                    appendHeader: vi.fn().mockReturnThis(),
                    writableObjectMode: false,
                    writableEnded: false,
                    writableFinished: false,
                    writableHighWaterMark: 0,
                    writableLength: 0,
                    writableNeedDrain: false,
                    writableCorked: 0,
                    writableDestroyed: false,
                    destroyed: false,
                    cork: vi.fn(),
                    uncork: vi.fn(),
                    setDefaultEncoding: vi.fn().mockReturnThis(),
                    strictContentLength: false,
                    req: {},
                    chunkedEncoding: false,
                    shouldKeepAlive: true,
                    useChunkedEncodingByDefault: true,
                    sendDate: true,
                    finished: false,
                    headers: {},
                    connection: {},
                    _header: null,
                    _headers: null,
                    _headerNames: null,
                    _removedHeader: null,
                };
                await expect(async () => {
                    await requestCallback(mockReq, mockRes);
                    await clientPromise;
                }).rejects.toThrow('Google OAuth error: server_error. No additional details provided');
            });
            it('should handle token exchange failure with descriptive error', async () => {
                const mockAuthUrl = 'https://example.com/auth';
                const mockCode = 'test-code';
                const mockState = 'test-state';
                const mockOAuth2Client = {
                    generateAuthUrl: vi.fn().mockReturnValue(mockAuthUrl),
                    getToken: vi
                        .fn()
                        .mockRejectedValue(new Error('Token exchange failed')),
                    on: vi.fn(),
                };
                vi.mocked(OAuth2Client).mockImplementation(() => mockOAuth2Client);
                vi.mocked(crypto.randomBytes).mockImplementation(() => Buffer.from(mockState, 'utf8'));
                vi.mocked(open).mockImplementation(async () => ({
                    kill: vi.fn(),
                    send: vi.fn(),
                    disconnect: vi.fn(),
                    unref: vi.fn(),
                    ref: vi.fn(),
                    stdin: null,
                    stdout: null,
                    stderr: null,
                    pid: 1234,
                    connected: true,
                    killed: false,
                    signalCode: null,
                    exitCode: null,
                    spawnfile: '',
                    spawnargs: [],
                }));
                let requestCallback;
                let serverListeningCallback;
                const serverListeningPromise = new Promise((resolve) => (serverListeningCallback = resolve));
                const mockHttpServerImplementation = {
                    listen: vi.fn().mockImplementation(function (port, hostname, backlogOrCallback, callback) {
                        // Handle different signatures for listen function
                        let actualCallback;
                        let actualPort;
                        let actualHostname;
                        if (typeof port === 'function') {
                            // Signature: listen(callback)
                            actualCallback = port;
                        }
                        else if (typeof hostname === 'function') {
                            // Signature: listen(port, callback)
                            actualPort = port;
                            actualCallback = hostname;
                        }
                        else if (typeof backlogOrCallback === 'function') {
                            // Signature: listen(port, hostname, callback)
                            actualPort = port;
                            actualHostname = hostname;
                            actualCallback = backlogOrCallback;
                        }
                        else if (typeof callback === 'function') {
                            // Signature: listen(port, hostname, backlog, callback)
                            actualPort = port;
                            actualHostname = hostname;
                            actualCallback = callback;
                        }
                        if (actualCallback)
                            actualCallback();
                        serverListeningCallback(undefined);
                        // Use the variables to avoid unused warnings
                        if (actualPort !== undefined || actualHostname !== undefined) {
                            // This is just to use the variables and avoid warnings
                        }
                        return this;
                    }),
                    close: vi.fn(),
                    address: () => ({ port: 3000, address: '127.0.0.1', family: 'IPv4' }),
                    setTimeout: vi.fn().mockReturnThis(),
                    addListener: vi.fn().mockReturnThis(),
                    emit: vi.fn().mockReturnValue(true),
                    on: vi.fn().mockReturnThis(),
                    once: vi.fn().mockReturnThis(),
                    prependListener: vi.fn().mockReturnThis(),
                    prependOnceListener: vi.fn().mockReturnThis(),
                    removeListener: vi.fn().mockReturnThis(),
                    off: vi.fn().mockReturnThis(),
                    removeAllListeners: vi.fn().mockReturnThis(),
                    setMaxListeners: vi.fn().mockReturnThis(),
                    getMaxListeners: vi.fn().mockReturnValue(10),
                    listeners: vi.fn().mockReturnValue([]),
                    rawListeners: vi.fn().mockReturnValue([]),
                    listenerCount: vi.fn().mockReturnValue(0),
                    eventNames: vi.fn().mockReturnValue([]),
                };
                vi.mocked(http.createServer).mockImplementation(((options, cb) => {
                    // Handle both signatures: createServer() and createServer(options)
                    let actualListener = cb;
                    if (typeof options === 'function') {
                        actualListener = options;
                        options = undefined;
                    }
                    if (actualListener)
                        requestCallback = actualListener;
                    return createServerMock(mockHttpServerImplementation);
                }));
                const clientPromise = getOauthClient(AuthType.LOGIN_WITH_GOOGLE, mockConfig);
                await serverListeningPromise;
                const mockReq = {
                    url: `/oauth2callback?code=${mockCode}&state=${mockState}`,
                    headers: {},
                    httpVersion: '1.1',
                    method: 'GET',
                    readable: true,
                    socket: {},
                    destroy: vi.fn(),
                    on: vi.fn().mockReturnThis(),
                    setEncoding: vi.fn(),
                    setTimeout: vi.fn(),
                    unpipe: vi.fn(),
                    addListener: vi.fn().mockReturnThis(),
                    emit: vi.fn().mockReturnValue(true),
                    once: vi.fn().mockReturnThis(),
                    prependListener: vi.fn().mockReturnThis(),
                    prependOnceListener: vi.fn().mockReturnThis(),
                    removeListener: vi.fn().mockReturnThis(),
                    off: vi.fn().mockReturnThis(),
                    removeAllListeners: vi.fn().mockReturnThis(),
                    setMaxListeners: vi.fn().mockReturnThis(),
                    getMaxListeners: vi.fn().mockReturnValue(10),
                    listeners: vi.fn().mockReturnValue([]),
                    rawListeners: vi.fn().mockReturnValue([]),
                    listenerCount: vi.fn().mockReturnValue(0),
                    eventNames: vi.fn().mockReturnValue([]),
                    aborted: false,
                    complete: true,
                    connection: {},
                    bytesRead: 0,
                    rawHeaders: [],
                    rawTrailers: [],
                    trailers: {},
                    readableDidRead: false,
                    readableEncoding: null,
                    readableEnded: false,
                    readableFlowing: null,
                    readableHighWaterMark: 0,
                    readableLength: 0,
                    readableObjectMode: false,
                    destroyed: false,
                    pipelineClose: false,
                    pipelineAborted: false,
                    httpVersionMajor: 1,
                    httpVersionMinor: 1,
                };
                const mockRes = {
                    writeHead: vi.fn().mockReturnThis(),
                    end: vi.fn().mockReturnThis(),
                    headersSent: false,
                    writable: true,
                    destroy: vi.fn().mockReturnThis(),
                    on: vi.fn().mockReturnThis(),
                    addListener: vi.fn().mockReturnThis(),
                    emit: vi.fn().mockReturnValue(true),
                    once: vi.fn().mockReturnThis(),
                    prependListener: vi.fn().mockReturnThis(),
                    prependOnceListener: vi.fn().mockReturnThis(),
                    removeListener: vi.fn().mockReturnThis(),
                    off: vi.fn().mockReturnThis(),
                    removeAllListeners: vi.fn().mockReturnThis(),
                    setMaxListeners: vi.fn().mockReturnThis(),
                    getMaxListeners: vi.fn().mockReturnValue(10),
                    listeners: vi.fn().mockReturnValue([]),
                    rawListeners: vi.fn().mockReturnValue([]),
                    listenerCount: vi.fn().mockReturnValue(0),
                    eventNames: vi.fn().mockReturnValue([]),
                    setHeader: vi.fn().mockReturnThis(),
                    getHeader: vi.fn(),
                    getHeaders: vi.fn().mockReturnValue({}),
                    getHeaderNames: vi.fn().mockReturnValue([]),
                    hasHeader: vi.fn().mockReturnValue(false),
                    removeHeader: vi.fn(),
                    addTrailers: vi.fn().mockReturnThis(),
                    flushHeaders: vi.fn(),
                    setTimeout: vi.fn().mockReturnThis(),
                    socket: {},
                    assignSocket: vi.fn(),
                    detachSocket: vi.fn(),
                    write: vi.fn().mockReturnValue(true),
                    write100: vi.fn(),
                    writeContinue: vi.fn(),
                    writeProcessing: vi.fn(),
                    appendHeader: vi.fn().mockReturnThis(),
                    writableObjectMode: false,
                    writableEnded: false,
                    writableFinished: false,
                    writableHighWaterMark: 0,
                    writableLength: 0,
                    writableNeedDrain: false,
                    writableCorked: 0,
                    writableDestroyed: false,
                    destroyed: false,
                    cork: vi.fn(),
                    uncork: vi.fn(),
                    setDefaultEncoding: vi.fn().mockReturnThis(),
                    strictContentLength: false,
                    req: {},
                    chunkedEncoding: false,
                    shouldKeepAlive: true,
                    useChunkedEncodingByDefault: true,
                    sendDate: true,
                    finished: false,
                    headers: {},
                    connection: {},
                    _header: null,
                    _headers: null,
                    _headerNames: null,
                    _removedHeader: null,
                };
                await expect(async () => {
                    await requestCallback(mockReq, mockRes);
                    await clientPromise;
                }).rejects.toThrow('Failed to exchange authorization code for tokens: Token exchange failed');
            });
            it('should handle fetchAndCacheUserInfo failure gracefully', async () => {
                const mockAuthUrl = 'https://example.com/auth';
                const mockCode = 'test-code';
                const mockState = 'test-state';
                const mockTokens = {
                    access_token: 'test-access-token',
                    refresh_token: 'test-refresh-token',
                };
                const mockOAuth2Client = {
                    generateAuthUrl: vi.fn().mockReturnValue(mockAuthUrl),
                    getToken: vi.fn().mockResolvedValue({ tokens: mockTokens }),
                    setCredentials: vi.fn(),
                    getAccessToken: vi
                        .fn()
                        .mockResolvedValue({ token: 'test-access-token' }),
                    on: vi.fn(),
                };
                vi.mocked(OAuth2Client).mockImplementation(() => mockOAuth2Client);
                vi.mocked(crypto.randomBytes).mockImplementation(() => Buffer.from(mockState, 'utf8'));
                vi.mocked(open).mockImplementation(async () => ({
                    kill: vi.fn(),
                    send: vi.fn(),
                    disconnect: vi.fn(),
                    unref: vi.fn(),
                    ref: vi.fn(),
                    stdin: null,
                    stdout: null,
                    stderr: null,
                    pid: 1234,
                    connected: true,
                    killed: false,
                    signalCode: null,
                    exitCode: null,
                    spawnfile: '',
                    spawnargs: [],
                }));
                // Mock fetch to fail
                vi.mocked(global.fetch).mockResolvedValue(createResponseMock({
                    ok: false,
                    status: 500,
                    statusText: 'Internal Server Error',
                }));
                const consoleErrorSpy = vi
                    .spyOn(console, 'error')
                    .mockImplementation(() => { });
                let requestCallback;
                let serverListeningCallback;
                const serverListeningPromise = new Promise((resolve) => (serverListeningCallback = resolve));
                const mockHttpServerImplementation = {
                    listen: vi.fn().mockImplementation(function (port, hostname, backlogOrCallback, callback) {
                        // Handle different signatures for listen function
                        let actualCallback;
                        let actualPort;
                        let actualHostname;
                        if (typeof port === 'function') {
                            // Signature: listen(callback)
                            actualCallback = port;
                        }
                        else if (typeof hostname === 'function') {
                            // Signature: listen(port, callback)
                            actualPort = port;
                            actualCallback = hostname;
                        }
                        else if (typeof backlogOrCallback === 'function') {
                            // Signature: listen(port, hostname, callback)
                            actualPort = port;
                            actualHostname = hostname;
                            actualCallback = backlogOrCallback;
                        }
                        else if (typeof callback === 'function') {
                            // Signature: listen(port, hostname, backlog, callback)
                            actualPort = port;
                            actualHostname = hostname;
                            actualCallback = callback;
                        }
                        if (actualCallback)
                            actualCallback();
                        serverListeningCallback(undefined);
                        // Use the variables to avoid unused warnings
                        if (actualPort !== undefined || actualHostname !== undefined) {
                            // This is just to use the variables and avoid warnings
                        }
                        return this;
                    }),
                    close: vi.fn(),
                    address: () => ({ port: 3000, address: '127.0.0.1', family: 'IPv4' }),
                    setTimeout: vi.fn().mockReturnThis(),
                    addListener: vi.fn().mockReturnThis(),
                    emit: vi.fn().mockReturnValue(true),
                    on: vi.fn().mockReturnThis(),
                    once: vi.fn().mockReturnThis(),
                    prependListener: vi.fn().mockReturnThis(),
                    prependOnceListener: vi.fn().mockReturnThis(),
                    removeListener: vi.fn().mockReturnThis(),
                    off: vi.fn().mockReturnThis(),
                    removeAllListeners: vi.fn().mockReturnThis(),
                    setMaxListeners: vi.fn().mockReturnThis(),
                    getMaxListeners: vi.fn().mockReturnValue(10),
                    listeners: vi.fn().mockReturnValue([]),
                    rawListeners: vi.fn().mockReturnValue([]),
                    listenerCount: vi.fn().mockReturnValue(0),
                    eventNames: vi.fn().mockReturnValue([]),
                };
                vi.mocked(http.createServer).mockImplementation(((options, cb) => {
                    // Handle both signatures: createServer() and createServer(options)
                    let actualListener = cb;
                    if (typeof options === 'function') {
                        actualListener = options;
                        options = undefined;
                    }
                    if (actualListener)
                        requestCallback = actualListener;
                    return createServerMock(mockHttpServerImplementation);
                }));
                const clientPromise = getOauthClient(AuthType.LOGIN_WITH_GOOGLE, mockConfig);
                await serverListeningPromise;
                const mockReq = {
                    url: `/oauth2callback?code=${mockCode}&state=${mockState}`,
                    headers: {},
                    httpVersion: '1.1',
                    method: 'GET',
                    readable: true,
                    socket: {},
                    destroy: vi.fn(),
                    on: vi.fn().mockReturnThis(),
                    setEncoding: vi.fn(),
                    setTimeout: vi.fn(),
                    unpipe: vi.fn(),
                    addListener: vi.fn().mockReturnThis(),
                    emit: vi.fn().mockReturnValue(true),
                    once: vi.fn().mockReturnThis(),
                    prependListener: vi.fn().mockReturnThis(),
                    prependOnceListener: vi.fn().mockReturnThis(),
                    removeListener: vi.fn().mockReturnThis(),
                    off: vi.fn().mockReturnThis(),
                    removeAllListeners: vi.fn().mockReturnThis(),
                    setMaxListeners: vi.fn().mockReturnThis(),
                    getMaxListeners: vi.fn().mockReturnValue(10),
                    listeners: vi.fn().mockReturnValue([]),
                    rawListeners: vi.fn().mockReturnValue([]),
                    listenerCount: vi.fn().mockReturnValue(0),
                    eventNames: vi.fn().mockReturnValue([]),
                    aborted: false,
                    complete: true,
                    connection: {},
                    bytesRead: 0,
                    rawHeaders: [],
                    rawTrailers: [],
                    trailers: {},
                    readableDidRead: false,
                    readableEncoding: null,
                    readableEnded: false,
                    readableFlowing: null,
                    readableHighWaterMark: 0,
                    readableLength: 0,
                    readableObjectMode: false,
                    destroyed: false,
                    pipelineClose: false,
                    pipelineAborted: false,
                    httpVersionMajor: 1,
                    httpVersionMinor: 1,
                };
                const mockRes = {
                    writeHead: vi.fn().mockReturnThis(),
                    end: vi.fn().mockReturnThis(),
                    headersSent: false,
                    writable: true,
                    destroy: vi.fn().mockReturnThis(),
                    on: vi.fn().mockReturnThis(),
                    addListener: vi.fn().mockReturnThis(),
                    emit: vi.fn().mockReturnValue(true),
                    once: vi.fn().mockReturnThis(),
                    prependListener: vi.fn().mockReturnThis(),
                    prependOnceListener: vi.fn().mockReturnThis(),
                    removeListener: vi.fn().mockReturnThis(),
                    off: vi.fn().mockReturnThis(),
                    removeAllListeners: vi.fn().mockReturnThis(),
                    setMaxListeners: vi.fn().mockReturnThis(),
                    getMaxListeners: vi.fn().mockReturnValue(10),
                    listeners: vi.fn().mockReturnValue([]),
                    rawListeners: vi.fn().mockReturnValue([]),
                    listenerCount: vi.fn().mockReturnValue(0),
                    eventNames: vi.fn().mockReturnValue([]),
                    setHeader: vi.fn().mockReturnThis(),
                    getHeader: vi.fn(),
                    getHeaders: vi.fn().mockReturnValue({}),
                    getHeaderNames: vi.fn().mockReturnValue([]),
                    hasHeader: vi.fn().mockReturnValue(false),
                    removeHeader: vi.fn(),
                    addTrailers: vi.fn().mockReturnThis(),
                    flushHeaders: vi.fn(),
                    setTimeout: vi.fn().mockReturnThis(),
                    socket: {},
                    assignSocket: vi.fn(),
                    detachSocket: vi.fn(),
                    write: vi.fn().mockReturnValue(true),
                    write100: vi.fn(),
                    writeContinue: vi.fn(),
                    writeProcessing: vi.fn(),
                    appendHeader: vi.fn().mockReturnThis(),
                    writableObjectMode: false,
                    writableEnded: false,
                    writableFinished: false,
                    writableHighWaterMark: 0,
                    writableLength: 0,
                    writableNeedDrain: false,
                    writableCorked: 0,
                    writableDestroyed: false,
                    destroyed: false,
                    cork: vi.fn(),
                    uncork: vi.fn(),
                    setDefaultEncoding: vi.fn().mockReturnThis(),
                    strictContentLength: false,
                    req: {},
                    chunkedEncoding: false,
                    shouldKeepAlive: true,
                    useChunkedEncodingByDefault: true,
                    sendDate: true,
                    finished: false,
                    headers: {},
                    connection: {},
                    _header: null,
                    _headers: null,
                    _headerNames: null,
                    _removedHeader: null,
                };
                await requestCallback(mockReq, mockRes);
                const client = await clientPromise;
                // Authentication should succeed even if fetchAndCacheUserInfo fails
                expect(client).toBe(mockOAuth2Client);
                expect(consoleErrorSpy).toHaveBeenCalledWith('Failed to fetch user info:', 500, 'Internal Server Error');
                consoleErrorSpy.mockRestore();
            });
            it('should handle user code authentication failure with descriptive error', async () => {
                const mockConfigWithNoBrowser = {
                    getNoBrowser: () => true,
                    getProxy: () => 'http://test.proxy.com:8080',
                    isBrowserLaunchSuppressed: () => true,
                };
                const mockOAuth2Client = {
                    generateCodeVerifierAsync: vi.fn().mockResolvedValue({
                        codeChallenge: 'test-challenge',
                        codeVerifier: 'test-verifier',
                    }),
                    generateAuthUrl: vi.fn().mockReturnValue('https://example.com/auth'),
                    getToken: vi
                        .fn()
                        .mockRejectedValue(new Error('Invalid authorization code')),
                    on: vi.fn(),
                };
                vi.mocked(OAuth2Client).mockImplementation(() => mockOAuth2Client);
                const mockReadlineImplementation = {
                    question: vi.fn((query, callbackOrOptions, callback) => {
                        if (typeof callbackOrOptions === 'function') {
                            // Signature: question(query: string, callback: (answer: string) => void): void
                            callbackOrOptions('invalid-code');
                            return undefined;
                        }
                        else if (callback && typeof callback === 'function') {
                            // Signature: question(query: string, options: Abortable, callback: (answer: string) => void): void
                            callback('invalid-code');
                            return undefined;
                        }
                        return undefined;
                    }),
                    close: vi.fn(),
                    on: vi.fn().mockReturnThis(),
                    addListener: vi.fn().mockReturnThis(),
                    emit: vi.fn().mockReturnValue(true),
                    once: vi.fn().mockReturnThis(),
                    prependListener: vi.fn().mockReturnThis(),
                    prependOnceListener: vi.fn().mockReturnThis(),
                    removeListener: vi.fn().mockReturnThis(),
                    off: vi.fn().mockReturnThis(),
                    removeAllListeners: vi.fn().mockReturnThis(),
                    setMaxListeners: vi.fn().mockReturnThis(),
                    getMaxListeners: vi.fn().mockReturnValue(10),
                    listeners: vi.fn().mockReturnValue([]),
                    rawListeners: vi.fn().mockReturnValue([]),
                    listenerCount: vi.fn().mockReturnValue(0),
                    eventNames: vi.fn().mockReturnValue([]),
                    terminal: true,
                    line: '',
                    cursor: 0,
                };
                vi.mocked(readline.createInterface).mockReturnValue(createReadlineInterfaceMock(mockReadlineImplementation));
                const consoleLogSpy = vi
                    .spyOn(console, 'log')
                    .mockImplementation(() => { });
                const consoleErrorSpy = vi
                    .spyOn(console, 'error')
                    .mockImplementation(() => { });
                await expect(getOauthClient(AuthType.LOGIN_WITH_GOOGLE, mockConfigWithNoBrowser)).rejects.toThrow('Failed to authenticate with user code.');
                expect(consoleErrorSpy).toHaveBeenCalledWith('Failed to authenticate with authorization code:', 'Invalid authorization code');
                consoleLogSpy.mockRestore();
                consoleErrorSpy.mockRestore();
            });
        });
        describe('clearCachedCredentialFile', () => {
            it('should clear cached credentials and Google account', async () => {
                const cachedCreds = { refresh_token: 'cached-token' };
                const credsPath = path.join(tempHomeDir, '.qwen', 'oauth_creds.json');
                await fs.promises.mkdir(path.dirname(credsPath), { recursive: true });
                await fs.promises.writeFile(credsPath, JSON.stringify(cachedCreds));
                const googleAccountPath = path.join(tempHomeDir, '.qwen', 'google_accounts.json');
                const accountData = { active: 'test@example.com', old: [] };
                await fs.promises.writeFile(googleAccountPath, JSON.stringify(accountData));
                const userAccountManager = new UserAccountManager();
                expect(fs.existsSync(credsPath)).toBe(true);
                expect(fs.existsSync(googleAccountPath)).toBe(true);
                expect(userAccountManager.getCachedGoogleAccount()).toBe('test@example.com');
                await clearCachedCredentialFile();
                expect(fs.existsSync(credsPath)).toBe(false);
                expect(userAccountManager.getCachedGoogleAccount()).toBeNull();
                const updatedAccountData = JSON.parse(fs.readFileSync(googleAccountPath, 'utf-8'));
                expect(updatedAccountData.active).toBeNull();
                expect(updatedAccountData.old).toContain('test@example.com');
            });
        });
    });
    describe('with encrypted flag true', () => {
        let tempHomeDir;
        beforeEach(() => {
            process.env[FORCE_ENCRYPTED_FILE_ENV_VAR] = 'true';
            tempHomeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qwen-code-test-home-'));
            vi.mocked(os.homedir).mockReturnValue(tempHomeDir);
        });
        afterEach(() => {
            fs.rmSync(tempHomeDir, { recursive: true, force: true });
            vi.clearAllMocks();
            resetOauthClientForTesting();
            vi.unstubAllEnvs();
        });
        it('should save credentials using OAuthCredentialStorage during web login', async () => {
            const { OAuthCredentialStorage } = await import('./oauth-credential-storage.js');
            const mockAuthUrl = 'https://example.com/auth';
            const mockCode = 'test-code';
            const mockState = 'test-state';
            const mockTokens = {
                access_token: 'test-access-token',
                refresh_token: 'test-refresh-token',
            };
            let onTokensCallback = () => { };
            const mockOn = vi.fn((event, callback) => {
                if (event === 'tokens') {
                    onTokensCallback = callback;
                }
            });
            const mockGetToken = vi.fn().mockImplementation(async () => {
                onTokensCallback(mockTokens);
                return { tokens: mockTokens };
            });
            const mockOAuth2Client = {
                generateAuthUrl: vi.fn().mockReturnValue(mockAuthUrl),
                getToken: mockGetToken,
                setCredentials: vi.fn(),
                getAccessToken: vi
                    .fn()
                    .mockResolvedValue({ token: 'mock-access-token' }),
                on: mockOn,
                credentials: mockTokens,
            };
            vi.mocked(OAuth2Client).mockImplementation(() => mockOAuth2Client);
            vi.mocked(crypto.randomBytes).mockImplementation(() => Buffer.from(mockState, 'utf8'));
            vi.mocked(open).mockImplementation(async () => createChildProcessMock({
                kill: vi.fn(),
                send: vi.fn(),
                disconnect: vi.fn(),
                unref: vi.fn(),
                ref: vi.fn(),
                stdin: null,
                stdout: null,
                stderr: null,
                pid: 1234,
                connected: true,
                killed: false,
                signalCode: null,
                exitCode: null,
                spawnfile: '',
                spawnargs: [],
                stdio: [null, null, null, null, null],
                addListener: vi.fn(),
                emit: vi.fn(),
                on: vi.fn(),
                once: vi.fn(),
                prependListener: vi.fn(),
                prependOnceListener: vi.fn(),
                removeListener: vi.fn(),
                off: vi.fn(),
                removeAllListeners: vi.fn(),
                setMaxListeners: vi.fn(),
                getMaxListeners: vi.fn(),
                listeners: vi.fn(),
                rawListeners: vi.fn(),
                listenerCount: vi.fn(),
                eventNames: vi.fn(),
                channel: undefined,
                [Symbol.dispose]: vi.fn(),
            }));
            vi.mocked(global.fetch).mockResolvedValue(createResponseMock({
                ok: true,
                json: vi
                    .fn()
                    .mockResolvedValue({ email: 'test-google-account@gmail.com' }),
            }));
            let requestCallback;
            let serverListeningCallback;
            const serverListeningPromise = new Promise((resolve) => (serverListeningCallback = resolve));
            let capturedPort = 0;
            const mockHttpServerImplementation = {
                listen: vi.fn().mockImplementation(function (portOrCallback, hostnameOrCallback, backlogOrCallback, callback) {
                    // Handle different signatures for listen function
                    let actualCallback;
                    let actualPort;
                    let actualHostname;
                    let actualBacklog;
                    if (typeof portOrCallback === 'function') {
                        // Signature: listen(callback)
                        actualCallback = portOrCallback;
                    }
                    else if (typeof hostnameOrCallback === 'function') {
                        // Signature: listen(port, callback)
                        actualPort = portOrCallback;
                        actualCallback = hostnameOrCallback;
                    }
                    else if (typeof hostnameOrCallback === 'number' &&
                        typeof backlogOrCallback === 'function') {
                        // Signature: listen(port, backlog, callback) - check this before the general backlogOrCallback function check
                        actualPort = portOrCallback;
                        actualBacklog = hostnameOrCallback;
                        actualCallback = backlogOrCallback;
                    }
                    else if (typeof backlogOrCallback === 'function') {
                        // Signature: listen(port, hostname, callback)
                        actualPort = portOrCallback;
                        actualHostname = hostnameOrCallback;
                        actualCallback = backlogOrCallback;
                    }
                    else if (typeof callback === 'function') {
                        // Signature: listen(port, hostname, backlog, callback)
                        actualPort = portOrCallback;
                        actualHostname = hostnameOrCallback;
                        actualBacklog = backlogOrCallback;
                        actualCallback = callback;
                    }
                    capturedPort = actualPort || 0;
                    if (actualCallback)
                        actualCallback();
                    serverListeningCallback(undefined);
                    // Use the variables to avoid unused warnings
                    if (actualHostname !== undefined || actualBacklog !== undefined) {
                        // This is just to use the variables and avoid warnings
                    }
                    return this;
                }),
                close: vi.fn().mockImplementation(function (callback) {
                    if (callback)
                        callback();
                    return this;
                }),
                address: () => ({
                    port: capturedPort,
                    address: '127.0.0.1',
                    family: 'IPv4',
                }),
                setTimeout: vi.fn().mockReturnThis(),
                addListener: vi.fn().mockReturnThis(),
                emit: vi.fn().mockReturnValue(true),
                on: vi.fn().mockReturnThis(),
                once: vi.fn().mockReturnThis(),
                prependListener: vi.fn().mockReturnThis(),
                prependOnceListener: vi.fn().mockReturnThis(),
                removeListener: vi.fn().mockReturnThis(),
                off: vi.fn().mockReturnThis(),
                removeAllListeners: vi.fn().mockReturnThis(),
                setMaxListeners: vi.fn().mockReturnThis(),
                getMaxListeners: vi.fn().mockReturnValue(10),
                listeners: vi.fn().mockReturnValue([]),
                rawListeners: vi.fn().mockReturnValue([]),
                listenerCount: vi.fn().mockReturnValue(0),
                eventNames: vi.fn().mockReturnValue([]),
                maxHeadersCount: undefined,
                maxRequestsPerSocket: undefined,
                timeout: 120000,
                headersTimeout: 60000,
                requestTimeout: 300000,
                keepAliveTimeout: 5000,
                maxConnections: undefined,
                closeAllConnections: vi.fn().mockReturnThis(),
                closeIdleConnections: vi.fn().mockReturnThis(),
                getConnections: vi.fn(),
                ref: vi.fn().mockReturnThis(),
                unref: vi.fn().mockReturnThis(),
                connections: 0,
                listening: false,
                [Symbol.asyncDispose]: vi.fn(),
            };
            vi.mocked(http.createServer).mockImplementation(((options, cb) => {
                // Handle both signatures: createServer() and createServer(options)
                let actualListener = cb;
                if (typeof options === 'function') {
                    actualListener = options;
                    options = undefined;
                }
                if (actualListener)
                    requestCallback = actualListener;
                return createServerMock(mockHttpServerImplementation);
            }));
            const clientPromise = getOauthClient(AuthType.LOGIN_WITH_GOOGLE, mockConfig);
            await serverListeningPromise;
            const mockReq = {
                url: `/oauth2callback?code=${mockCode}&state=${mockState}`,
                headers: {},
                httpVersion: '1.1',
                method: 'GET',
                readable: true,
                socket: {},
                destroy: vi.fn(),
                on: vi.fn().mockReturnThis(),
                setEncoding: vi.fn(),
                setTimeout: vi.fn(),
                unpipe: vi.fn(),
                addListener: vi.fn().mockReturnThis(),
                emit: vi.fn().mockReturnValue(true),
                once: vi.fn().mockReturnThis(),
                prependListener: vi.fn().mockReturnThis(),
                prependOnceListener: vi.fn().mockReturnThis(),
                removeListener: vi.fn().mockReturnThis(),
                off: vi.fn().mockReturnThis(),
                removeAllListeners: vi.fn().mockReturnThis(),
                setMaxListeners: vi.fn().mockReturnThis(),
                getMaxListeners: vi.fn().mockReturnValue(10),
                listeners: vi.fn().mockReturnValue([]),
                rawListeners: vi.fn().mockReturnValue([]),
                listenerCount: vi.fn().mockReturnValue(0),
                eventNames: vi.fn().mockReturnValue([]),
                aborted: false,
                complete: true,
                connection: {},
                bytesRead: 0,
                rawHeaders: [],
                rawTrailers: [],
                trailers: {},
                readableDidRead: false,
                readableEncoding: null,
                readableEnded: false,
                readableFlowing: null,
                readableHighWaterMark: 0,
                readableLength: 0,
                readableObjectMode: false,
                destroyed: false,
                pipelineClose: false,
                pipelineAborted: false,
                httpVersionMajor: 1,
                httpVersionMinor: 1,
            };
            const mockRes = {
                writeHead: vi.fn().mockReturnThis(),
                end: vi.fn().mockReturnThis(),
                headersSent: false,
                writable: true,
                destroy: vi.fn().mockReturnThis(),
                on: vi.fn().mockReturnThis(),
                addListener: vi.fn().mockReturnThis(),
                emit: vi.fn().mockReturnValue(true),
                once: vi.fn().mockReturnThis(),
                prependListener: vi.fn().mockReturnThis(),
                prependOnceListener: vi.fn().mockReturnThis(),
                removeListener: vi.fn().mockReturnThis(),
                off: vi.fn().mockReturnThis(),
                removeAllListeners: vi.fn().mockReturnThis(),
                setMaxListeners: vi.fn().mockReturnThis(),
                getMaxListeners: vi.fn().mockReturnValue(10),
                listeners: vi.fn().mockReturnValue([]),
                rawListeners: vi.fn().mockReturnValue([]),
                listenerCount: vi.fn().mockReturnValue(0),
                eventNames: vi.fn().mockReturnValue([]),
                setHeader: vi.fn().mockReturnThis(),
                getHeader: vi.fn(),
                getHeaders: vi.fn().mockReturnValue({}),
                getHeaderNames: vi.fn().mockReturnValue([]),
                hasHeader: vi.fn().mockReturnValue(false),
                removeHeader: vi.fn(),
                addTrailers: vi.fn().mockReturnThis(),
                flushHeaders: vi.fn(),
                setTimeout: vi.fn().mockReturnThis(),
                socket: {},
                assignSocket: vi.fn(),
                detachSocket: vi.fn(),
                write: vi.fn().mockReturnValue(true),
                write100: vi.fn(),
                writeContinue: vi.fn(),
                writeProcessing: vi.fn(),
                appendHeader: vi.fn().mockReturnThis(),
                writableObjectMode: false,
                writableEnded: false,
                writableFinished: false,
                writableHighWaterMark: 0,
                writableLength: 0,
                writableNeedDrain: false,
                writableCorked: 0,
                writableDestroyed: false,
                destroyed: false,
                cork: vi.fn(),
                uncork: vi.fn(),
                setDefaultEncoding: vi.fn().mockReturnThis(),
                strictContentLength: false,
                req: {},
                chunkedEncoding: false,
                shouldKeepAlive: true,
                useChunkedEncodingByDefault: true,
                sendDate: true,
                finished: false,
                headers: {},
                connection: {},
                _header: null,
                _headers: null,
                _headerNames: null,
                _removedHeader: null,
            };
            requestCallback(mockReq, mockRes);
            await clientPromise;
            expect(OAuthCredentialStorage.saveCredentials).toHaveBeenCalledWith(mockTokens);
            const credsPath = path.join(tempHomeDir, '.qwen', 'oauth_creds.json');
            expect(fs.existsSync(credsPath)).toBe(false);
        });
        it('should load credentials using OAuthCredentialStorage and not from file', async () => {
            const { OAuthCredentialStorage } = await import('./oauth-credential-storage.js');
            const cachedCreds = { refresh_token: 'cached-encrypted-token' };
            OAuthCredentialStorage.loadCredentials.mockResolvedValue(cachedCreds);
            // Create a dummy unencrypted credential file.
            // If the logic is correct, this file should be ignored.
            const unencryptedCreds = { refresh_token: 'unencrypted-token' };
            const credsPath = path.join(tempHomeDir, '.qwen', 'oauth_creds.json');
            await fs.promises.mkdir(path.dirname(credsPath), { recursive: true });
            await fs.promises.writeFile(credsPath, JSON.stringify(unencryptedCreds));
            const mockClient = {
                setCredentials: vi.fn(),
                getAccessToken: vi.fn().mockResolvedValue({ token: 'test-token' }),
                getTokenInfo: vi.fn().mockResolvedValue({}),
                on: vi.fn(),
            };
            vi.mocked(OAuth2Client).mockImplementation(() => mockClient);
            await getOauthClient(AuthType.LOGIN_WITH_GOOGLE, mockConfig);
            expect(OAuthCredentialStorage.loadCredentials).toHaveBeenCalled();
            expect(mockClient.setCredentials).toHaveBeenCalledWith(cachedCreds);
            expect(mockClient.setCredentials).not.toHaveBeenCalledWith(unencryptedCreds);
        });
        it('should clear credentials using OAuthCredentialStorage', async () => {
            const { OAuthCredentialStorage } = await import('./oauth-credential-storage.js');
            // Create a dummy unencrypted credential file. It should be deleted as part of cleanup.
            const credsPath = path.join(tempHomeDir, '.qwen', 'oauth_creds.json');
            await fs.promises.mkdir(path.dirname(credsPath), { recursive: true });
            await fs.promises.writeFile(credsPath, '{}');
            await clearCachedCredentialFile();
            expect(OAuthCredentialStorage.clearCredentials).toHaveBeenCalled();
            expect(fs.existsSync(credsPath)).toBe(false); // The unencrypted file should be cleaned up
        });
    });
});
//# sourceMappingURL=oauth2.test.js.map