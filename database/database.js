// This file sets up our SQLite database and creates all the necessary tables
// I'm using SQLite because it's lightweight and perfect for this type of application

const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');
const path = require('path');

// Here I'm creating the database file in the database directory
// Using path.join ensures it works on different operating systems
const dbPath = path.join(__dirname, 'discoverhealth.db');

class Database {
    constructor() {
        // I'm creating a new SQLite database connection
        // The verbose() method gives us better error messages during development
        this.db = new sqlite3.Database(dbPath, (err) => {
            if (err) {
                console.error('Error opening database:', err.message);
            } else {
                console.log('Connected to SQLite database successfully');
                this.initializeTables();
            }
        });
    }

    // This method creates all our database tables if they don't exist
    // I'm using IF NOT EXISTS so we don't get errors if tables already exist
    initializeTables() {
        // Users table for authentication
        // I'm storing hashed passwords for security - never store plain text passwords!
        this.db.run(`
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                email TEXT UNIQUE,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `, (err) => {
            if (err) console.error('Error creating users table:', err);
            else console.log('Users table ready');
        });

        // Healthcare resources table - this is the main table for our app
        // I'm including coordinates for map integration and region for filtering
        this.db.run(`
            CREATE TABLE IF NOT EXISTS healthcare_resources (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                description TEXT,
                address TEXT,
                region TEXT NOT NULL,
                phone TEXT,
                email TEXT,
                website TEXT,
                latitude REAL,
                longitude REAL,
                recommendations INTEGER DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                created_by INTEGER,
                FOREIGN KEY (created_by) REFERENCES users (id)
            )
        `, (err) => {
            if (err) console.error('Error creating healthcare_resources table:', err);
            else console.log('Healthcare resources table ready');
        });

        // Reviews table for user feedback on healthcare resources
        // Each review is linked to both a user and a healthcare resource
        this.db.run(`
            CREATE TABLE IF NOT EXISTS reviews (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                resource_id INTEGER NOT NULL,
                user_id INTEGER NOT NULL,
                review_text TEXT NOT NULL,
                rating INTEGER CHECK(rating >= 1 AND rating <= 5),
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (resource_id) REFERENCES healthcare_resources (id) ON DELETE CASCADE,
                FOREIGN KEY (user_id) REFERENCES users (id)
            )
        `, (err) => {
            if (err) console.error('Error creating reviews table:', err);
            else console.log('Reviews table ready');
            
            // After all tables are created, let's add some sample data
            this.insertSampleData();
        });
    }

    // This method adds some sample data so we have something to work with immediately
    // In a real application, this would probably be done through a separate data migration
    insertSampleData() {
        // First, let's create a sample user account
        // I'm hashing the password "password123" for demonstration
        bcrypt.hash('password123', 10, (err, hash) => {
            if (err) {
                console.error('Error hashing password:', err);
                return;
            }

            // Using a prepared statement to prevent SQL injection
            // This is a security best practice - always use prepared statements!
            this.db.run(
                `INSERT OR IGNORE INTO users (username, password_hash, email) VALUES (?, ?, ?)`,
                ['admin', hash, 'admin@discoverhealth.com'],
                function(err) {
                    if (err) {
                        console.error('Error inserting sample user:', err);
                    } else if (this.changes > 0) {
                        console.log('Sample user account created (username: admin, password: password123)');
                    }
                }
            );
        });

        // Now let's add some sample healthcare resources
        // I'm including different categories and regions for testing
        const sampleResources = [
            {
                name: 'Downtown Medical Clinic',
                category: 'Clinic',
                description: 'Full-service medical clinic offering primary care, vaccinations, and health screenings.',
                address: '123 Main St, Downtown',
                region: 'Downtown',
                phone: '(555) 123-4567',
                latitude: 40.7128,
                longitude: -74.0060,
                recommendations: 5
            },
            {
                name: 'HealthFirst Pharmacy',
                category: 'Pharmacy',
                description: 'Community pharmacy with prescription services and health consultations.',
                address: '456 Oak Ave, Midtown',
                region: 'Midtown',
                phone: '(555) 234-5678',
                latitude: 40.7505,
                longitude: -73.9934,
                recommendations: 3
            },
            {
                name: 'Bright Smiles Dental',
                category: 'Dentist',
                description: 'Family dental practice offering cleanings, fillings, and cosmetic dentistry.',
                address: '789 Pine St, Uptown',
                region: 'Uptown',
                phone: '(555) 345-6789',
                latitude: 40.7831,
                longitude: -73.9712,
                recommendations: 8
            },
            {
                name: 'Wellness Center Plus',
                category: 'Wellness Center',
                description: 'Holistic wellness center offering yoga, meditation, and nutrition counseling.',
                address: '321 Elm St, Westside',
                region: 'Westside',
                phone: '(555) 456-7890',
                latitude: 40.7484,
                longitude: -74.0012,
                recommendations: 2
            },
            {
                name: 'Mental Health Support Group',
                category: 'Support Group',
                description: 'Weekly support group meetings for anxiety and depression support.',
                address: '654 Maple Dr, Eastside',
                region: 'Eastside',
                phone: '(555) 567-8901',
                latitude: 40.7282,
                longitude: -73.9942,
                recommendations: 6
            }
        ];

        // I'm using a prepared statement with placeholders (?) for security
        // This prevents SQL injection attacks even if user input somehow gets here
        const insertResource = this.db.prepare(`
            INSERT OR IGNORE INTO healthcare_resources 
            (name, category, description, address, region, phone, latitude, longitude, recommendations) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        sampleResources.forEach(resource => {
            insertResource.run([
                resource.name,
                resource.category,
                resource.description,
                resource.address,
                resource.region,
                resource.phone,
                resource.latitude,
                resource.longitude,
                resource.recommendations
            ], function(err) {
                if (err) {
                    console.error('Error inserting sample resource:', err);
                } else if (this.changes > 0) {
                    console.log(`Added sample resource: ${resource.name}`);
                }
            });
        });

        // Clean up the prepared statement to free memory
        insertResource.finalize();
    }

    // Method to get the database instance
    // Other parts of our application will use this to run queries
    getDb() {
        return this.db;
    }

    // Method to close the database connection gracefully
    // This is important for cleanup when the server shuts down
    close() {
        this.db.close((err) => {
            if (err) {
                console.error('Error closing database:', err.message);
            } else {
                console.log('Database connection closed');
            }
        });
    }
}

// Export the Database class so other files can use it
module.exports = Database;
