// Vercel despliega este archivo como una función serverless (Node.js runtime).
// La app de Express se exporta directamente: Vercel la invoca como (req, res).
module.exports = require('../server/app');
