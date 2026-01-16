/**
 * Database Seed Script
 *
 * SECURITY NOTES:
 * - Never commit real credentials to version control
 * - Use environment variables for seed data in development
 * - This script should only be run in development/test environments
 *
 * Usage:
 *   Development: npm run seed
 *   With custom password: SEED_PASSWORD=mypassword npm run seed
 */

require('dotenv').config();

const sequelize = require('./config/database');
const { IssueType, IssueStatus, Priority, User, Project } = require('./models');

// Prevent running in production
if (process.env.NODE_ENV === 'production') {
  console.error('❌ Seed script cannot run in production environment');
  console.error('   Set NODE_ENV to "development" or "test" to run seeds');
  process.exit(1);
}

/**
 * Generate seed users from environment or defaults
 * NEVER use these defaults in production!
 */
function getSeedUsers() {
  // Allow overriding via environment for CI/CD
  const seedPassword = process.env.SEED_PASSWORD || 'Dev@Password123!';
  const seedDomain = process.env.SEED_EMAIL_DOMAIN || 'example-dev.local';

  // Warn if using default password
  if (!process.env.SEED_PASSWORD) {
    console.warn('⚠️  Using default seed password. Set SEED_PASSWORD env var for custom password.');
  }

  return [
    {
      username: 'dev_user1',
      email: `dev.user1@${seedDomain}`,
      password: seedPassword,
    },
    {
      username: 'dev_user2',
      email: `dev.user2@${seedDomain}`,
      password: seedPassword,
    },
    {
      username: 'dev_user3',
      email: `dev.user3@${seedDomain}`,
      password: seedPassword,
    },
    {
      username: 'dev_user4',
      email: `dev.user4@${seedDomain}`,
      password: seedPassword,
    },
  ];
}

async function seed() {
  try {
    console.log('🌱 Starting database seed...');
    console.log(`   Environment: ${process.env.NODE_ENV || 'development'}`);

    // Reset DB and create tables
    await sequelize.sync({ force: true });
    console.log('Database synced ✅');

    // Create seed users
    const usersData = getSeedUsers();
    const createdUsers = await Promise.all(usersData.map((u) => User.create(u)));
    console.log('✅ Users seeded');

    // Create projects after users so we can assign `leadId` from created users
    const projectsData = [
      {
        name: 'Authentication Service',
        key: 'AUTH',
        leadId: createdUsers[0].id,
        createdBy: createdUsers[0].id,
      },
      {
        name: 'Frontend UI',
        key: 'UI',
        leadId: createdUsers[1].id,
        createdBy: createdUsers[1].id,
      },
      {
        name: 'Backend API',
        key: 'API',
        leadId: createdUsers[2].id,
        createdBy: createdUsers[2].id,
      },
      {
        name: 'Mobile App',
        key: 'MOB',
        leadId: createdUsers[3].id,
        createdBy: createdUsers[3].id,
      },
    ];

    const projects = await Promise.all(projectsData.map((proj) => Project.create(proj)));
    console.log('✅ Projects seeded');

    // Common project-specific defaults
    const issueTypes = ['bug', 'task', 'story', 'epic'];
    const issueStatuses = ['todo', 'in_progress', 'review', 'done'];
    const priorities = ['low', 'medium', 'high', 'critical'];

    // Seed project-scoped configurations
    for (const project of projects) {
      const projectId = project.id;

      await Promise.all(
        issueTypes.map((t) => IssueType.create({ name: t, projectId, createdBy: project.leadId }))
      );
      await Promise.all(
        issueStatuses.map((s) =>
          IssueStatus.create({ name: s, projectId, createdBy: project.leadId })
        )
      );
      await Promise.all(
        priorities.map((p) => Priority.create({ name: p, projectId, createdBy: project.leadId }))
      );

      console.log(`✅ Default types/statuses/priorities seeded for project "${project.name}"`);
    }

    console.log('');
    console.log('🌱 All projects initialized successfully!');
    console.log('');
    console.log('📝 Seed Users Created:');
    usersData.forEach((u, i) => {
      console.log(`   ${i + 1}. ${u.username} (${u.email})`);
    });
    console.log('');
    console.log('⚠️  Remember: Never use these credentials in production!');

    process.exit(0);
  } catch (err) {
    console.error('❌ Seeding failed:', err);
    process.exit(1);
  }
}

seed();
