import express from 'express';
import cors from 'cors';
import colors from 'colors/safe.js';
import scraperRoutes from './routes/scraperRoutes.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
// Replace your current CORS setup with this:
app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:3001'], // Allow both backend and frontend
  credentials: true
}));
app.use(express.json());

// Routes
app.use('/api', scraperRoutes);

// API info route
app.get("/", (req, res) => {
    res.json({
        message: "Web Scraper API",
        endpoints: {
            "POST /api/scrape": "Start scraping with relation tracking",
            "GET /api/stats": "Get comprehensive statistics", 
            "GET /api/graph-data": "Get formatted data for React Flow visualization",
            "GET /api/relations": "Get link relationships data"
        }
    });
});


// Start server
app.listen(PORT, '0.0.0.0', () => {
    console.log(colors.green(`🚀 Server running on http://localhost:${PORT}`));
    console.log(colors.yellow('Available endpoints:'));
    console.log(colors.cyan('  POST /api/scrape - Start scraping with relation tracking'));
    console.log(colors.cyan('  GET /api/stats - Get comprehensive statistics'));
    console.log(colors.cyan('  GET /api/graph-data - Get formatted data for React Flow'));
    console.log(colors.cyan('  GET /api/relations - Get link relationships data'));
    console.log(colors.cyan('  GET / - API info'));
});