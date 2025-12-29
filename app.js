// ============================================
// CONFIGURATION
// ============================================
// Replace the URL below with your Google Sheets JSON endpoint
// To get your Google Sheets JSON URL:
// 1. Make your Google Sheet public (Share > Anyone with the link can view)
// 2. Get the Sheet ID from the URL (between /d/ and /edit)
// 3. Use this format: https://docs.google.com/spreadsheets/d/{SHEET_ID}/gviz/tq?tqx=out:json&sheet={SHEET_NAME}
// 4. Or use a service like https://sheet.best or https://sheet2api.com to convert to JSON
// 
// Example Google Sheets JSON endpoint:
// const GOOGLE_SHEETS_URL = 'https://docs.google.com/spreadsheets/d/YOUR_SHEET_ID/gviz/tq?tqx=out:json&sheet=Sheet1';
//
// Or if using a JSON conversion service:
const GOOGLE_SHEETS_URL = 'https://opensheet.elk.sh/1iauHHwTKUQq8B8aUgcvoj3q8L7-ucKW2G366tzhJ_Cc/Sheet1';

// Map image dimensions (in pixels)
const MAP_WIDTH = 3000;
const MAP_HEIGHT = 2000;

// ============================================
// MAP INITIALIZATION
// ============================================

// Initialize the map with CRS.Simple for image-based mapping
const map = L.map('map', {
    crs: L.CRS.Simple,
    minZoom: -2,
    maxZoom: 2
});

// Set the map bounds to match the image dimensions
const southWest = map.unproject([0, MAP_HEIGHT], map.getMaxZoom());
const northEast = map.unproject([MAP_WIDTH, 0], map.getMaxZoom());
map.setMaxBounds(new L.LatLngBounds(southWest, northEast));

// Add the map image as an overlay
L.imageOverlay('assets/map.png', [
    [0, 0],           // Top-left corner (y, x)
    [MAP_HEIGHT, MAP_WIDTH]  // Bottom-right corner (y, x)
]).addTo(map);

// Set initial view to show the entire map
map.setView([MAP_HEIGHT / 2, MAP_WIDTH / 2], 0);

// ============================================
// DATA FETCHING AND PROCESSING
// ============================================

/**
 * Fetches data from Google Sheets and processes it
 * @returns {Promise<Array>} Array of location objects
 */
async function fetchLocationData() {
    try {
        const response = await fetch(GOOGLE_SHEETS_URL);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        // Google Sheets returns data in a specific format
        // If using raw Google Sheets JSON, we need to parse it
        let data;
        const text = await response.text();
        
        // Check if it's Google Sheets format (starts with google.visualization.Query.setResponse)
        if (text.startsWith('google.visualization.Query.setResponse')) {
            // Extract JSON from the response
            const jsonMatch = text.match(/google\.visualization\.Query\.setResponse\((.*)\)/);
            if (jsonMatch) {
                data = JSON.parse(jsonMatch[1]);
            } else {
                throw new Error('Could not parse Google Sheets response');
            }
        } else {
            // Assume it's already JSON (from a conversion service)
            data = JSON.parse(text);
        }
        
        // Process the data based on format
        return processSheetData(data);
        
    } catch (error) {
        console.error('Error fetching location data:', error);
        // Return sample data for testing if fetch fails
        return getSampleData();
    }
}

/**
 * Processes Google Sheets data into a usable format
 * @param {Object} data - Raw data from Google Sheets
 * @returns {Array} Processed location data
 */
function processSheetData(data) {
    const locations = [];
    
    // Handle Google Sheets JSON format
    if (data.table && data.table.rows) {
        const rows = data.table.rows;
        const headers = data.table.cols.map(col => col.label.toLowerCase());
        
        // Skip header row and process data rows
        for (let i = 1; i < rows.length; i++) {
            const row = rows[i];
            const location = {};
            
            row.c.forEach((cell, index) => {
                const header = headers[index];
                if (cell && cell.v !== undefined) {
                    location[header] = cell.v;
                }
            });
            
            // Ensure required fields exist
            if (location.location && location.x !== undefined && location.y !== undefined) {
                locations.push({
                    location: location.location || '',
                    date: location.date || '',
                    x: Number(location.x),
                    y: Number(location.y),
                    memory: location.memory || ''
                });
            }
        }
    }
    // Handle simple JSON array format (from conversion services)
    else if (Array.isArray(data)) {
        data.forEach(item => {
            if (item.location && item.x !== undefined && item.y !== undefined) {
                locations.push({
                    location: item.location || '',
                    date: item.date || '',
                    x: Number(item.x),
                    y: Number(item.y),
                    memory: item.memory || ''
                });
            }
        });
    }
    // Handle object with data array
    else if (data.data && Array.isArray(data.data)) {
        data.data.forEach(item => {
            if (item.location && item.x !== undefined && item.y !== undefined) {
                locations.push({
                    location: item.location || '',
                    date: item.date || '',
                    x: Number(item.x),
                    y: Number(item.y),
                    memory: item.memory || ''
                });
            }
        });
    }
    
    return locations;
}

/**
 * Returns sample data for testing when Google Sheets is not available
 * @returns {Array} Sample location data
 */
function getSampleData() {
    return [
        {
            location: "Central Park",
            date: "June 15, 2023",
            x: 1500,
            y: 1000,
            memory: "Our first picnic together. The weather was perfect and we spent hours talking and laughing."
        },
        {
            location: "Beach Sunset",
            date: "July 22, 2023",
            x: 800,
            y: 1500,
            memory: "Watched the sunset hand in hand. The colors were breathtaking and so was the moment."
        },
        {
            location: "Mountain Trail",
            date: "August 10, 2023",
            x: 2200,
            y: 500,
            memory: "Hiked to the top together. The view was worth every step, especially with you by my side."
        }
    ];
}

// ============================================
// MARKER CREATION
// ============================================

/**
 * Creates a custom marker icon
 * @returns {L.Icon} Leaflet icon object
 */
function createMarkerIcon() {
    return L.icon({
        iconUrl: 'data:image/svg+xml;base64,' + btoa(`
            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
                <circle cx="16" cy="16" r="12" fill="#c3cfe2" stroke="#4a5568" stroke-width="2"/>
                <circle cx="16" cy="16" r="6" fill="#4a5568"/>
            </svg>
        `),
        iconSize: [32, 32],
        iconAnchor: [16, 32],
        popupAnchor: [0, -32]
    });
}

/**
 * Creates a popup content HTML string
 * @param {Object} locationData - Location data object
 * @returns {string} HTML string for popup
 */
function createPopupContent(locationData) {
    return `
        <div class="popup-content">
            <div class="popup-location">${escapeHtml(locationData.location)}</div>
            <div class="popup-date">${escapeHtml(locationData.date)}</div>
            <div class="popup-memory">${escapeHtml(locationData.memory)}</div>
        </div>
    `;
}

/**
 * Escapes HTML to prevent XSS attacks
 * @param {string} text - Text to escape
 * @returns {string} Escaped HTML string
 */
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

/**
 * Adds markers to the map based on location data
 * @param {Array} locations - Array of location objects
 */
function addMarkersToMap(locations) {
    const markerIcon = createMarkerIcon();
    
    locations.forEach(location => {
        // Convert pixel coordinates to map coordinates
        // In CRS.Simple, coordinates are [y, x] where (0,0) is top-left
        const mapCoordinates = [location.y, location.x];
        
        // Create marker
        const marker = L.marker(mapCoordinates, {
            icon: markerIcon
        }).addTo(map);
        
        // Add popup with location information
        marker.bindPopup(createPopupContent(location), {
            className: 'custom-popup',
            maxWidth: 300
        });
    });
}

// ============================================
// INITIALIZATION
// ============================================

/**
 * Initializes the application
 */
async function init() {
    const loadingElement = document.getElementById('loading');
    
    try {
        // Show loading indicator
        loadingElement.classList.remove('hidden');
        
        // Fetch location data
        const locations = await fetchLocationData();
        
        // Add markers to map
        if (locations.length > 0) {
            addMarkersToMap(locations);
        } else {
            console.warn('No location data found');
        }
        
    } catch (error) {
        console.error('Error initializing app:', error);
        alert('Failed to load location data. Please check the console for details.');
    } finally {
        // Hide loading indicator
        loadingElement.classList.add('hidden');
    }
}

// Initialize the app when the page loads
document.addEventListener('DOMContentLoaded', init);

