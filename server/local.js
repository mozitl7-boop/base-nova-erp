require('dotenv').config();
const path = require('node:path');
const express = require('express');
if (!process.env.DATABASE_URL || !process.env.JWT_SECRET) {
  console.error('Configura DATABASE_URL y JWT_SECRET en .env');
  process.exit(1);
}
const app = express();
app.use(express.static(path.join(__dirname, '../public')));
app.use(require('./app'));
const port = Number(process.env.PORT || 3000);
app.listen(port, '127.0.0.1', () => console.log(`BASE NOVA: http://localhost:${port}`));
