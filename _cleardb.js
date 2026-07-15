require('dotenv').config();
const { Sequelize } = require('sequelize');

(async () => {
  const s = new Sequelize('postgres', 'postgres', 'Sravan', {
    host: 'localhost',
    dialect: 'postgres',
    logging: false,
  });
  await s.authenticate();
  await s.query("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='vidyatrack' AND pid <> pg_backend_pid()");
  await s.query('DROP DATABASE IF EXISTS vidyatrack');
  console.log('Dropped vidyatrack');
  await s.close();
})().catch(e => console.error(e.message));
