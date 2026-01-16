/**
 * Unit Tests: Account Lockout
 *
 * Tests for account lockout functionality in the User model
 */

describe('Account Lockout', () => {
  let sequelize;
  let User;

  beforeAll(async () => {
    sequelize = require('../../config/database');
    User = require('../../models/users/users');

    await sequelize.authenticate();
    await sequelize.sync({ force: true });
  });

  afterAll(async () => {
    await sequelize.close();
  });

  beforeEach(async () => {
    // Clean up users before each test (avoid TRUNCATE which can conflict under parallel DB usage)
    await User.destroy({ where: {} });
  });

  describe('isLocked()', () => {
    it('should return false when lockoutUntil is null', async () => {
      const user = await User.create({
        username: 'testuser1',
        email: 'test1@test.local',
        password: 'Test@Password123!',
      });

      // Fetch with lockout fields
      const userWithLockout = await User.findByPk(user.id, {
        attributes: { include: ['lockoutUntil', 'failedLoginAttempts'] },
      });

      expect(userWithLockout.isLocked()).toBe(false);
    });

    it('should return false when lockoutUntil is in the past', async () => {
      const user = await User.create({
        username: 'testuser2',
        email: 'test2@test.local',
        password: 'Test@Password123!',
      });

      // Set lockout to past
      await user.update({ lockoutUntil: new Date(Date.now() - 1000) }, { hooks: false });

      const userWithLockout = await User.findByPk(user.id, {
        attributes: { include: ['lockoutUntil', 'failedLoginAttempts'] },
      });

      expect(userWithLockout.isLocked()).toBe(false);
    });

    it('should return true when lockoutUntil is in the future', async () => {
      const user = await User.create({
        username: 'testuser3',
        email: 'test3@test.local',
        password: 'Test@Password123!',
      });

      // Set lockout to future
      await user.update({ lockoutUntil: new Date(Date.now() + 60000) }, { hooks: false });

      const userWithLockout = await User.findByPk(user.id, {
        attributes: { include: ['lockoutUntil', 'failedLoginAttempts'] },
      });

      expect(userWithLockout.isLocked()).toBe(true);
    });
  });

  describe('incrementFailedAttempts()', () => {
    it('should increment failed attempts counter', async () => {
      const user = await User.create({
        username: 'testuser4',
        email: 'test4@test.local',
        password: 'Test@Password123!',
      });

      const userWithLockout = await User.findByPk(user.id, {
        attributes: { include: ['lockoutUntil', 'failedLoginAttempts', 'password'] },
      });

      expect(userWithLockout.failedLoginAttempts).toBe(0);

      await userWithLockout.incrementFailedAttempts();

      const refreshedUser = await User.findByPk(user.id, {
        attributes: { include: ['lockoutUntil', 'failedLoginAttempts'] },
      });

      expect(refreshedUser.failedLoginAttempts).toBe(1);
    });

    it('should lock account after reaching threshold', async () => {
      const user = await User.create({
        username: 'testuser5',
        email: 'test5@test.local',
        password: 'Test@Password123!',
      });

      // Set failed attempts to one below threshold
      await user.update({ failedLoginAttempts: 4 }, { hooks: false });

      const userWithLockout = await User.findByPk(user.id, {
        attributes: { include: ['lockoutUntil', 'failedLoginAttempts', 'password'] },
      });

      // This should trigger lockout (5th attempt)
      await userWithLockout.incrementFailedAttempts();

      const refreshedUser = await User.findByPk(user.id, {
        attributes: { include: ['lockoutUntil', 'failedLoginAttempts'] },
      });

      expect(refreshedUser.failedLoginAttempts).toBe(5);
      expect(refreshedUser.lockoutUntil).not.toBeNull();
      expect(refreshedUser.isLocked()).toBe(true);
    });
  });

  describe('resetFailedAttempts()', () => {
    it('should reset counter and clear lockout', async () => {
      const user = await User.create({
        username: 'testuser6',
        email: 'test6@test.local',
        password: 'Test@Password123!',
      });

      // Set some failed attempts and lockout
      await user.update(
        {
          failedLoginAttempts: 5,
          lockoutUntil: new Date(Date.now() + 60000),
        },
        { hooks: false }
      );

      const userWithLockout = await User.findByPk(user.id, {
        attributes: { include: ['lockoutUntil', 'failedLoginAttempts', 'password'] },
      });

      await userWithLockout.resetFailedAttempts();

      const refreshedUser = await User.findByPk(user.id, {
        attributes: { include: ['lockoutUntil', 'failedLoginAttempts'] },
      });

      expect(refreshedUser.failedLoginAttempts).toBe(0);
      expect(refreshedUser.lockoutUntil).toBeNull();
      expect(refreshedUser.isLocked()).toBe(false);
    });

    it('should not save if already at zero', async () => {
      const user = await User.create({
        username: 'testuser7',
        email: 'test7@test.local',
        password: 'Test@Password123!',
      });

      const userWithLockout = await User.findByPk(user.id, {
        attributes: { include: ['lockoutUntil', 'failedLoginAttempts', 'password'] },
      });

      // Should not throw or cause issues
      await userWithLockout.resetFailedAttempts();

      const refreshedUser = await User.findByPk(user.id, {
        attributes: { include: ['lockoutUntil', 'failedLoginAttempts'] },
      });

      expect(refreshedUser.failedLoginAttempts).toBe(0);
    });
  });
});
