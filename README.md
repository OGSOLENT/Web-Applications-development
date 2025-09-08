# DiscoverHealth - Healthcare Resource Directory

DiscoverHealth is a professional web application that helps users find and recommend local healthcare resources including medical clinics, pharmacies, dental practices, wellness centers, and support groups.

## 🚀 Features

### ✅ Completed Features

**Part A - REST API**
- ✅ `GET /resources/:region` - Search healthcare resources by region
- ✅ `GET /resources` - Get all healthcare resources (for map display)
- ✅ `POST /resources` - Add new healthcare resources (authentication required)
- ✅ `POST /resources/:id/recommend` - Increment recommendation count

**Part B - Frontend with AJAX**
- ✅ Professional search interface with dynamic results display
- ✅ AJAX-powered resource search and display
- ✅ "Recommend" button functionality with real-time updates
- ✅ Add new resource form with comprehensive validation

**Part C - Validation & Error Handling**
- ✅ Input validation on all POST requests
- ✅ Proper HTTP error codes and user-friendly messages
- ✅ Client-side and server-side validation

**Part D - Map Integration**
- ✅ Interactive map using Leaflet and OpenStreetMap
- ✅ Resource markers with detailed popups
- ✅ Click-to-add coordinates for new resources
- ✅ Custom markers based on resource categories

**Part E - Authentication**
- ✅ Session-based login system
- ✅ Password hashing with bcrypt
- ✅ User registration and login
- ✅ Protected routes for adding resources and reviews
- ✅ "Logged in as X" status display

**Part F - Reviews**
- ✅ `POST /reviews` endpoint with validation
- ✅ `GET /resources/:id/reviews` endpoint
- ✅ Review display in resource popups
- ✅ Add review forms for logged-in users

**Professional Design Improvements**
- ✅ Removed all emojis for professional medical appearance
- ✅ Updated color scheme to medical/healthcare standards
- ✅ Improved typography with Inter font family
- ✅ Enhanced UI components with better spacing and shadows
- ✅ Professional button styles and form inputs
- ✅ Clean, accessible interface design

## 🛠️ Technology Stack

- **Backend**: Node.js with Express.js
- **Database**: SQLite3 with prepared statements
- **Frontend**: HTML5, CSS3, Vanilla JavaScript
- **Maps**: Leaflet.js with OpenStreetMap tiles
- **Authentication**: Express-session with bcrypt password hashing
- **Security**: Prepared statements, input validation, session management

## 📊 Database Schema

### Users Table
```sql
CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    email TEXT UNIQUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### Healthcare Resources Table
```sql
CREATE TABLE healthcare_resources (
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
);
```

### Reviews Table
```sql
CREATE TABLE reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    resource_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    review_text TEXT NOT NULL,
    rating INTEGER CHECK(rating >= 1 AND rating <= 5),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (resource_id) REFERENCES healthcare_resources (id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users (id)
);
```

## 🚦 Getting Started

### Prerequisites
- Node.js (v14 or higher)
- npm (comes with Node.js)

### Installation

1. Clone or download the project
2. Navigate to the project directory:
   ```bash
   cd discoverhealth
   ```

3. Install dependencies:
   ```bash
   npm install
   ```

4. Start the server:
   ```bash
   npm start
   ```

5. Open your browser and visit: `http://localhost:3000`

### Development Mode
For development with automatic restart on file changes:
```bash
npm run dev
```

## 🧪 Sample Data

The application comes with pre-loaded sample data:

**Sample User Account:**
- Username: `admin`
- Password: `password123`

**Sample Healthcare Resources:**
- Downtown Medical Clinic (Downtown)
- HealthFirst Pharmacy (Midtown)
- Bright Smiles Dental (Uptown)
- Wellness Center Plus (Westside)
- Mental Health Support Group (Eastside)

## 🔒 Security Features

- **Password Security**: All passwords are hashed using bcrypt with salt rounds
- **SQL Injection Prevention**: All database queries use prepared statements
- **Input Validation**: Both client-side and server-side validation
- **Session Management**: Secure session-based authentication
- **Error Handling**: Proper error messages without exposing sensitive data

## 📱 API Endpoints

### Public Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/resources` | Get all healthcare resources |
| GET | `/resources/:region` | Get resources by region |
| POST | `/resources/:id/recommend` | Recommend a resource |
| GET | `/resources/:id/reviews` | Get reviews for a resource |
| POST | `/register` | Register new user |
| POST | `/login` | User login |
| POST | `/logout` | User logout |
| GET | `/auth/status` | Check authentication status |

### Protected Endpoints (Authentication Required)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/resources` | Add new healthcare resource |
| POST | `/reviews` | Add new review |

## 🎨 UI Features

- **Responsive Design**: Works on desktop, tablet, and mobile devices
- **Interactive Map**: Click markers for details, click map to set coordinates
- **Real-time Search**: AJAX-powered search with instant results
- **User Authentication**: Modal-based login/register system
- **Dynamic Content**: Real-time updates without page refreshes
- **Accessibility**: Proper form labels and semantic HTML

## 🔧 Development Notes

### Code Structure
- `server.js` - Main Express server with all API endpoints
- `database/database.js` - Database setup and initialization
- `public/index.html` - Main frontend HTML
- `public/styles.css` - Complete styling for the application
- `public/app.js` - Frontend JavaScript with AJAX and map integration

### Best Practices Implemented
- **Separation of Concerns**: Clear separation between frontend and backend
- **Security First**: Prepared statements, password hashing, input validation
- **User Experience**: Loading states, error messages, responsive design
- **Code Comments**: Extensive human-readable comments explaining functionality
- **Error Handling**: Comprehensive error handling on both client and server

## 🚀 Future Enhancements (Optional Parts)

### Part G - React (Bonus)
- Refactor frontend into reusable React components
- State management for better user experience
- Component-based architecture

### Part H - Architecture Improvements (Bonus)
- Implement Controllers for business logic
- Create DAOs (Data Access Objects) for database operations
- Add middleware for authentication and validation
- Separate routes into different modules

## 🐛 Troubleshooting

### Common Issues

1. **Port already in use**: Change the PORT in server.js or kill the process using port 3000
2. **Database permissions**: Ensure write permissions in the database directory
3. **Missing dependencies**: Run `npm install` to install all required packages

### Logs
The application provides detailed console logs for debugging:
- Database operations
- API requests and responses
- Authentication events
- Error messages

## 📞 Support

If you encounter any issues:
1. Check the console logs for error messages
2. Ensure all dependencies are installed
3. Verify the database file has proper permissions
4. Check that port 3000 is available

---

**Built with ❤️ for helping communities find healthcare resources**
