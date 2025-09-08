/*
   DiscoverHealth Application JavaScript
   This file handles all the frontend functionality including:
   - AJAX requests to our REST API
   - Map integration with Leaflet
   - User authentication
   - Form submissions and validations
   - Dynamic content updates
*/

// Global variables for our application
let map; // The Leaflet map instance
let mapMarkers = []; // Array to store all map markers
let currentUser = null; // Current logged-in user information
let isAddingResource = false; // Flag to track if we're in "add resource" mode

// When the page loads, initialize everything
document.addEventListener('DOMContentLoaded', function() {
    console.log('DiscoverHealth application starting...');
    
    // Initialize the map first since it's the centerpiece of our app
    initializeMap();
    
    // Check if user is already logged in (from previous session)
    checkAuthenticationStatus();
    
    // Set up all our event listeners for forms and buttons
    setupEventListeners();
    
    // Load all resources on the map initially
    loadAllResourcesOnMap();
    
    console.log('Application initialized successfully');
});

// ============================================================================
// MAP INTEGRATION (Part D)
// ============================================================================

// This function initializes our Leaflet map with OpenStreetMap tiles
// I'm centering it on New York City, but you can change this to your preferred location
function initializeMap() {
    console.log('Initializing map...');
    
    // Create the map centered on New York City with a reasonable zoom level
    map = L.map('map').setView([40.7128, -74.0060], 12);
    
    // Add OpenStreetMap tiles (free and open source!)
    // This is better than Google Maps for open source projects
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19
    }).addTo(map);
    
    // Add a click event listener for adding new resources
    // When users click the map, they can set coordinates for new resources
    map.on('click', function(e) {
        if (isAddingResource) {
            handleMapClick(e);
        }
    });
    
    console.log('Map initialized successfully');
}

// This function handles clicks on the map when adding new resources
// It sets the latitude and longitude in the form fields
function handleMapClick(e) {
    const lat = e.latlng.lat;
    const lng = e.latlng.lng;
    
    console.log(`Map clicked at coordinates: ${lat}, ${lng}`);
    
    // Update the form fields with the clicked coordinates
    document.getElementById('resource-latitude').value = lat.toFixed(6);
    document.getElementById('resource-longitude').value = lng.toFixed(6);
    
    // Show a temporary marker at the clicked location
    if (window.tempMarker) {
        map.removeLayer(window.tempMarker);
    }
    
    window.tempMarker = L.marker([lat, lng])
        .addTo(map)
        .bindPopup('New resource location')
        .openPopup();
    
    showMessage('Coordinates set! You can now submit the form.', 'success');
}

// This function loads all healthcare resources and displays them as markers on the map
async function loadAllResourcesOnMap() {
    console.log('Loading all resources on map...');
    
    try {
        // Make an AJAX request to get all resources
        const response = await fetch('/resources');
        const data = await response.json();
        
        if (data.success) {
            console.log(`Loaded ${data.resources.length} resources for map display`);
            
            // Clear existing markers first
            clearMapMarkers();
            
            // Add a marker for each resource that has coordinates
            data.resources.forEach(resource => {
                if (resource.latitude && resource.longitude) {
                    addResourceMarker(resource);
                }
            });
        } else {
            console.error('Failed to load resources:', data.message);
        }
    } catch (error) {
        console.error('Error loading resources on map:', error);
        showMessage('Failed to load map resources. Please try again.', 'error');
    }
}

// This function creates a marker for a single healthcare resource
function addResourceMarker(resource) {
    // Create a custom icon based on the resource category
    const iconColor = getIconColorByCategory(resource.category);
    
    // Create the marker with custom styling
    const marker = L.marker([resource.latitude, resource.longitude], {
        title: resource.name
    }).addTo(map);
    
    // Create the popup content with resource information and actions
    const popupContent = createResourcePopupContent(resource);
    
    marker.bindPopup(popupContent, {
        maxWidth: 300,
        className: 'custom-popup'
    });
    
    // Load reviews when popup opens
    marker.on('popupopen', function() {
        loadReviews(resource.id);
    });
    
    // Store the marker in our array for later management
    mapMarkers.push(marker);
    
    return marker;
}

// This function creates the HTML content for resource popups on the map
function createResourcePopupContent(resource) {
    return `
        <div class="popup-content">
            <div class="popup-header">${resource.name}</div>
            <div class="popup-category">${resource.category}</div>
            ${resource.description ? `<div class="popup-description">${resource.description}</div>` : ''}
            ${resource.address ? `<div><strong>Address:</strong> ${resource.address}</div>` : ''}
            ${resource.phone ? `<div><strong>Phone:</strong> ${resource.phone}</div>` : ''}
            
            <div class="popup-actions">
                <button onclick="recommendResource(${resource.id})" class="btn btn-recommend">
                    Recommend
                </button>
                <span class="popup-recommend-count">${resource.recommendations} recommendations</span>
            </div>
            
            <div id="reviews-${resource.id}" class="reviews-section">
                <div class="reviews-header">Reviews:</div>
                <div id="reviews-list-${resource.id}">Loading reviews...</div>
                ${currentUser ? `
                    <div class="add-review-form">
                        <textarea id="review-text-${resource.id}" placeholder="Write a review..." rows="3"></textarea>
                        <button onclick="submitReview(${resource.id})" class="btn btn-primary">Add Review</button>
                    </div>
                ` : '<div style="font-style: italic; color: #666;">Login to add reviews</div>'}
            </div>
        </div>
    `;
}

// This function determines the icon color based on the resource category
function getIconColorByCategory(category) {
    const categoryColors = {
        'Clinic': '#3498db',
        'Hospital': '#e74c3c',
        'Pharmacy': '#27ae60',
        'Dentist': '#f39c12',
        'Wellness Center': '#9b59b6',
        'Support Group': '#1abc9c',
        'Mental Health': '#34495e',
        'Urgent Care': '#e67e22',
        'Specialist': '#16a085'
    };
    
    return categoryColors[category] || '#95a5a6';
}

// This function clears all markers from the map
function clearMapMarkers() {
    mapMarkers.forEach(marker => {
        map.removeLayer(marker);
    });
    mapMarkers = [];
}

// ============================================================================
// AUTHENTICATION FUNCTIONS (Part E)
// ============================================================================

// This function checks if the user is already logged in when the page loads
async function checkAuthenticationStatus() {
    console.log('🔐 Checking authentication status...');
    
    try {
        const response = await fetch('/auth/status');
        const data = await response.json();
        
        if (data.authenticated) {
            currentUser = data.user;
            updateUIForLoggedInUser();
            console.log(`✅ User ${currentUser.username} is logged in`);
        } else {
            updateUIForLoggedOutUser();
            console.log('ℹ️ No user logged in');
        }
    } catch (error) {
        console.error('Error checking auth status:', error);
        updateUIForLoggedOutUser();
    }
}

// This function updates the UI when a user is logged in
function updateUIForLoggedInUser() {
    // Update the auth status display
    document.getElementById('auth-status').textContent = `Logged in as ${currentUser.username}`;
    
    // Show/hide appropriate buttons
    document.getElementById('login-btn').style.display = 'none';
    document.getElementById('register-btn').style.display = 'none';
    document.getElementById('logout-btn').style.display = 'inline-block';
    
    // Show the add resource section (only for logged-in users)
    document.getElementById('add-resource-section').style.display = 'block';
    
    // Update map instructions to mention resource adding
    updateMapInstructions(true);
}

// This function updates the UI when no user is logged in
function updateUIForLoggedOutUser() {
    currentUser = null;
    
    // Update the auth status display
    document.getElementById('auth-status').textContent = '';
    
    // Show/hide appropriate buttons
    document.getElementById('login-btn').style.display = 'inline-block';
    document.getElementById('register-btn').style.display = 'inline-block';
    document.getElementById('logout-btn').style.display = 'none';
    
    // Hide the add resource section
    document.getElementById('add-resource-section').style.display = 'none';
    
    // Update map instructions
    updateMapInstructions(false);
    
    // Exit add resource mode if active
    exitAddResourceMode();
}

// This function updates the map instruction text based on login status
function updateMapInstructions(isLoggedIn) {
    const instructionText = document.getElementById('map-instruction-text');
    
    if (isLoggedIn) {
        instructionText.textContent = 'Explore healthcare resources on the map below. Click on markers for details and to add reviews.';
    } else {
        instructionText.textContent = 'Explore healthcare resources on the map below. Login to add resources and reviews.';
    }
}

// ============================================================================
// FORM HANDLING AND AJAX REQUESTS (Part B & C)
// ============================================================================

// This function sets up all the event listeners for our application
function setupEventListeners() {
    console.log('Setting up event listeners...');
    
    // Search form submission
    document.getElementById('search-form').addEventListener('submit', handleSearchSubmission);
    
    // Add resource form submission
    document.getElementById('add-resource-form').addEventListener('submit', handleAddResourceSubmission);
    
    // Authentication modal controls
    document.getElementById('login-btn').addEventListener('click', () => showAuthModal('login'));
    document.getElementById('register-btn').addEventListener('click', () => showAuthModal('register'));
    document.getElementById('logout-btn').addEventListener('click', handleLogout);
    
    // Modal form submissions
    document.getElementById('login-form').addEventListener('submit', handleLogin);
    document.getElementById('register-form').addEventListener('submit', handleRegister);
    
    // Modal controls
    document.getElementById('show-register').addEventListener('click', () => switchAuthForm('register'));
    document.getElementById('show-login').addEventListener('click', () => switchAuthForm('login'));
    document.querySelector('.close-modal').addEventListener('click', hideAuthModal);
    
    // Close modal when clicking outside
    document.getElementById('auth-modal').addEventListener('click', function(e) {
        if (e.target === this) {
            hideAuthModal();
        }
    });
    
    // Form field interactions for add resource mode
    const addResourceForm = document.getElementById('add-resource-form');
    addResourceForm.addEventListener('focusin', enterAddResourceMode);
    addResourceForm.addEventListener('focusout', function(e) {
        // Only exit if focus is leaving the entire form
        setTimeout(() => {
            if (!addResourceForm.contains(document.activeElement)) {
                exitAddResourceMode();
            }
        }, 100);
    });
    
    console.log('Event listeners set up successfully');
}

// This function handles the search form submission with AJAX
async function handleSearchSubmission(e) {
    e.preventDefault(); // Prevent traditional form submission
    
    const formData = new FormData(e.target);
    const region = formData.get('region').trim();
    
    if (!region) {
        showMessage('Please enter a region to search', 'error');
        return;
    }
    
    console.log(`Searching for resources in region: ${region}`);
    
    // Show loading state
    const submitButton = e.target.querySelector('button[type="submit"]');
    const originalText = submitButton.textContent;
    submitButton.textContent = 'Searching...';
    submitButton.classList.add('loading');
    
    try {
        // Make AJAX request to search endpoint
        const response = await fetch(`/resources/${encodeURIComponent(region)}`);
        const data = await response.json();
        
        if (data.success) {
            displaySearchResults(data);
            showMessage(`Found ${data.count} resources in ${data.region}`, 'success');
        } else {
            showMessage(data.message || 'Failed to search resources', 'error');
        }
    } catch (error) {
        console.error('Search error:', error);
        showMessage('Failed to search resources. Please try again.', 'error');
    } finally {
        // Restore button state
        submitButton.textContent = originalText;
        submitButton.classList.remove('loading');
    }
}

// This function displays search results dynamically on the page
function displaySearchResults(data) {
    const resultsContainer = document.getElementById('search-results');
    
    if (data.count === 0) {
        resultsContainer.innerHTML = `
            <div class="results-header">
                <h4>No resources found in "${data.region}"</h4>
                <p>Try searching for a different region or add a new resource in this area!</p>
            </div>
        `;
        return;
    }
    
    // Create the results header
    let html = `
        <div class="results-header">
            <h4>Healthcare Resources in "${data.region}" (${data.count} found)</h4>
            <p>Click "Recommend" to help others find great healthcare resources!</p>
        </div>
    `;
    
    // Add each resource to the results
    data.resources.forEach(resource => {
        html += createResourceItemHTML(resource);
    });
    
    resultsContainer.innerHTML = html;
    
    // Scroll to results
    resultsContainer.scrollIntoView({ behavior: 'smooth' });
}

// This function creates the HTML for a single resource item in search results
function createResourceItemHTML(resource) {
    return `
        <div class="resource-item" data-id="${resource.id}">
            <div class="resource-header">
                <div class="resource-info">
                    <h5>${resource.name}</h5>
                    <span class="resource-category">${resource.category}</span>
                </div>
                <div class="resource-actions">
                    <button onclick="recommendResource(${resource.id})" class="btn btn-recommend">
                        👍 Recommend
                    </button>
                    <span class="recommendation-count">${resource.recommendations} recommendations</span>
                </div>
            </div>
            <div class="resource-details">
                ${resource.description ? `<p><strong>Description:</strong> ${resource.description}</p>` : ''}
                ${resource.address ? `<p><strong>Address:</strong> ${resource.address}</p>` : ''}
                ${resource.phone ? `<p><strong>Phone:</strong> ${resource.phone}</p>` : ''}
                ${resource.email ? `<p><strong>Email:</strong> ${resource.email}</p>` : ''}
                ${resource.website ? `<p><strong>Website:</strong> <a href="${resource.website}" target="_blank">${resource.website}</a></p>` : ''}
                <p><strong>Region:</strong> ${resource.region}</p>
            </div>
        </div>
    `;
}

// This function handles adding new healthcare resources via AJAX
async function handleAddResourceSubmission(e) {
    e.preventDefault();
    
    if (!currentUser) {
        showMessage('You must be logged in to add resources', 'error');
        return;
    }
    
    console.log('📝 Submitting new healthcare resource...');
    
    const formData = new FormData(e.target);
    const resourceData = Object.fromEntries(formData);
    
    // Basic client-side validation
    if (!resourceData.name || !resourceData.category || !resourceData.region) {
        showMessage('Please fill in all required fields (name, category, region)', 'error');
        return;
    }
    
    // Show loading state
    const submitButton = e.target.querySelector('button[type="submit"]');
    const originalText = submitButton.textContent;
    submitButton.textContent = 'Adding Resource...';
    submitButton.classList.add('loading');
    
    try {
        // Make AJAX request to add resource
        const response = await fetch('/resources', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(resourceData)
        });
        
        const data = await response.json();
        
        if (data.success) {
            showMessage('Healthcare resource added successfully!', 'success');
            
            // Reset the form
            e.target.reset();
            
            // Remove temporary marker if it exists
            if (window.tempMarker) {
                map.removeLayer(window.tempMarker);
                window.tempMarker = null;
            }
            
            // Reload resources on map to show the new one
            loadAllResourcesOnMap();
            
            // Exit add resource mode
            exitAddResourceMode();
        } else {
            showMessage(data.message || 'Failed to add resource', 'error');
        }
    } catch (error) {
        console.error('Add resource error:', error);
        showMessage('Failed to add resource. Please try again.', 'error');
    } finally {
        // Restore button state
        submitButton.textContent = originalText;
        submitButton.classList.remove('loading');
    }
}

// This function handles the recommend button clicks via AJAX
async function recommendResource(resourceId) {
    console.log(`👍 Recommending resource ID: ${resourceId}`);
    
    try {
        const response = await fetch(`/resources/${resourceId}/recommend`, {
            method: 'POST'
        });
        
        const data = await response.json();
        
        if (data.success) {
            showMessage(`Recommended "${data.resourceName}"!`, 'success');
            
            // Update the recommendation count in the UI
            updateRecommendationCount(resourceId, data.newRecommendationCount);
            
            // Reload map to update marker popup
            loadAllResourcesOnMap();
        } else {
            showMessage(data.message || 'Failed to add recommendation', 'error');
        }
    } catch (error) {
        console.error('Recommend error:', error);
        showMessage('Failed to add recommendation. Please try again.', 'error');
    }
}

// This function updates the recommendation count display in the UI
function updateRecommendationCount(resourceId, newCount) {
    // Update in search results if visible
    const resourceItem = document.querySelector(`[data-id="${resourceId}"] .recommendation-count`);
    if (resourceItem) {
        resourceItem.textContent = `${newCount} recommendations`;
    }
}

// ============================================================================
// ADD RESOURCE MODE FUNCTIONS
// ============================================================================

// This function enters "add resource mode" where map clicks set coordinates
function enterAddResourceMode() {
    if (!isAddingResource) {
        isAddingResource = true;
        document.getElementById('map-click-instruction').style.display = 'inline';
        document.getElementById('map-instruction-text').style.display = 'none';
        map.getContainer().style.cursor = 'crosshair';
        console.log('📍 Entered add resource mode - click map to set coordinates');
    }
}

// This function exits "add resource mode"
function exitAddResourceMode() {
    if (isAddingResource) {
        isAddingResource = false;
        document.getElementById('map-click-instruction').style.display = 'none';
        document.getElementById('map-instruction-text').style.display = 'inline';
        map.getContainer().style.cursor = '';
        
        // Remove temporary marker if it exists
        if (window.tempMarker) {
            map.removeLayer(window.tempMarker);
            window.tempMarker = null;
        }
        
        console.log('📍 Exited add resource mode');
    }
}

// ============================================================================
// AUTHENTICATION MODAL FUNCTIONS
// ============================================================================

// This function shows the authentication modal
function showAuthModal(type = 'login') {
    document.getElementById('auth-modal').style.display = 'flex';
    switchAuthForm(type);
}

// This function hides the authentication modal
function hideAuthModal() {
    document.getElementById('auth-modal').style.display = 'none';
    
    // Reset forms
    document.getElementById('login-form').reset();
    document.getElementById('register-form').reset();
}

// This function switches between login and register forms
function switchAuthForm(type) {
    const loginContainer = document.getElementById('login-form-container');
    const registerContainer = document.getElementById('register-form-container');
    
    if (type === 'login') {
        loginContainer.style.display = 'block';
        registerContainer.style.display = 'none';
    } else {
        loginContainer.style.display = 'none';
        registerContainer.style.display = 'block';
    }
}

// This function handles user login via AJAX
async function handleLogin(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const credentials = Object.fromEntries(formData);
    
    console.log(`🔑 Attempting login for user: ${credentials.username}`);
    
    try {
        const response = await fetch('/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(credentials)
        });
        
        const data = await response.json();
        
        if (data.success) {
            currentUser = data.user;
            updateUIForLoggedInUser();
            hideAuthModal();
            showMessage(`Welcome back, ${currentUser.username}!`, 'success');
            
            // Reload map to show review forms in popups
            loadAllResourcesOnMap();
        } else {
            showMessage(data.message || 'Login failed', 'error');
        }
    } catch (error) {
        console.error('Login error:', error);
        showMessage('Login failed. Please try again.', 'error');
    }
}

// This function handles user registration via AJAX
async function handleRegister(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const userData = Object.fromEntries(formData);
    
    // Client-side validation for password confirmation
    if (userData.password !== userData.confirmPassword) {
        showMessage('Passwords do not match', 'error');
        return;
    }
    
    // Remove confirmPassword from the data sent to server
    delete userData.confirmPassword;
    
    console.log(`📝 Attempting registration for user: ${userData.username}`);
    
    try {
        const response = await fetch('/register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(userData)
        });
        
        const data = await response.json();
        
        if (data.success) {
            currentUser = data.user;
            updateUIForLoggedInUser();
            hideAuthModal();
            showMessage(`Welcome to DiscoverHealth, ${currentUser.username}!`, 'success');
            
            // Reload map to show review forms in popups
            loadAllResourcesOnMap();
        } else {
            showMessage(data.message || 'Registration failed', 'error');
        }
    } catch (error) {
        console.error('Registration error:', error);
        showMessage('Registration failed. Please try again.', 'error');
    }
}

// This function handles user logout
async function handleLogout() {
    console.log('👋 Logging out user...');
    
    try {
        const response = await fetch('/logout', {
            method: 'POST'
        });
        
        const data = await response.json();
        
        if (data.success) {
            updateUIForLoggedOutUser();
            showMessage('Logged out successfully', 'info');
            
            // Reload map to hide review forms in popups
            loadAllResourcesOnMap();
        } else {
            showMessage('Logout failed', 'error');
        }
    } catch (error) {
        console.error('Logout error:', error);
        showMessage('Logout failed. Please try again.', 'error');
    }
}

// ============================================================================
// REVIEWS FUNCTIONS (Part F)
// ============================================================================

// This function loads reviews for a specific resource
async function loadReviews(resourceId) {
    try {
        const response = await fetch(`/resources/${resourceId}/reviews`);
        const data = await response.json();
        
        const reviewsList = document.getElementById(`reviews-list-${resourceId}`);
        
        if (data.success && data.reviews.length > 0) {
            let html = '';
            data.reviews.forEach(review => {
                html += `
                    <div class="review-item">
                        <div class="review-meta">
                            By ${review.username} on ${new Date(review.created_at).toLocaleDateString()}
                            ${review.rating ? ` - ${review.rating}/5 stars` : ''}
                        </div>
                        <div class="review-text">${review.review_text}</div>
                    </div>
                `;
            });
            reviewsList.innerHTML = html;
        } else {
            reviewsList.innerHTML = '<div style="font-style: italic; color: #666;">No reviews yet</div>';
        }
    } catch (error) {
        console.error('Error loading reviews:', error);
        document.getElementById(`reviews-list-${resourceId}`).innerHTML = 
            '<div style="color: #e74c3c;">Failed to load reviews</div>';
    }
}

// This function submits a new review for a resource
async function submitReview(resourceId) {
    if (!currentUser) {
        showMessage('You must be logged in to submit reviews', 'error');
        return;
    }
    
    const reviewText = document.getElementById(`review-text-${resourceId}`).value.trim();
    
    if (!reviewText) {
        showMessage('Please enter a review', 'error');
        return;
    }
    
    if (reviewText.length < 10) {
        showMessage('Review must be at least 10 characters long', 'error');
        return;
    }
    
    console.log(`📝 Submitting review for resource ${resourceId}`);
    
    try {
        const response = await fetch('/reviews', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                resource_id: resourceId,
                review_text: reviewText
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            showMessage('Review submitted successfully!', 'success');
            
            // Clear the review form
            document.getElementById(`review-text-${resourceId}`).value = '';
            
            // Reload reviews for this resource
            loadReviews(resourceId);
        } else {
            showMessage(data.message || 'Failed to submit review', 'error');
        }
    } catch (error) {
        console.error('Review submission error:', error);
        showMessage('Failed to submit review. Please try again.', 'error');
    }
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

// This function shows success/error messages to the user
function showMessage(message, type = 'info') {
    const container = document.getElementById('message-container');
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `message message-${type}`;
    messageDiv.textContent = message;
    
    container.appendChild(messageDiv);
    
    // Auto-remove the message after 5 seconds
    setTimeout(() => {
        if (messageDiv.parentNode) {
            messageDiv.parentNode.removeChild(messageDiv);
        }
    }, 5000);
    
    console.log(`📢 Message (${type}): ${message}`);
}

// Make functions available globally for onclick handlers
window.recommendResource = recommendResource;
window.submitReview = submitReview;
window.loadReviews = loadReviews;

console.log('DiscoverHealth JavaScript loaded successfully');
