// API Configuration
// When running on mobile, localhost won't work - we need the actual server IP
const getApiBase = () => {
    // Check if we're running on localhost (PC) or on mobile (different host)
    const hostname = window.location.hostname;

    if (hostname === 'localhost' || hostname === '127.0.0.1') {
        return 'http://localhost:3000';
    }

    // On mobile, use the same host that served the page (the PC's IP)
    return `http://${hostname}:3000`;
};

export const API_BASE = getApiBase();
