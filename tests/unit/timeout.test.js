/**
 * Unit Tests: Timeout Middleware
 *
 * Tests for request timeout functionality
 */

const createTimeoutMiddleware = require('../../middleware/timeout');

describe('Timeout Middleware', () => {
  let mockReq;
  let mockRes;
  let mockNext;
  let timeoutCallback;

  beforeEach(() => {
    jest.useFakeTimers();

    mockReq = {
      requestId: 'test-request-id',
      path: '/test',
      method: 'GET',
    };

    mockRes = {
      headersSent: false,
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
      on: jest.fn((event, callback) => {
        if (event === 'finish' || event === 'close') {
          timeoutCallback = callback;
        }
      }),
    };

    mockNext = jest.fn();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('should call next() immediately', () => {
    const middleware = createTimeoutMiddleware(1000);
    middleware(mockReq, mockRes, mockNext);

    expect(mockNext).toHaveBeenCalled();
  });

  it('should send 503 response after timeout', () => {
    const middleware = createTimeoutMiddleware(1000);
    middleware(mockReq, mockRes, mockNext);

    // Advance time past the timeout
    jest.advanceTimersByTime(1001);

    expect(mockRes.status).toHaveBeenCalledWith(503);
    expect(mockRes.json).toHaveBeenCalledWith({
      status: 'error',
      error: {
        code: 503,
        message: 'Request timeout - the server took too long to respond',
      },
    });
  });

  it('should not send response if headers already sent', () => {
    mockRes.headersSent = true;

    const middleware = createTimeoutMiddleware(1000);
    middleware(mockReq, mockRes, mockNext);

    jest.advanceTimersByTime(1001);

    expect(mockRes.status).not.toHaveBeenCalled();
    expect(mockRes.json).not.toHaveBeenCalled();
  });

  it('should clear timeout when response finishes', () => {
    const clearTimeoutSpy = jest.spyOn(global, 'clearTimeout');

    const middleware = createTimeoutMiddleware(1000);
    middleware(mockReq, mockRes, mockNext);

    // Simulate response finishing
    if (timeoutCallback) {
      timeoutCallback();
    }

    expect(clearTimeoutSpy).toHaveBeenCalled();
    clearTimeoutSpy.mockRestore();
  });

  it('should use default timeout when not specified', () => {
    const middleware = createTimeoutMiddleware();

    // Should not throw
    expect(() => middleware(mockReq, mockRes, mockNext)).not.toThrow();
    expect(mockNext).toHaveBeenCalled();
  });

  it('should use custom timeout value', () => {
    const customTimeout = 5000;
    const middleware = createTimeoutMiddleware(customTimeout);
    middleware(mockReq, mockRes, mockNext);

    // Should not timeout at 4999ms
    jest.advanceTimersByTime(4999);
    expect(mockRes.status).not.toHaveBeenCalled();

    // Should timeout at 5000ms — advance 1ms to reach the exact timeout
    jest.advanceTimersByTime(1);
    expect(mockRes.status).toHaveBeenCalledWith(503);
  });
});
