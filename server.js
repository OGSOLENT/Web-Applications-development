// This is the main server file for DiscoverHealth
// Here I'm setting up the Express server and all the REST API endpoints

const express = require('express');
const session = require('express-session');
const bcrypt = require('bcrypt');
const path = require('path');
const cors = require('cors');
const Database = require('./database/database');

// Here I'm creating the Express application and initializing our database
const app = express();
const PORT = process.env.PORT || 3000;
const database = new Database();
const db = database.getDb();

// Middleware setup - these run on every request
// I'm enabling JSON parsing so we can handle POST requests with JSON data
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// CORS middleware allows our frontend to communicate with the backend
// In production, you'd want to restrict this to specific domains
app.use(cors());

// Session middleware for user authentication
// I'm using a secret key for session encryption - in production, use environment variables!
app.use(session({
    secret: 'discoverhealth-secret-key-change-in-production',
    resave: false,
    saveUninitialized: false,
    cookie: { 
        secure: false, // Set to true in production with HTTPS
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

// Serve static files from the public directory
// This allows our HTML, CSS, and JavaScript files to be accessible
app.use(express.static(path.join(__dirname, 'public')));

// ============================================================================
// PART A - REST API ENDPOINTS
// ============================================================================

// GET /resources/:region - Return all healthcare resources in a region as JSON
// This endpoint handles the main search functionality of our app
app.get('/resources/:region', (req, res) => {
    // I'm extracting the region from the URL parameters
    const region = req.params.region;
    
    console.log(`🔍 Searching for healthcare resources in region: ${region}`);
    
    // Using a prepared statement to prevent SQL injection attacks
    // The ? placeholder will be safely replaced with the region value
    const query = `
        SELECT 
            id, name, category, description, address, region, 
            phone, email, website, latitude, longitude, recommendations 
        FROM healthcare_resources 
        WHERE LOWER(region) = LOWER(?)
        ORDER BY recommendations DESC, name ASC
    `;
    
    db.all(query, [region], (err, rows) => {
        if (err) {
            console.error('Database error when fetching resources:', err.message);
            return res.status(500).json({ 
                error: 'Failed to fetch healthcare resources',
                message: 'There was a problem with the database. Please try again later.'
            });
        }
        
        console.log(`✅ Found ${rows.length} resources in ${region}`);
        
        // Return the results as JSON
        // I'm also including metadata that might be useful for the frontend
        res.json({
            success: true,
            region: region,
            count: rows.length,
            resources: rows
        });
    });
});

// GET /resources - Return ALL healthcare resources (for map display)
// This endpoint is useful for showing all resources on the map
app.get('/resources', (req, res) => {
    console.log('🗺️ Fetching all healthcare resources for map display');
    
    const query = `
        SELECT 
            id, name, category, description, address, region, 
            phone, email, website, latitude, longitude, recommendations 
        FROM healthcare_resources 
        ORDER BY recommendations DESC, name ASC
    `;
    
    db.all(query, [], (err, rows) => {
        if (err) {
            console.error('Database error when fetching all resources:', err.message);
            return res.status(500).json({ 
                error: 'Failed to fetch healthcare resources',
                message: 'There was a problem with the database. Please try again later.'
            });
        }
        
        console.log(`✅ Retrieved ${rows.length} total healthcare resources`);
        
        res.json({
            success: true,
            count: rows.length,
            resources: rows
        });
    });
});

// POST /resources - Add a new healthcare resource with input validation
// This endpoint allows users to add new healthcare resources to our database
app.post('/resources', (req, res) => {
    // First, I'll check if the user is logged in (authentication required)
    if (!req.session.userId) {
        return res.status(401).json({
            error: 'Authentication required',
            message: 'You must be logged in to add new healthcare resources'
        });
    }
    
    console.log('📝 Attempting to add new healthcare resource');
    
    // Extract data from the request body
    const { name, category, description, address, region, phone, email, website, latitude, longitude } = req.body;
    
    // Input validation - I'm checking for required fields
    // This prevents incomplete or invalid data from entering our database
    if (!name || !category || !region) {
        return res.status(400).json({
            error: 'Missing required fields',
            message: 'Name, category, and region are required fields'
        });
    }
    
    // Additional validation for specific fields
    if (name.trim().length < 2) {
        return res.status(400).json({
            error: 'Invalid name',
            message: 'Name must be at least 2 characters long'
        });
    }
    
    if (region.trim().length < 2) {
        return res.status(400).json({
            error: 'Invalid region',
            message: 'Region must be at least 2 characters long'
        });
    }
    
    // Validate latitude and longitude if provided (for map integration)
    if (latitude !== undefined && (isNaN(latitude) || latitude < -90 || latitude > 90)) {
        return res.status(400).json({
            error: 'Invalid latitude',
            message: 'Latitude must be a number between -90 and 90'
        });
    }
    
    if (longitude !== undefined && (isNaN(longitude) || longitude < -180 || longitude > 180)) {
        return res.status(400).json({
            error: 'Invalid longitude',
            message: 'Longitude must be a number between -180 and 180'
        });
    }
    
    // Using a prepared statement to safely insert the new resource
    // The ? placeholders prevent SQL injection attacks
    const query = `
        INSERT INTO healthcare_resources 
        (name, category, description, address, region, phone, email, website, latitude, longitude, created_by) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    
    db.run(query, [
        name.trim(),
        category.trim(),
        description ? description.trim() : null,
        address ? address.trim() : null,
        region.trim(),
        phone ? phone.trim() : null,
        email ? email.trim() : null,
        website ? website.trim() : null,
        latitude || null,
        longitude || null,
        req.session.userId
    ], function(err) {
        if (err) {
            console.error('Database error when adding resource:', err.message);
            return res.status(500).json({
                error: 'Failed to add healthcare resource',
                message: 'There was a problem saving to the database. Please try again.'
            });
        }
        
        console.log(`✅ Successfully added new resource with ID: ${this.lastID}`);
        
        // Return success response with the new resource ID
        res.status(201).json({
            success: true,
            message: 'Healthcare resource added successfully',
            resourceId: this.lastID
        });
    });
});

// POST /resources/:id/recommend - Increment recommendation count for a resource
// This endpoint handles the "Recommend" button functionality
app.post('/resources/:id/recommend', (req, res) => {
    const resourceId = parseInt(req.params.id);
    
    // Validate that the resource ID is a valid number
    if (isNaN(resourceId)) {
        return res.status(400).json({
            error: 'Invalid resource ID',
            message: 'Resource ID must be a valid number'
        });
    }
    
    console.log(`👍 Adding recommendation for resource ID: ${resourceId}`);
    
    // First, check if the resource exists
    // This prevents users from recommending non-existent resources
    db.get('SELECT id, name, recommendations FROM healthcare_resources WHERE id = ?', [resourceId], (err, row) => {
        if (err) {
            console.error('Database error when checking resource:', err.message);
            return res.status(500).json({
                error: 'Database error',
                message: 'Failed to process recommendation. Please try again.'
            });
        }
        
        if (!row) {
            return res.status(404).json({
                error: 'Resource not found',
                message: 'The healthcare resource you\'re trying to recommend doesn\'t exist'
            });
        }
        
        // Update the recommendations count using a prepared statement
        db.run('UPDATE healthcare_resources SET recommendations = recommendations + 1 WHERE id = ?', [resourceId], function(err) {
            if (err) {
                console.error('Database error when updating recommendations:', err.message);
                return res.status(500).json({
                    error: 'Failed to add recommendation',
                    message: 'There was a problem updating the recommendation count'
                });
            }
            
            const newCount = row.recommendations + 1;
            console.log(`✅ Recommendation added! ${row.name} now has ${newCount} recommendations`);
            
            res.json({
                success: true,
                message: 'Recommendation added successfully',
                resourceName: row.name,
                newRecommendationCount: newCount
            });
        });
    });
});

// ============================================================================
// PART E - AUTHENTICATION ENDPOINTS
// ============================================================================

// POST /register - User registration endpoint
// This allows new users to create accounts with hashed passwords
app.post('/register', async (req, res) => {
    const { username, password, email } = req.body;
    
    console.log(`🔐 Registration attempt for username: ${username}`);
    
    // Input validation for registration
    if (!username || !password) {
        return res.status(400).json({
            error: 'Missing required fields',
            message: 'Username and password are required'
        });
    }
    
    if (username.length < 3) {
        return res.status(400).json({
            error: 'Invalid username',
            message: 'Username must be at least 3 characters long'
        });
    }
    
    if (password.length < 6) {
        return res.status(400).json({
            error: 'Invalid password',
            message: 'Password must be at least 6 characters long'
        });
    }
    
    try {
        // Hash the password using bcrypt for security
        // I'm using a salt rounds of 10, which is secure for most applications
        const passwordHash = await bcrypt.hash(password, 10);
        
        // Insert the new user using a prepared statement
        db.run(
            'INSERT INTO users (username, password_hash, email) VALUES (?, ?, ?)',
            [username, passwordHash, email || null],
            function(err) {
                if (err) {
                    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
                        return res.status(409).json({
                            error: 'Username already exists',
                            message: 'This username is already taken. Please choose a different one.'
                        });
                    }
                    
                    console.error('Database error during registration:', err.message);
                    return res.status(500).json({
                        error: 'Registration failed',
                        message: 'There was a problem creating your account. Please try again.'
                    });
                }
                
                console.log(`✅ User registered successfully with ID: ${this.lastID}`);
                
                // Automatically log in the user after successful registration
                req.session.userId = this.lastID;
                req.session.username = username;
                
                res.status(201).json({
                    success: true,
                    message: 'Account created successfully',
                    user: {
                        id: this.lastID,
                        username: username
                    }
                });
            }
        );
    } catch (error) {
        console.error('Error hashing password:', error);
        res.status(500).json({
            error: 'Registration failed',
            message: 'There was a problem processing your registration'
        });
    }
});

// POST /login - User login endpoint
// This handles user authentication and session creation
app.post('/login', (req, res) => {
    const { username, password } = req.body;
    
    console.log(`🔑 Login attempt for username: ${username}`);
    
    if (!username || !password) {
        return res.status(400).json({
            error: 'Missing credentials',
            message: 'Username and password are required'
        });
    }
    
    // Find the user in the database
    db.get('SELECT id, username, password_hash FROM users WHERE username = ?', [username], async (err, user) => {
        if (err) {
            console.error('Database error during login:', err.message);
            return res.status(500).json({
                error: 'Login failed',
                message: 'There was a problem processing your login'
            });
        }
        
        if (!user) {
            return res.status(401).json({
                error: 'Invalid credentials',
                message: 'Username or password is incorrect'
            });
        }
        
        try {
            // Compare the provided password with the hashed password
            // bcrypt.compare safely handles the password verification
            const isValidPassword = await bcrypt.compare(password, user.password_hash);
            
            if (!isValidPassword) {
                return res.status(401).json({
                    error: 'Invalid credentials',
                    message: 'Username or password is incorrect'
                });
            }
            
            // Create a session for the authenticated user
            req.session.userId = user.id;
            req.session.username = user.username;
            
            console.log(`✅ User ${username} logged in successfully`);
            
            res.json({
                success: true,
                message: 'Login successful',
                user: {
                    id: user.id,
                    username: user.username
                }
            });
        } catch (error) {
            console.error('Error comparing passwords:', error);
            res.status(500).json({
                error: 'Login failed',
                message: 'There was a problem processing your login'
            });
        }
    });
});

// POST /logout - User logout endpoint
// This destroys the user's session
app.post('/logout', (req, res) => {
    const username = req.session.username;
    
    req.session.destroy((err) => {
        if (err) {
            console.error('Error destroying session:', err);
            return res.status(500).json({
                error: 'Logout failed',
                message: 'There was a problem logging you out'
            });
        }
        
        console.log(`👋 User ${username} logged out successfully`);
        
        res.json({
            success: true,
            message: 'Logout successful'
        });
    });
});

// GET /auth/status - Check if user is logged in
// This endpoint allows the frontend to check authentication status
app.get('/auth/status', (req, res) => {
    if (req.session.userId) {
        res.json({
            authenticated: true,
            user: {
                id: req.session.userId,
                username: req.session.username
            }
        });
    } else {
        res.json({
            authenticated: false
        });
    }
});

// ============================================================================
// PART F - REVIEWS ENDPOINTS
// ============================================================================

// GET /resources/:id/reviews - Get all reviews for a specific resource
// This endpoint retrieves reviews to display in resource popups
app.get('/resources/:id/reviews', (req, res) => {
    const resourceId = parseInt(req.params.id);
    
    if (isNaN(resourceId)) {
        return res.status(400).json({
            error: 'Invalid resource ID',
            message: 'Resource ID must be a valid number'
        });
    }
    
    console.log(`📋 Fetching reviews for resource ID: ${resourceId}`);
    
    // Join with users table to get usernames for reviews
    const query = `
        SELECT 
            r.id, r.review_text, r.rating, r.created_at,
            u.username
        FROM reviews r
        JOIN users u ON r.user_id = u.id
        WHERE r.resource_id = ?
        ORDER BY r.created_at DESC
    `;
    
    db.all(query, [resourceId], (err, reviews) => {
        if (err) {
            console.error('Database error when fetching reviews:', err.message);
            return res.status(500).json({
                error: 'Failed to fetch reviews',
                message: 'There was a problem retrieving the reviews'
            });
        }
        
        console.log(`✅ Found ${reviews.length} reviews for resource ${resourceId}`);
        
        res.json({
            success: true,
            resourceId: resourceId,
            count: reviews.length,
            reviews: reviews
        });
    });
});

// POST /reviews - Add a new review for a healthcare resource
// This endpoint allows logged-in users to submit reviews
app.post('/reviews', (req, res) => {
    // Check if user is logged in
    if (!req.session.userId) {
        return res.status(401).json({
            error: 'Authentication required',
            message: 'You must be logged in to submit a review'
        });
    }
    
    const { resource_id, review_text, rating } = req.body;
    
    console.log(`📝 Adding review for resource ${resource_id} by user ${req.session.username}`);
    
    // Input validation
    if (!resource_id || !review_text) {
        return res.status(400).json({
            error: 'Missing required fields',
            message: 'Resource ID and review text are required'
        });
    }
    
    if (review_text.trim().length < 10) {
        return res.status(400).json({
            error: 'Review too short',
            message: 'Review must be at least 10 characters long'
        });
    }
    
    // Validate rating if provided
    if (rating && (isNaN(rating) || rating < 1 || rating > 5)) {
        return res.status(400).json({
            error: 'Invalid rating',
            message: 'Rating must be a number between 1 and 5'
        });
    }
    
    // First, verify that the resource exists
    db.get('SELECT id, name FROM healthcare_resources WHERE id = ?', [resource_id], (err, resource) => {
        if (err) {
            console.error('Database error when checking resource:', err.message);
            return res.status(500).json({
                error: 'Database error',
                message: 'Failed to process review submission'
            });
        }
        
        if (!resource) {
            return res.status(404).json({
                error: 'Resource not found',
                message: 'The healthcare resource you\'re reviewing doesn\'t exist'
            });
        }
        
        // Insert the new review using a prepared statement
        const insertQuery = `
            INSERT INTO reviews (resource_id, user_id, review_text, rating) 
            VALUES (?, ?, ?, ?)
        `;
        
        db.run(insertQuery, [
            resource_id,
            req.session.userId,
            review_text.trim(),
            rating || null
        ], function(err) {
            if (err) {
                console.error('Database error when inserting review:', err.message);
                return res.status(500).json({
                    error: 'Failed to save review',
                    message: 'There was a problem saving your review'
                });
            }
            
            console.log(`✅ Review added successfully with ID: ${this.lastID}`);
            
            res.status(201).json({
                success: true,
                message: 'Review submitted successfully',
                reviewId: this.lastID,
                resourceName: resource.name
            });
        });
    });
});

// ============================================================================
// ERROR HANDLING AND SERVER STARTUP
// ============================================================================

// 404 handler for unmatched routes
// This provides a helpful error message for invalid API endpoints
app.use((req, res) => {
    res.status(404).json({
        error: 'Endpoint not found',
        message: `The endpoint ${req.method} ${req.path} does not exist`
    });
});

// Global error handler
// This catches any unhandled errors and provides a safe response
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    res.status(500).json({
        error: 'Internal server error',
        message: 'Something went wrong on our end. Please try again later.'
    });
});

// Start the server
// I'm also setting up graceful shutdown to properly close database connections
const server = app.listen(PORT, () => {
    console.log(`DiscoverHealth server is running on http://localhost:${PORT}`);
    console.log('Available endpoints:');
    console.log('   GET  /resources/:region - Get resources by region');
    console.log('   GET  /resources - Get all resources');
    console.log('   POST /resources - Add new resource (auth required)');
    console.log('   POST /resources/:id/recommend - Recommend a resource');
    console.log('   POST /register - Register new user');
    console.log('   POST /login - User login');
    console.log('   POST /logout - User logout');
    console.log('   GET  /auth/status - Check auth status');
    console.log('   GET  /resources/:id/reviews - Get resource reviews');
    console.log('   POST /reviews - Add new review (auth required)');
});

// Graceful shutdown handler
// This ensures the database connection is closed properly when the server stops
process.on('SIGINT', () => {
    console.log('\nShutting down server gracefully...');
    server.close(() => {
        console.log('HTTP server closed');
        database.close();
        process.exit(0);
    });
});

module.exports = app;
