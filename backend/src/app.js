const express = require('express');
const path = require('path');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const { connectionOptions } = require('./config/database');
const apiRoutes = require('./api/routes/index.routes');
const webRoutes = require('./web.routes');

const app = express();
const sessionStore = new MySQLStore(connectionOptions);

app.set('view engine', 'pug');
app.set('views', path.resolve(__dirname, '../../frontend/views'));

app.use(express.json({ limit: '16kb' }));
app.use(express.urlencoded({ extended: false, limit: '16kb' }));
app.use(express.static(path.resolve(__dirname, '../../frontend/public')));

app.use(session({
  name: 'palkia.sid',
  secret: process.env.SESSION_SECRET,
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 8 * 60 * 60 * 1000
  }
}));

app.use('/api', apiRoutes);
app.use('/api', (_req, res) => {
  res.status(404).json({ message: 'No se encontró el recurso solicitado.' });
});
app.use('/', webRoutes);

app.use((error, req, res, next) => {
  console.error('Error al procesar la solicitud:', error);

  if (res.headersSent) {
    next(error);
    return;
  }

  if (req.originalUrl.startsWith('/api/')) {
    res.status(500).json({ message: 'Ocurrió un error interno. Inténtalo de nuevo.' });
    return;
  }

  res.status(500).send('Ocurrió un error interno. Inténtalo de nuevo.');
});

app.locals.sessionStore = sessionStore;

module.exports = app;
