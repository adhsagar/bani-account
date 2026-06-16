/**
 * Bani Edu Store - Application Startup File
 * This file serves as the main entry point for cPanel and production environments.
 * It initializes the backend server, which in turn serves the compiled React frontend.
 */

// Load environment variables from the root .env file
require('dotenv').config();

// Initialize the Express server
// The server is configured to serve the React frontend from 'client/dist' when NODE_ENV=production
require('./server/src/index.js');
