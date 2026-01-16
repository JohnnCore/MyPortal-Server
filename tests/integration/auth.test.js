/**
 * Integration Tests: Auth API
 *
 * Tests for authentication endpoints
 */

const request = require('supertest');

// Set test environment BEFORE importing app
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';

describe('Auth API Integration Tests', () => {
  let app;
  let sequelize;

  // Store created users for cleanup
  const createdUsers = [];

  beforeAll(async () => {
    // Import after setting env vars
    app = require('../../app');
    sequelize = require('../../config/database');

    // Ensure database is ready
    await sequelize.authenticate();
    await sequelize.sync({ force: true });
  });

  afterAll(async () => {
    // Cleanup
    if (sequelize) {
      await sequelize.close();
    }
  });

  describe('POST /api/v1/auth/register', () => {
    it('should register a new user successfully', async () => {
      const userData = {
        username: global.testUtils.randomUsername(),
        email: global.testUtils.randomEmail(),
        password: 'Test@Password123!',
      };

      const response = await request(app)
        .post('/api/v1/auth/register')
        .send(userData)
        .expect('Content-Type', /json/)
        .expect(201);

      expect(response.body.status).toBe('success');
      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data.username).toBe(userData.username);
      expect(response.body.data.email).toBe(userData.email.toLowerCase());
      // Password should NOT be in response
      expect(response.body.data.password).toBeUndefined();

      createdUsers.push(response.body.data);
    });

    it('should reject registration with missing fields', async () => {
      const response = await request(app)
        .post('/api/v1/auth/register')
        .send({ username: 'test' }) // Missing email and password
        .expect(400);

      expect(response.body.status).toBe('error');
    });

    it('should reject duplicate username', async () => {
      const userData = {
        username: global.testUtils.randomUsername(),
        email: global.testUtils.randomEmail(),
        password: 'Test@Password123!',
      };

      // First registration should succeed
      await request(app).post('/api/v1/auth/register').send(userData).expect(201);

      // Second with same username should fail
      const response = await request(app)
        .post('/api/v1/auth/register')
        .send({
          ...userData,
          email: global.testUtils.randomEmail(), // Different email
        })
        .expect(409);

      expect(response.body.status).toBe('error');
      expect(response.body.error.message).toContain('Username');
    });

    it('should reject duplicate email', async () => {
      const email = global.testUtils.randomEmail();
      const userData = {
        username: global.testUtils.randomUsername(),
        email,
        password: 'Test@Password123!',
      };

      // First registration
      await request(app).post('/api/v1/auth/register').send(userData).expect(201);

      // Second with same email should fail
      const response = await request(app)
        .post('/api/v1/auth/register')
        .send({
          username: global.testUtils.randomUsername(), // Different username
          email,
          password: 'Test@Password123!',
        })
        .expect(409);

      expect(response.body.status).toBe('error');
      expect(response.body.error.message).toContain('Email');
    });
  });

  describe('POST /api/v1/auth/login', () => {
    const testUser = {
      username: `logintest_${Date.now()}`,
      email: `logintest_${Date.now()}@test.local`,
      password: 'Test@Password123!',
    };

    beforeAll(async () => {
      // Create user for login tests
      await request(app).post('/api/v1/auth/register').send(testUser);
    });

    it('should login successfully with correct credentials', async () => {
      const response = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: testUser.email,
          password: testUser.password,
        })
        .expect(200);

      expect(response.body.status).toBe('success');
      expect(response.body.data.username).toBe(testUser.username);

      // Should set cookies
      const cookies = response.headers['set-cookie'];
      expect(cookies).toBeDefined();
      expect(cookies.some((c) => c.includes('accessToken'))).toBe(true);
      expect(cookies.some((c) => c.includes('refreshToken'))).toBe(true);
    });

    it('should reject login with wrong password', async () => {
      const response = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: testUser.email,
          password: 'WrongPassword123!',
        })
        .expect(401);

      expect(response.body.status).toBe('error');
      expect(response.body.error.message).toContain('Invalid credentials');
    });

    it('should reject login with non-existent email', async () => {
      const response = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'nonexistent@test.local',
          password: 'Test@Password123!',
        })
        .expect(401);

      expect(response.body.status).toBe('error');
    });

    it('should lock account after multiple failed attempts', async () => {
      // Create a user specifically for lockout testing
      const lockoutUser = {
        username: `lockouttest_${Date.now()}`,
        email: `lockout_${Date.now()}@test.local`,
        password: 'Test@Password123!',
      };

      await request(app).post('/api/v1/auth/register').send(lockoutUser).expect(201);

      // Attempt login with wrong password multiple times (default: 5 attempts)
      for (let i = 0; i < 5; i++) {
        await request(app)
          .post('/api/v1/auth/login')
          .send({
            email: lockoutUser.email,
            password: 'WrongPassword123!',
          })
          .expect(401);
      }

      // Now even with correct password, account should be locked
      const response = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: lockoutUser.email,
          password: lockoutUser.password,
        })
        .expect(401);

      expect(response.body.status).toBe('error');
      expect(response.body.error.message).toBe(
        'Account is locked due to multiple failed login attempts. Please try again later.'
      );
    });
  });

  describe('POST /api/v1/auth/logout', () => {
    it('should logout and clear cookies when authenticated', async () => {
      // First register a user
      const userData = {
        username: `logoutuser_${Date.now()}`,
        email: `logout_${Date.now()}@test.local`,
        password: 'Test@Password123!',
      };

      await request(app).post('/api/v1/auth/register').send(userData).expect(201);

      // Then login to get cookies
      const loginResponse = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: userData.email,
          password: userData.password,
        })
        .expect(200);

      // Extract cookies and XSRF token from login response
      const cookies = loginResponse.headers['set-cookie'];
      const xsrfCookie = (cookies || []).find((c) => c.startsWith('XSRF-TOKEN'));
      const xsrfToken = xsrfCookie ? xsrfCookie.split(';')[0].split('=')[1] : null;

      // Now logout with the cookies and CSRF header
      const response = await request(app)
        .post('/api/v1/auth/logout')
        .set('Cookie', cookies)
        .set('X-XSRF-TOKEN', xsrfToken)
        .expect(200);

      expect(response.body.status).toBe('success');
    });

    it('should return 401 when not authenticated', async () => {
      // Ensure we have a CSRF token (attachCsrfToken sets the cookie on safe requests)
      const csrfRes = await request(app).get('/api/v1/auth/csrf').expect(200);
      const xsrfCookie = (csrfRes.headers['set-cookie'] || []).find((c) =>
        c.startsWith('XSRF-TOKEN')
      );
      const xsrfToken = xsrfCookie ? xsrfCookie.split(';')[0].split('=')[1] : null;

      // Call logout with CSRF header and CSRF cookie but without auth cookies
      const csrfCookies = csrfRes.headers['set-cookie'] || [];
      const response = await request(app)
        .post('/api/v1/auth/logout')
        .set('Cookie', csrfCookies)
        .set('X-XSRF-TOKEN', xsrfToken)
        .expect(401);

      expect(response.body.status).toBe('error');
    });
  });

  describe('Health & Readiness Checks', () => {
    it('GET /api/v1/health should return ok', async () => {
      const response = await request(app).get('/api/v1/health').expect(200);

      expect(response.body.status).toBe('ok');
    });

    it('GET /api/v1/ready should return ready status', async () => {
      const response = await request(app).get('/api/v1/ready').expect(200);

      expect(response.body.status).toBe('ready');
      expect(response.body.checks).toHaveProperty('database');
      expect(response.body.checks).toHaveProperty('redis');
    });

    it('GET /api/v1/metrics should return server metrics', async () => {
      const response = await request(app).get('/api/v1/metrics').expect(200);

      expect(response.body).toHaveProperty('uptime');
      expect(response.body).toHaveProperty('uptimeHuman');
      expect(response.body).toHaveProperty('memory');
      expect(response.body).toHaveProperty('nodeVersion');
      expect(response.body).toHaveProperty('timestamp');
    });
  });
});
